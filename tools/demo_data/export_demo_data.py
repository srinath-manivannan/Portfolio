#!/usr/bin/env python3
"""Export the backend's demo data and reference answers for the browser engines.

The backend (Python) owns the data and the reference behaviour. The site also has to work
with no backend at all, so the browser carries a TypeScript port of the same engines. This
script writes three files into frontend/src/shared/demo/:

  portfolioData.generated.json  profile, experience, projects, repos, skills
  demoData.generated.json       word lists, sample catalogue, RAG chunks, rules, samples, racks
  demoGolden.generated.json     inputs with the answers the Python engines give (tests only)

Usage (from the repository root, with the backend packages installed):
  python tools/demo_data/export_demo_data.py           write the files
  python tools/demo_data/export_demo_data.py --check   exit 1 if a file is out of date

A backend test runs the check, and a frontend test compares the TypeScript engines with the
golden file. Change data or engine behaviour on the Python side, run this script, then make
the TypeScript port match until its tests pass.
"""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "src"))

from app.core import vector_engine as ve  # noqa: E402
from app.core.config import Settings  # noqa: E402
from app.core.llm_adapters import LLMProviderGateway  # noqa: E402
from app.data.catalog_data import CATALOG_ITEMS  # noqa: E402
from app.data.experience_data import EXPERIENCES, SKILL_GROUPS  # noqa: E402
from app.data.profile_data import PROFILE_DATA, ROLE_LENSES  # noqa: E402
from app.data.projects_data import GITHUB_REPOS, PROJECTS  # noqa: E402
from app.data.rag_corpus import RAG_CHUNKS  # noqa: E402
from app.data.warehouse_data import (  # noqa: E402
    SAMPLE_DOCUMENTS,
    SAMPLE_TICKETS,
    TMS_STATUS_LIFECYCLE,
    WAREHOUSE_RACKS,
)
from app.features.extract import service as extract_service  # noqa: E402
from app.features.extract.repository import ExtractRepository  # noqa: E402
from app.features.extract.schemas import DocumentExtractRequest, TicketClassifyRequest  # noqa: E402
from app.features.rag import service as rag_service  # noqa: E402
from app.features.rag.repository import RagRepository  # noqa: E402
from app.features.rag.schemas import RagAskRequest  # noqa: E402
from app.features.rag.service import RagService  # noqa: E402
from app.features.search import service as search_service  # noqa: E402
from app.features.search.repository import SearchRepository  # noqa: E402
from app.features.search.schemas import SearchQueryRequest  # noqa: E402
from app.features.search.service import SearchService  # noqa: E402
from app.features.voice import service as voice_service  # noqa: E402
from app.features.voice.schemas import VoiceTurnRequest  # noqa: E402
from app.features.warehouse.schemas import FitCheckRequest  # noqa: E402
from app.features.warehouse.service import WarehouseService  # noqa: E402

OUT_DIR = ROOT / "frontend" / "src" / "shared" / "demo"

# Measured per request, so they differ on every run and are left out of the comparison.
TIMING_KEYS = {"totalMs", "latencyMs", "turnMs", "pipelineTimings"}

SEARCH_CASES: List[Dict[str, Any]] = [
    {"query": "20k kulla 5g phone kaattu", "scope": "catalog", "limit": 8},
    {"query": "best gaming laptop under 65000", "scope": "catalog", "limit": 5},
    {"query": "₹35,000 கீழ் நல்ல கேமரா போன்", "scope": "catalog", "limit": 8},
    {"query": "samsung amoled phone 15k-30k", "scope": "catalog", "limit": 8},
    {"query": "laptop above 50000 with ssd", "scope": "catalog", "limit": 8},
    {"query": "budget earbuds", "scope": "catalog", "limit": 4},
    {"query": "apple", "scope": "catalog", "limit": 8},
    {"query": "25 aayiram kulla nalla mobile venum", "scope": "catalog", "limit": 6},
    {"query": "smartwatch", "scope": "catalog", "limit": 8},
    {"query": "voice agent with barge-in", "scope": "portfolio", "limit": 6},
    {"query": "trucking tms stripe rbac", "scope": "portfolio", "limit": 6},
    {"query": "rag failover gemini", "scope": "all", "limit": 8},
    {"query": "warehouse 3d three.js", "scope": "all", "limit": 8},
    {"query": "zzzz qqqq", "scope": "all", "limit": 8},
    {"query": "samsng", "scope": "catalog", "limit": 8},
    {"query": "nothing", "scope": "catalog", "limit": 8},
    {"query": "macbook", "scope": "catalog", "limit": 8},
    {"query": "iphone under 70000", "scope": "catalog", "limit": 8},
    {"query": "xiaomi phone", "scope": "catalog", "limit": 8},
    {"query": "pixel or oneplus", "scope": "catalog", "limit": 8},
    {"query": "phone", "scope": "all", "limit": 24},
    {"query": "1,20,000 macbook", "scope": "catalog", "limit": 8},
    {"query": "gaming phone under 25000", "scope": "catalog", "limit": 8},
    {"query": "20k kulla best 5g phone", "scope": "catalog", "limit": 8},
    {"query": "₹35,000 கீழ் லேப்டாப்", "scope": "catalog", "limit": 8},
    {"query": "voice agent latency tests", "scope": "portfolio", "limit": 8},
    {"query": "uddlo stripe rbac", "scope": "portfolio", "limit": 8},
]
RAG_CASES: List[Dict[str, Any]] = [
    {"question": "How does the voice agent handle barge-in?", "topK": 3, "simulateOpenAiOutage": False},
    {"question": "What is Uddlo and who uses it?", "topK": 3, "simulateOpenAiOutage": True},
    {"question": "217 rules OWASP Distroless headers", "topK": 4, "simulateOpenAiOutage": False},
    {"question": "தமிழ் தேடல் எப்படி வேலை செய்கிறது", "topK": 2, "simulateOpenAiOutage": False},
    {"question": "ChurnGuard RAG accuracy", "topK": 6, "simulateOpenAiOutage": True},
    {"question": "xyzzy", "topK": 1, "simulateOpenAiOutage": False},
    {"question": "who won the world cup", "topK": 3, "simulateOpenAiOutage": True},
    {"question": "What did Srinath build at Poorvika?", "topK": 3, "simulateOpenAiOutage": False},
    {"question": "tamil search latency", "topK": 3, "simulateOpenAiOutage": False},
]
VOICE_CASES: List[Dict[str, str]] = [
    {"transcript": "20k kulla 5g phone kaattu", "language": "auto"},
    {"transcript": "show me a gaming laptop under 70000", "language": "en"},
    {"transcript": "₹15,000 கீழ் போன் காட்டு", "language": "auto"},
    {"transcript": "phone under 500", "language": "auto"},
    {"transcript": "open the warehouse racks in 3d", "language": "auto"},
    {"transcript": "Tell me about Uddlo TMS", "language": "auto"},
    {"transcript": "tell me your experience", "language": "ta"},
    {"transcript": "unga experience enna", "language": "tanglish"},
    {"transcript": "who are you", "language": "auto"},
]
TICKET_CASES: List[str] = [ticket["text"] for ticket in SAMPLE_TICKETS] + [
    "Payment deducted via UPI but order confirmation failed",
    "I think my payment was deducted twice, not sure",
    "I want a refund under warranty",
    "Hello, I have a question about your store timings.",
    "OTP not received and my account is locked",
    "payment failed and delivery delayed",
    "பணம் கழிக்கப்பட்டது ஆனால் டெலிவரி இல்லை",
]
DOC_CASES: List[Dict[str, str]] = [
    {"text": doc["content"], "docType": "auto"} for doc in SAMPLE_DOCUMENTS
] + [
    {"text": "load # : hx-1\ncarrier - Tiny Freight\nrate: $900", "docType": "auto"},
    {"text": "Nothing useful in this text at all.", "docType": "invoice"},
    {"text": "BOL\nLoad #: AB-12\nWeight: 1,200 lbs\nRate: 1,250.50", "docType": "auto"},
]
FIT_CASES: List[Dict[str, Any]] = [
    {"skuName": "iPhone 16 Pro Cartons", "lengthCm": 40, "widthCm": 30, "heightCm": 25, "weightKg": 5, "quantity": 10},
    {"skuName": "Half-litre cubes", "lengthCm": 5, "widthCm": 5, "heightCm": 5, "weightKg": 0.25, "quantity": 1},
    {"skuName": "Fridge pallets", "lengthCm": 200, "widthCm": 120, "heightCm": 200, "weightKg": 180, "quantity": 5},
    {"skuName": "Laptop sleeves", "lengthCm": 38.5, "widthCm": 27.5, "heightCm": 2.5, "weightKg": 0.35, "quantity": 500},
    {"skuName": "Heavy but small", "lengthCm": 10, "widthCm": 10, "heightCm": 10, "weightKg": 500, "quantity": 2},
]
ANALYZE_CASES: List[str] = sorted(
    {case["query"] for case in SEARCH_CASES}
    | {case["transcript"] for case in VOICE_CASES}
    | {
        "15k to 25k phone", "min 30000 laptop", "phone mela 20000", "20கீழ்", "OLED 5G Fast Charging",
        "", "   ", "gaming phone under 25000", "recover my phone under 9000", "laptop more than 40000",
        "15-25k phone", "15000 to 25000", "1.5k earbuds", "1.2 lakh laptop", "2 lakhs macbook",
        "iphone 15", "phone under 400", "20k kulla samsung 5g phone kaattu", "İstanbul Σ ΣΑΣ phone",
        "15k–30k phone", "price 12,499.50 only",
    }
)
EMBED_CASES: List[str] = ["5g phone", "குரல் தேடல் voice search", "Samsung Galaxy A35 5G", "a", ""]
ROUND_CASES: List[List[float]] = [
    [0.125, 2], [0.375, 2], [2.675, 2], [1.005, 2], [12.25, 1], [12.35, 1], [-0.125, 2], [0.5, 0],
    [1.5, 0], [2.5, 0], [43.888888888888886, 1], [0.00005, 4], [0.12345, 4], [1e-7, 4], [1234.5678, 2],
    [0.30000000000000004, 1], [99.95, 1], [100.0, 1], [0.0, 4], [-2.5, 0],
]


def strip_timings(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: strip_timings(v) for k, v in value.items() if k not in TIMING_KEYS}
    if isinstance(value, list):
        return [strip_timings(v) for v in value]
    return value


def build_portfolio_data() -> Dict[str, Any]:
    return {
        "profile": {
            **PROFILE_DATA,
            "roleLenses": ROLE_LENSES,
            "providers": {
                "gemini": "local-engine",
                "openai": "local-engine",
            },
        },
        "experiences": EXPERIENCES,
        "projects": PROJECTS,
        "repos": GITHUB_REPOS,
        "skills": SKILL_GROUPS,
    }


def build_demo_data() -> Dict[str, Any]:
    layout = WarehouseService().get_layout()
    return {
        "lexicon": {
            "vectorDim": ve.VECTOR_DIM,
            "aliases": ve.MULTILINGUAL_ALIASES,
            "brands": sorted(ve.KNOWN_BRANDS),
            "categories": sorted(ve.KNOWN_CATEGORIES),
            "specs": sorted(ve.KNOWN_SPECS),
            "tanglishMarkers": sorted(ve.TANGLISH_MARKERS),
            "stopwords": sorted(ve.STOPWORDS),
            "lowerBoundWords": sorted(ve.LOWER_BOUND_WORDS),
        },
        "catalog": CATALOG_ITEMS,
        "ragChunks": RAG_CHUNKS,
        "rag": {
            "minRelevance": rag_service.MIN_RELEVANCE,
            "notFoundAnswer": rag_service.NOT_FOUND_ANSWER,
        },
        "search": {"minRelevance": search_service.MIN_RELEVANCE},
        "extract": {
            "fieldPatterns": [
                {"key": key, "label": label, "pattern": pattern}
                for key, label, pattern in extract_service.FIELD_PATTERNS
            ],
            "ticketRules": extract_service.TICKET_RULES,
            "ambiguityMarkers": list(extract_service.AMBIGUITY_MARKERS),
            "tier1": extract_service.TIER_1,
            "tier2": extract_service.TIER_2,
            "benchmarkNote": extract_service.BENCHMARK_NOTE,
            "samples": {
                "documents": SAMPLE_DOCUMENTS,
                "tickets": SAMPLE_TICKETS,
                "tmsStatuses": TMS_STATUS_LIFECYCLE,
            },
        },
        "warehouse": {
            "facility": layout["facility"],
            "dimensionsM": layout["dimensionsM"],
            "racks": WAREHOUSE_RACKS,
        },
        "voice": {
            "searchWords": list(voice_service.SEARCH_WORDS),
            "warehouseWords": list(voice_service.WAREHOUSE_WORDS),
            "tmsWords": list(voice_service.TMS_WORDS),
            "productionFigures": voice_service.PRODUCTION_FIGURES,
        },
    }


def build_golden() -> Dict[str, Any]:
    search = SearchService(SearchRepository())
    rag = RagService(RagRepository(), LLMProviderGateway(Settings()))
    voice = voice_service.VoiceService(search)
    extract = extract_service.ExtractService(ExtractRepository())
    warehouse = WarehouseService()

    def analysis(query: str) -> Dict[str, Any]:
        a = ve.analyze_query(query)
        return {
            "language": a.language,
            "normalized": a.normalized,
            "tokens": a.tokens,
            "maxBudget": a.max_budget,
            "minBudget": a.min_budget,
            "category": a.category,
            "brands": a.brands,
            "entities": [{"label": e.label, "value": e.value, "normalized": e.normalized} for e in a.entities],
        }

    return {
        "round": [{"value": v, "digits": int(d), "expected": round(v, int(d))} for v, d in ROUND_CASES],
        "hash": [{"text": t, "expected": ve.fnv1a_32(t.encode("utf-8"))} for t in EMBED_CASES + ["w:phone", "c:போன"]],
        "embed": [{"text": t, "expected": ve.embed_text(t)} for t in EMBED_CASES],
        "analyze": [{"query": q, "expected": analysis(q)} for q in ANALYZE_CASES],
        "search": [
            {"input": case, "expected": strip_timings(search.search(SearchQueryRequest(**case)))}
            for case in SEARCH_CASES
        ],
        "rag": [
            {"input": case, "expected": strip_timings(asyncio.run(rag.ask(RagAskRequest(**case))))}
            for case in RAG_CASES
        ],
        "voice": [
            {"input": case, "expected": strip_timings(voice.process_turn(VoiceTurnRequest(**case)))}
            for case in VOICE_CASES
        ],
        "extractDocument": [
            {"input": case, "expected": strip_timings(extract.extract_document(DocumentExtractRequest(**case)))}
            for case in DOC_CASES
        ],
        "classifyTicket": [
            {"input": text, "expected": strip_timings(extract.classify_ticket(TicketClassifyRequest(text=text)))}
            for text in TICKET_CASES
        ],
        "warehouseLayout": warehouse.get_layout(),
        "fitCheck": [
            {"input": case, "expected": warehouse.check_fit(FitCheckRequest(**case))} for case in FIT_CASES
        ],
    }


def render(data: Dict[str, Any], compact: bool = False) -> str:
    if compact:
        return json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    return json.dumps(data, ensure_ascii=False, indent=1) + "\n"


def build_files() -> Dict[str, str]:
    return {
        "portfolioData.generated.json": render(build_portfolio_data()),
        "demoData.generated.json": render(build_demo_data()),
        "demoGolden.generated.json": render(build_golden(), compact=True),
    }


def main() -> int:
    files = build_files()
    if "--check" in sys.argv[1:]:
        stale = [
            name for name, text in files.items()
            if not (OUT_DIR / name).exists() or (OUT_DIR / name).read_text(encoding="utf-8") != text
        ]
        if stale:
            print("Out of date: " + ", ".join(stale))
            print("Run: python tools/demo_data/export_demo_data.py")
            return 1
        print("Demo data files are up to date.")
        return 0
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, text in files.items():
        (OUT_DIR / name).write_text(text, encoding="utf-8")
        print(f"wrote {name} ({len(text.encode('utf-8')) / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
