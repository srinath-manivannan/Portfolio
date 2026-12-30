"""Voice turn service: keyword router, tool-call trace, measured timings.

The router is a set of keyword rules, not a model. One tool is real in this demo
(`search_retail_catalog` runs the demo search engine); the other three return fixed answers.
Every `latencyMs` is measured on this request. The figures under `productionFigures` come
from the production agent built at work and are not measured here.

The browser has a TypeScript port (frontend/src/shared/demo/voiceEngine.ts); keep both equal.
"""

from __future__ import annotations

import time
from typing import Any, Dict, List

from app.core.vector_engine import analyze_query
from app.data.projects_data import PROJECTS
from app.data.warehouse_data import WAREHOUSE_RACKS
from app.features.search.repository import SearchRepository
from app.features.search.schemas import SearchQueryRequest
from app.features.search.service import SearchService
from app.features.voice.schemas import VoiceTurnRequest

SEARCH_WORDS = ("phone", "laptop", "under", "budget", "smartwatch", "audio", "5g")
WAREHOUSE_WORDS = ("warehouse", "rack", "3d", "qr", "bin")
TMS_WORDS = ("uddlo", "tms", "freight", "truck", "haulxp")

# From the production voice agent (see the Metrics page). Not measured by this demo.
PRODUCTION_FIGURES: Dict[str, int] = {
    "targetTtfaMs": 500,
    "bargeInTargetMs": 300,
    "costSavingsPercent": 55,
}


def _ms_since(started: float) -> float:
    return round((time.perf_counter() - started) * 1000.0, 2)


class VoiceService:
    """Routes one spoken utterance to a tool and builds the spoken reply."""

    def __init__(self, search_service: SearchService) -> None:
        self.search_service = search_service

    def process_turn(self, req: VoiceTurnRequest) -> Dict[str, Any]:
        t0 = time.perf_counter()
        analysis = analyze_query(req.transcript)
        lang = req.language if req.language != "auto" else analysis.language
        low = analysis.normalized.lower()

        tool_calls: List[Dict[str, Any]] = []
        reply_text = ""
        suggested_route: str | None = None

        tool_started = time.perf_counter()
        if any(k in low for k in SEARCH_WORDS):
            search_res = self.search_service.search(
                SearchQueryRequest(query=req.transcript, scope="catalog", limit=3)
            )
            top_items = search_res["results"]
            tool_calls.append({
                "tool": "search_retail_catalog",
                "args": {"query": req.transcript, "maxBudgetInr": analysis.max_budget, "lang": lang},
                "status": "ok",
                "resultCount": len(top_items),
                "latencyMs": _ms_since(tool_started),
            })
            if top_items:
                names = ", ".join(f"{it['title']} at ₹{it['priceInr']:,}" for it in top_items[:2])
                if lang == "ta":
                    reply_text = f"உங்கள் பட்ஜெட்டுக்கு சிறந்த தேர்வுகள்: {names}. முழு விவரங்களை Search Lab-ல் பார்க்கலாம்."
                elif lang == "tanglish":
                    reply_text = f"Unga budget-ku super options: {names}. Innum compare panna Search Lab open pannunga!"
                else:
                    reply_text = f"Top matches within your criteria: {names}. You can inspect the ranking pipeline in Search Lab."
            else:
                reply_text = "I checked the catalog but found no exact match under that constraint. Try raising the budget slightly."
            suggested_route = "/labs/search"
        elif any(k in low for k in WAREHOUSE_WORDS):
            rack_count = len(WAREHOUSE_RACKS)
            tool_calls.append({
                "tool": "open_warehouse_planner",
                "args": {"mode": "3d-orbit", "heatmap": True},
                "status": "ok",
                "resultCount": rack_count,
                "latencyMs": _ms_since(tool_started),
            })
            reply_text = (
                f"The 3D Warehouse Layout Planner lets you inspect {rack_count} racks in 2D and Three.js 3D, "
                "run volumetric SKU fit checks, and print scannable QR bin labels."
            )
            suggested_route = "/labs/warehouse"
        elif any(k in low for k in TMS_WORDS):
            found = sum(1 for project in PROJECTS if project["id"] == "uddlo-tms")
            tool_calls.append({
                "tool": "get_project_architecture",
                "args": {"projectId": "uddlo-tms"},
                "status": "ok",
                "resultCount": found,
                "latencyMs": _ms_since(tool_started),
            })
            reply_text = (
                "Uddlo is a production US trucking TMS built end to end with React, TypeScript, Express, "
                "MongoDB, and AWS. It spans a 15+ status load lifecycle, offline Android driver app, "
                "live GPS WebSockets, Stripe billing, 5-role RBAC with 2FA, and Gemini document auto-fill."
            )
            suggested_route = "/systems"
        else:
            tool_calls.append({
                "tool": "get_career_metrics",
                "args": {"focus": "ai-engineering"},
                "status": "ok",
                "resultCount": None,
                "latencyMs": _ms_since(tool_started),
            })
            if lang == "ta":
                reply_text = (
                    "ஸ்ரீநாத் 3.5+ ஆண்டுகள் அனுபவம் கொண்ட AI மற்றும் Full-Stack Engineer. "
                    "420ms தமிழ்/Tanglish தேடல், 300ms-க்குள் barge-in கொண்ட குரல் முகவர், "
                    "மற்றும் Uddlo TMS ஆகியவற்றை உருவாக்கியுள்ளார்."
                )
            elif lang == "tanglish":
                reply_text = (
                    "Srinath 3.5+ years experience ulla Full-Stack AI Engineer. "
                    "420ms multilingual search, under 300ms barge-in voice agent (-55% cost), "
                    "and Uddlo US trucking TMS end-to-end build pannirukaru!"
                )
            else:
                reply_text = (
                    "Srinath Manivannan is a Full-Stack AI Engineer with 3.5+ years of experience. "
                    "His highlights include ~420 ms multilingual search (97.5% budget accuracy), "
                    "a Gemini Live voice agent with <300 ms barge-in and 55% lower cost, and Uddlo TMS."
                )
            suggested_route = "/experience"

        return {
            "transcript": req.transcript,
            "detectedLanguage": lang,
            "reply": reply_text,
            "speechLocale": "ta-IN" if lang == "ta" else "en-IN",
            "toolCalls": tool_calls,
            "suggestedRoute": suggested_route,
            "turnMs": _ms_since(t0),
            "productionFigures": dict(PRODUCTION_FIGURES),
        }


def build_voice_service() -> VoiceService:
    return VoiceService(SearchService(SearchRepository()))
