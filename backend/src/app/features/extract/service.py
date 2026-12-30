"""Document field extraction and the first tier of a two-tier ticket classifier.

Both are rule engines (regular expressions and keyword lists). The classifier decides
whether a ticket can be routed by rules alone (tier 1) or needs the LLM (tier 2). This demo
never calls an LLM: for tier 2 it says so and shows the rule engine's best guess.

The browser has a TypeScript port (frontend/src/shared/demo/extractEngine.ts); keep both equal.
"""

from __future__ import annotations

import re
import time
from typing import Any, Dict, List, Optional, Tuple

from app.core.vector_engine import detect_language
from app.features.extract.repository import ExtractRepository
from app.features.extract.schemas import DocumentExtractRequest, TicketClassifyRequest

# (key, label, pattern). A field is either found by its pattern or it is not; there is no
# model here, so there is no confidence score to report.
FIELD_PATTERNS: List[Tuple[str, str, str]] = [
    ("loadNumber", "Load #", r"Load\s*#?\s*[:\-]\s*([A-Z0-9\-]+)"),
    ("carrier", "Carrier", r"Carrier\s*[:\-]\s*([^\n]+)"),
    ("mcNumber", "MC #", r"MC\s*#?\s*[:\-]\s*([A-Z0-9\-]+)"),
    ("origin", "Origin", r"Origin\s*[:\-]\s*([^\n]+)"),
    ("destination", "Destination", r"Destination\s*[:\-]\s*([^\n]+)"),
    ("pickupDate", "Pickup", r"Pickup(?:\s+Date)?\s*[:\-]\s*([^\n]+)"),
    ("deliveryDate", "Delivery", r"Delivery(?:\s+Date)?\s*[:\-]\s*([^\n]+)"),
    ("equipment", "Equipment", r"Equipment\s*[:\-]\s*([^\n]+)"),
    ("weight", "Weight", r"Weight\s*[:\-]\s*([^\n]+)"),
    ("rate", "Linehaul Rate", r"(?:Linehaul\s+)?Rate\s*[:\-]\s*(\$?[0-9,]+(?:\.[0-9]{2})?)"),
    ("commodity", "Commodity", r"Commodity\s*[:\-]\s*([^\n]+)"),
]
# ASCII-only and case-insensitive, the same meaning the patterns have in JavaScript.
_FIELD_FLAGS = re.IGNORECASE | re.ASCII

TICKET_RULES: List[Dict[str, Any]] = [
    {
        "category": "Billing & Payment",
        "priority": "P1 - High",
        "team": "Payments Ops",
        "sla": "15 mins",
        "keywords": ["upi", "payment", "deducted", "refund", "charged", "card", "transaction", "பணம்", "கட்டணம்"],
    },
    {
        "category": "Delivery & Dispatch",
        "priority": "P2 - Medium",
        "team": "Logistics Desk",
        "sla": "1 hour",
        "keywords": ["dispatch", "delivery", "tracking", "shipping", "delay", "order", "courier", "eppo", "aagala", "டெலிவரி"],
    },
    {
        "category": "Warranty & Hardware",
        "priority": "P2 - Medium",
        "team": "Service Center",
        "sla": "2 hours",
        "keywords": ["warranty", "battery", "charger", "broken", "screen", "service", "வாரண்டி", "பேட்டரி", "சார்ஜ்"],
    },
    {
        "category": "Account & Security",
        "priority": "P1 - High",
        "team": "Trust & Safety",
        "sla": "30 mins",
        "keywords": ["login", "otp", "2fa", "password", "hacked", "locked", "unauthorized", "account"],
    },
]


# Words that make a ticket uncertain even when one category matches ("I think", "maybe").
AMBIGUITY_MARKERS: Tuple[str, ...] = ("maybe", "think", "weird", "not sure", "twice", "also")

TIER_1 = "Tier-1 Deterministic Fast Path"
TIER_2 = "Tier-2 · needs the LLM (not called in this demo)"
BENCHMARK_NOTE = (
    "Figure from my work at Poorvika: 95% accuracy (38/40 test issues), 25–42% fewer LLM calls. "
    "Not measured by this demo."
)


class ExtractService:
    """Freight document field extraction and tier-1 ticket routing."""

    def __init__(self, repo: ExtractRepository) -> None:
        self.repo = repo

    def get_samples(self) -> Dict[str, Any]:
        return {
            "documents": self.repo.get_sample_documents(),
            "tickets": self.repo.get_sample_tickets(),
            "tmsStatuses": self.repo.get_tms_statuses(),
        }

    def extract_document(self, req: DocumentExtractRequest) -> Dict[str, Any]:
        started = time.perf_counter()
        text = req.text
        detected_type = req.docType
        if detected_type == "auto":
            low = text.lower()
            if "bill of lading" in low or "bol" in low:
                detected_type = "bill_of_lading"
            elif "invoice" in low:
                detected_type = "invoice"
            else:
                detected_type = "rate_confirmation"

        fields: List[Dict[str, Any]] = []
        structured: Dict[str, Optional[str]] = {}
        for key, label, pattern in FIELD_PATTERNS:
            match = re.search(pattern, text, _FIELD_FLAGS)
            if match:
                val = match.group(1).strip()
                structured[key] = val
                fields.append({"key": key, "label": label, "value": val})
            else:
                structured[key] = None

        matched_count = len(fields)
        initial_status = (
            "Invoiced" if detected_type == "invoice"
            else "Loaded" if detected_type == "bill_of_lading"
            else "Pending Dispatch"
        )
        statuses = self.repo.get_tms_statuses()
        latency_ms = round((time.perf_counter() - started) * 1000.0, 2)

        return {
            "docType": detected_type,
            "extractedCount": matched_count,
            "totalSchemaFields": len(FIELD_PATTERNS),
            "fields": fields,
            "structured": structured,
            "tmsWorkflow": {
                "activeStatus": initial_status,
                "activeIndex": statuses.index(initial_status) if initial_status in statuses else 0,
                "statuses": statuses,
            },
            "latencyMs": latency_ms,
        }

    def classify_ticket(self, req: TicketClassifyRequest) -> Dict[str, Any]:
        started = time.perf_counter()
        low = req.text.lower()
        lang = detect_language(req.text)

        scored: List[Tuple[Dict[str, Any], List[str]]] = []
        for rule in TICKET_RULES:
            hits = [kw for kw in rule["keywords"] if kw in low]
            if hits:
                scored.append((rule, hits))
        # Most matched keywords first; the order of TICKET_RULES breaks ties.
        scored.sort(key=lambda item: len(item[1]), reverse=True)

        clear_winner = bool(scored) and (len(scored) == 1 or len(scored[0][1]) > len(scored[1][1]))
        has_ambiguity_word = any(marker in low for marker in AMBIGUITY_MARKERS)

        if clear_winner and not has_ambiguity_word:
            top_rule, hits = scored[0]
            needs_llm = False
            tier = TIER_1
            category = top_rule["category"]
            priority = top_rule["priority"]
            team = top_rule["team"]
            sla = top_rule["sla"]
            reason = f"Clear keyword match ({', '.join(hits)}). Routed by rules; no LLM call needed."
        else:
            needs_llm = True
            tier = TIER_2
            if scored:
                top_rule, hits = scored[0]
                category = top_rule["category"]
                priority = top_rule["priority"]
                team = top_rule["team"]
                sla = top_rule["sla"]
                why = (
                    "the wording is uncertain" if clear_winner
                    else "more than one category matches equally"
                )
                reason = (
                    f"Not clear enough for rules alone: {why}. In production this ticket goes to the "
                    "LLM. This demo does not call one; the values shown are the rule engine's best guess."
                )
            else:
                hits = []
                category = "General Support"
                priority = "P2 - Medium"
                team = "Customer Care"
                sla = "2 hours"
                reason = (
                    "No rule matched. In production this ticket goes to the LLM. This demo does not "
                    "call one; the values shown are the default queue."
                )

        return {
            "language": lang,
            "category": category,
            "priority": priority,
            "assignedTeam": team,
            "slaTarget": sla,
            "tier": tier,
            "needsLlm": needs_llm,
            "matchedSignals": hits,
            "rationale": reason,
            "latencyMs": round((time.perf_counter() - started) * 1000.0, 2),
            "benchmarkNote": BENCHMARK_NOTE,
        }
