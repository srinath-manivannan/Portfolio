"""Embedded Hybrid Vector + BM25 Search Engine with Tamil & Tanglish normalization.

Runs completely offline with zero external DB required, while providing real
character/word n-gram cosine similarity, BM25 lexical scoring, and GLiNER-style
entity & budget extraction.
"""

from __future__ import annotations

import hashlib
import math
import re
from collections import Counter
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Tuple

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
TOKEN_RE = re.compile(r"[\w\u0B80-\u0BFF]+", re.UNICODE)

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
    """Extracted entity (GLiNER-style)."""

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


def parse_budget(text: str, normalized_text: str) -> tuple[Optional[int], Optional[int]]:
    """Extract upper/lower INR budget bounds from multilingual text."""
    clean = normalized_text.replace(",", "").replace("₹", " ")

    # Pattern: 15k-25k or 15000 to 25000
    range_match = re.search(r"\b(\d+(?:\.\d+)?)\s*(k)?\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(k)?\b", clean)
    if range_match:
        low = float(range_match.group(1)) * (1000 if range_match.group(2) else 1)
        high = float(range_match.group(3)) * (1000 if range_match.group(4) else 1)
        if low >= 500 or high >= 500:
            return int(max(low, high)), int(min(low, high))

    # Pattern: "20k", "20 aayiram", "20 1000", "25000"
    value: Optional[int] = None
    k_match = re.search(r"\b(\d+(?:\.\d+)?)\s*k\b", clean)
    aayiram_match = re.search(r"\b(\d+(?:\.\d+)?)\s*1000\b", clean)
    num_match = re.search(r"\b(\d{4,6})\b", clean)
    if k_match:
        value = int(float(k_match.group(1)) * 1000)
    elif aayiram_match:
        value = int(float(aayiram_match.group(1)) * 1000)
    elif num_match:
        value = int(num_match.group(1))

    if value is None or value < 500:
        return None, None

    lower_markers = ("above", "over", "more than", "min", "minimum", "mela")
    if any(marker in clean for marker in lower_markers):
        return None, value
    return value, None


def analyze_query(query: str) -> QueryAnalysis:
    """Normalize multilingual query and extract GLiNER-style entity spans."""
    language = detect_language(query)
    # Collapse thousands separators inside numeric tokens (e.g. "₹35,000" -> "35000")
    cleaned_query = re.sub(r"(\d),(\d{3})\b", r"\1\2", query.replace("₹", " "))
    raw_tokens = [tok.lower() for tok in TOKEN_RE.findall(cleaned_query)]
    mapped_tokens: List[str] = []
    for tok in raw_tokens:
        mapped = MULTILINGUAL_ALIASES.get(tok, tok)
        mapped_tokens.append(mapped)

    normalized = " ".join(mapped_tokens)
    max_budget, min_budget = parse_budget(cleaned_query, normalized)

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
        tokens=[t for t in mapped_tokens if t not in {"the", "a", "an", "in", "for", "of", "and", "is", "to", "me", "need", "show"}],
        max_budget=max_budget,
        min_budget=min_budget,
        category=category,
        brands=brands,
        entities=entities,
    )


def embed_text(text: str, dim: int = VECTOR_DIM) -> List[float]:
    """Generate deterministic L2-normalized hashed word + char trigram embedding."""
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
        digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
        slot = int.from_bytes(digest[:4], "little") % dim
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[slot] += sign * weight

    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def cosine_similarity(vec_a: Sequence[float], vec_b: Sequence[float]) -> float:
    """Compute cosine similarity clamped to [0, 1] for display."""
    dot = sum(a * b for a, b in zip(vec_a, vec_b, strict=True))
    return max(0.0, min(1.0, (dot + 1.0) / 2.0 if dot < 0 else dot))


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
