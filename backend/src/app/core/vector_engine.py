"""Embedded hybrid search engine: BM25 + hashed n-gram vectors, with Tamil and Tanglish
normalisation and rule-based entity and budget extraction.

Runs offline with no external service. The scores are real: BM25 over the tokens and cosine
similarity over hashed word and character-trigram vectors. The entity step is a set of rules
and word lists (the production system at work uses the GLiNER model instead).

The browser has a line-for-line TypeScript port of this module
(frontend/src/shared/demo/). Both must give the same answers; tests on both sides compare
them against frontend/src/shared/demo/demoGolden.generated.json. Anything changed here must
be changed there, then regenerated with tools/demo_data/export_demo_data.py.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

VECTOR_DIM = 192

# Tamil Unicode & Tanglish phonetic normalization map
MULTILINGUAL_ALIASES: Dict[str, str] = {
    # Budget / Price
    "kulla": "under",
    "kullla": "under",
    "kizh": "under",
    "keezh": "under",
    "keela": "under",
    "below": "under",
    "less": "under",
    "upto": "under",
    "within": "under",
    "உள்ள": "under",
    "உள்ளே": "under",
    "கீழ்": "under",
    "குறைவாக": "under",
    "kammi": "budget",
    "cheap": "budget",
    "affordable": "budget",
    "குறைந்த": "budget",
    "பட்ஜெட்": "budget",
    "velai": "price",
    "vilai": "price",
    "rate": "price",
    "cost": "price",
    "விலை": "price",
    "ரூபாய்": "rupees",
    "rupay": "rupees",
    "rs": "rupees",
    "inr": "rupees",
    "aayiram": "1000",
    "ஆயிரம்": "1000",
    "lakh": "100000",
    "lakhs": "100000",
    # Categories
    "mobile": "phone",
    "cell": "phone",
    "smartphone": "phone",
    "handset": "phone",
    "போன்": "phone",
    "மொபைல்": "phone",
    "கைபேசி": "phone",
    "லேப்டாப்": "laptop",
    "notebook": "laptop",
    "pc": "laptop",
    "earbuds": "audio",
    "headphone": "audio",
    "headphones": "audio",
    "tws": "audio",
    "அணிகலன்": "accessories",
    "watch": "smartwatch",
    "வாட்ச்": "smartwatch",
    "கேமிங்": "gaming",
    "கேமரா": "camera",
    "பேட்டரி": "battery",
    # Portfolio / Domain terms
    "pesa": "voice",
    "pesum": "voice",
    "kural": "voice",
    "பேசு": "voice",
    "குரல்": "voice",
    "search": "search",
    "thedu": "search",
    "தேடு": "search",
    "truck": "tms",
    "lorry": "tms",
    "லாரி": "tms",
    "freight": "tms",
    "warehouse": "warehouse",
    "3d": "3d",
    "rack": "warehouse",
    "rag": "rag",
    "chat": "chat",
    "bot": "agent",
    "nalla": "best",
    "super": "best",
    "சிறந்த": "best",
    "venum": "need",
    "வேண்டும்": "need",
    "kaattu": "show",
    "காட்டு": "show",
    "mela": "above",
    "மேல": "above",
    "அதிகம்": "above",
    "kudiya": "with",
}

TAMIL_RANGE_RE = re.compile(r"[\u0B80-\u0BFF]")
# Letters, digits and underscore of any script, plus the whole Tamil block (so vowel signs
# stay inside their word). The TypeScript port uses /[\p{L}\p{N}_\u0B80-\u0BFF]+/gu.
TOKEN_RE = re.compile(r"[\w\u0B80-\u0BFF]+", re.UNICODE)

# Words that carry no meaning for ranking. Without them a question such as "does he know X"
# would match every passage that happens to contain "he".
STOPWORDS = frozenset({
    "the", "a", "an", "in", "for", "of", "and", "is", "to", "me", "need", "show",
    "he", "she", "it", "his", "her", "its", "does", "do", "did", "what", "who", "how", "why",
    "when", "where", "which", "with", "about", "tell", "are", "was", "were", "be", "on", "at",
    "by", "from", "that", "this", "you", "your", "i", "my", "we", "can", "will", "has", "have",
    "had", "or", "as", "any", "there", "please",
})

# Number patterns are ASCII-only (re.ASCII) so that \\d and \\b mean exactly what they mean
# in JavaScript, where the browser copy of this engine runs.
_DIGIT_COMMA_RE = re.compile(r"(\d),(?=\d)", re.ASCII)
_RANGE_RE = re.compile(
    r"\b(\d+(?:\.\d+)?)\s*(k)?\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(k)?\b", re.ASCII
)
_LAKH_RE = re.compile(r"\b(\d+(?:\.\d+)?)\s*100000\b", re.ASCII)
_K_RE = re.compile(r"\b(\d+(?:\.\d+)?)\s*k\b", re.ASCII)
_THOUSAND_WORD_RE = re.compile(r"\b(\d+(?:\.\d+)?)\s+1000\b", re.ASCII)
_PLAIN_NUMBER_RE = re.compile(r"\b(\d{4,7})\b", re.ASCII)
_WORD_RE = re.compile(r"[a-z]+", re.ASCII)
# Whole words that turn the amount into a lower bound. Matching whole words matters:
# "min" is inside "gaming", "over" is inside "cover".
LOWER_BOUND_WORDS = frozenset({"above", "over", "min", "minimum"})

KNOWN_BRANDS = {
    "samsung", "apple", "iphone", "oneplus", "xiaomi", "redmi", "realme",
    "vivo", "oppo", "iqoo", "motorola", "nothing", "pixel", "google",
    "lenovo", "hp", "dell", "asus", "acer", "macbook", "sony", "boat", "jbl",
}
KNOWN_CATEGORIES = {"phone", "laptop", "tablet", "audio", "smartwatch", "accessory"}
KNOWN_SPECS = {
    "5g", "amoled", "gaming", "camera", "battery", "fast charging", "oled",
    "ssd", "rag", "voice", "websocket", "fastapi", "react", "typescript",
    "mongodb", "pinecone", "gemini", "openai", "cloudflare", "three.js",
    "docker", "rbac", "stripe", "2fa", "jwt", "tamil", "tanglish", "barge-in",
}

TANGLISH_MARKERS = {
    "kulla", "kullla", "kammi", "velai", "vilai", "nalla", "venum", "kaattu",
    "pesa", "pesum", "thedu", "keezh", "keela", "mela", "aayiram", "irukka",
    "irukku", "enna", "eppadi", "romba", "podhum", "illa", "panni", "sollunga",
}


@dataclass(frozen=True)
class EntitySpan:
    """Extracted entity (label, surface value, normalised value)."""

    label: str
    value: str
    normalized: str


@dataclass(frozen=True)
class QueryAnalysis:
    """Parsed multilingual query metadata."""

    original: str
    normalized: str
    language: str
    tokens: List[str]
    max_budget: Optional[int]
    min_budget: Optional[int]
    category: Optional[str]
    brands: List[str]
    entities: List[EntitySpan]


def detect_language(text: str) -> str:
    """Classify query into ta (Tamil script), tanglish, or en."""
    if TAMIL_RANGE_RE.search(text):
        return "ta"
    words = {w.lower() for w in TOKEN_RE.findall(text)}
    if words & TANGLISH_MARKERS:
        return "tanglish"
    return "en"


def budget_text(cleaned_query: str) -> str:
    """The query as the budget rules read it: lower case, aliases applied word by word,
    punctuation kept (so "15k-30k" and "1.5k" survive), digit-group commas removed."""
    mapped = TOKEN_RE.sub(
        lambda m: MULTILINGUAL_ALIASES.get(m.group(0).lower(), m.group(0).lower()), cleaned_query
    )
    return _DIGIT_COMMA_RE.sub(r"\1", mapped)


def parse_budget(cleaned_query: str) -> tuple[Optional[int], Optional[int]]:
    """Read an INR budget from the query. Returns (upper bound, lower bound).

    Understands "20k", "20 aayiram", "1.2 lakh", "25000", "1,20,000", ranges such as
    "15k-30k" or "15000 to 25000", and lower-bound words ("above 50000", "mela").
    Amounts under 500 are ignored: they are almost never a price ("iPhone 15", "5g").
    """
    text = budget_text(cleaned_query)

    range_match = _RANGE_RE.search(text)
    if range_match:
        first_k, second_k = bool(range_match.group(2)), bool(range_match.group(4))
        # "15-25k" means 15k to 25k.
        low = float(range_match.group(1)) * (1000 if first_k or second_k else 1)
        high = float(range_match.group(3)) * (1000 if second_k else 1)
        if low >= 500 and high >= 500:
            return int(max(low, high)), int(min(low, high))

    value: Optional[int] = None
    lakh_match = _LAKH_RE.search(text)
    k_match = _K_RE.search(text)
    thousand_match = _THOUSAND_WORD_RE.search(text)
    num_match = _PLAIN_NUMBER_RE.search(text)
    if lakh_match:
        value = int(float(lakh_match.group(1)) * 100000)
    elif k_match:
        value = int(float(k_match.group(1)) * 1000)
    elif thousand_match:
        value = int(float(thousand_match.group(1)) * 1000)
    elif num_match:
        value = int(num_match.group(1))

    if value is None or value < 500:
        return None, None

    words = set(_WORD_RE.findall(text))
    if words & LOWER_BOUND_WORDS or "more than" in text:
        return None, value
    return value, None


def analyze_query(query: str) -> QueryAnalysis:
    """Normalise a multilingual query and extract entity spans with rules and word lists."""
    language = detect_language(query)
    # Drop the rupee sign and the commas inside numbers ("₹35,000", "1,20,000").
    cleaned_query = _DIGIT_COMMA_RE.sub(r"\1", query.replace("₹", " "))
    raw_tokens = [tok.lower() for tok in TOKEN_RE.findall(cleaned_query)]
    mapped_tokens: List[str] = []
    for tok in raw_tokens:
        mapped = MULTILINGUAL_ALIASES.get(tok, tok)
        mapped_tokens.append(mapped)

    normalized = " ".join(mapped_tokens)
    max_budget, min_budget = parse_budget(cleaned_query)

    entities: List[EntitySpan] = []
    if max_budget is not None:
        entities.append(EntitySpan(label="BUDGET_MAX", value=f"₹{max_budget:,}", normalized=str(max_budget)))
    if min_budget is not None:
        entities.append(EntitySpan(label="BUDGET_MIN", value=f"₹{min_budget:,}", normalized=str(min_budget)))

    category: Optional[str] = None
    for tok in mapped_tokens:
        if tok in KNOWN_CATEGORIES and category is None:
            category = tok
            entities.append(EntitySpan(label="CATEGORY", value=tok, normalized=tok))

    brands: List[str] = []
    for tok in mapped_tokens:
        if tok in KNOWN_BRANDS and tok not in brands:
            brands.append(tok)
            entities.append(EntitySpan(label="BRAND", value=tok.title(), normalized=tok))

    lower_norm = normalized.lower()
    for spec in sorted(KNOWN_SPECS):
        if spec in lower_norm:
            entities.append(EntitySpan(label="FEATURE", value=spec.upper(), normalized=spec))

    if "budget" in mapped_tokens and max_budget is None:
        entities.append(EntitySpan(label="INTENT", value="value-focused", normalized="budget"))

    return QueryAnalysis(
        original=query,
        normalized=normalized,
        language=language,
        tokens=[t for t in mapped_tokens if t not in STOPWORDS],
        max_budget=max_budget,
        min_budget=min_budget,
        category=category,
        brands=brands,
        entities=entities,
    )


def fnv1a_32(data: bytes) -> int:
    """32-bit FNV-1a hash. Chosen because the browser port can compute the very same value."""
    value = 0x811C9DC5
    for byte in data:
        value ^= byte
        value = (value * 0x01000193) & 0xFFFFFFFF
    return value


def compensated_sum(values: Iterable[float]) -> float:
    """Add floats the way Python 3.12 and later do in ``sum()`` (Neumaier's method).

    Written out here instead of calling ``sum()``, because ``sum()`` adds floats differently
    before Python 3.12: the last digit of a text vector then depended on the Python version.
    The API must give the same numbers on every version it runs on (3.11 in the Docker image,
    3.12 on Vercel) and the same numbers as the copy of this engine that runs in the browser
    (``pySum`` in frontend/src/shared/demo/pyNumbers.ts).
    """
    total = 0.0
    compensation = 0.0
    for value in values:
        partial = total + value
        if abs(total) >= abs(value):
            compensation += (total - partial) + value
        else:
            compensation += (value - partial) + total
        total = partial
    if compensation and math.isfinite(compensation):
        total += compensation
    return total


def embed_text(text: str, dim: int = VECTOR_DIM) -> List[float]:
    """Deterministic L2-normalised vector from hashed words and character trigrams.

    Each feature is hashed to one slot of the vector (the "hashing trick"); the top bit of
    the hash decides its sign. This is not a neural embedding: it captures shared words and
    spelling overlap, which is why it sits beside BM25 rather than replacing it.
    """
    vec = [0.0] * dim
    tokens = TOKEN_RE.findall(text.lower())
    features: List[Tuple[str, float]] = []
    for tok in tokens:
        mapped = MULTILINGUAL_ALIASES.get(tok, tok)
        features.append((f"w:{mapped}", 2.0))
        if len(mapped) >= 3:
            for idx in range(len(mapped) - 2):
                features.append((f"c:{mapped[idx:idx + 3]}", 0.7))

    for feat, weight in features:
        hashed = fnv1a_32(feat.encode("utf-8"))
        slot = hashed % dim
        sign = 1.0 if (hashed >> 31) == 0 else -1.0
        vec[slot] += sign * weight

    norm = math.sqrt(compensated_sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def cosine_similarity(vec_a: Sequence[float], vec_b: Sequence[float]) -> float:
    """Cosine similarity of two unit vectors, clamped to [0, 1].

    Unrelated texts land near zero, sometimes a little below; below zero means "nothing in
    common", so it is shown as 0.
    """
    dot = compensated_sum(a * b for a, b in zip(vec_a, vec_b, strict=True))
    return max(0.0, min(1.0, dot))


class HybridIndex:
    """Lightweight in-memory BM25 + hashed cosine vector index."""

    def __init__(self, doc_ids: List[str], texts: List[str]) -> None:
        self.doc_ids = doc_ids
        self.tokenized_docs: List[List[str]] = [
            [MULTILINGUAL_ALIASES.get(t.lower(), t.lower()) for t in TOKEN_RE.findall(text)]
            for text in texts
        ]
        self.vectors: List[List[float]] = [embed_text(text) for text in texts]
        self.doc_lens: List[int] = [len(toks) for toks in self.tokenized_docs]
        self.avg_len = (sum(self.doc_lens) / len(self.doc_lens)) if self.doc_lens else 1.0
        self.doc_freqs: Counter[str] = Counter()
        for toks in self.tokenized_docs:
            for term in set(toks):
                self.doc_freqs[term] += 1
        self.num_docs = len(doc_ids)

    def _bm25(self, query_tokens: List[str], idx: int, k1: float = 1.5, b: float = 0.75) -> float:
        doc_tokens = self.tokenized_docs[idx]
        if not doc_tokens:
            return 0.0
        tf_map = Counter(doc_tokens)
        dl = self.doc_lens[idx]
        score = 0.0
        for term in query_tokens:
            df = self.doc_freqs.get(term, 0)
            if df == 0:
                continue
            tf = tf_map.get(term, 0)
            if tf == 0:
                continue
            idf = math.log(1.0 + (self.num_docs - df + 0.5) / (df + 0.5))
            denom = tf + k1 * (1.0 - b + b * (dl / self.avg_len))
            score += idf * ((tf * (k1 + 1.0)) / denom)
        return score

    def score_all(self, query: str, query_tokens: List[str]) -> List[Tuple[str, float, float, float]]:
        """Return list of (doc_id, hybrid_score, bm25_norm, vector_score)."""
        q_vec = embed_text(" ".join(query_tokens) or query)
        raw_bm25 = [self._bm25(query_tokens, i) for i in range(self.num_docs)]
        max_bm25 = max(raw_bm25) if raw_bm25 else 1.0
        max_bm25 = max_bm25 if max_bm25 > 0 else 1.0

        results: List[Tuple[str, float, float, float]] = []
        for i, doc_id in enumerate(self.doc_ids):
            bm25_norm = raw_bm25[i] / max_bm25
            vec_sim = cosine_similarity(q_vec, self.vectors[i])
            hybrid = 0.55 * bm25_norm + 0.45 * vec_sim
            results.append((doc_id, round(hybrid, 4), round(bm25_norm, 4), round(vec_sim, 4)))
        return results
