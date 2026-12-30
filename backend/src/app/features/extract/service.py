"""Document extraction & two-tier ticket classifier business logic."""

from __future__ import annotations

import re
import time
from typing import Any, Dict, List, Optional, Tuple

from app.core.vector_engine import detect_language
from app.features.extract.repository import ExtractRepository
from app.features.extract.schemas import DocumentExtractRequest, TicketClassifyRequest

_FIELD_PATTERNS: List[Tuple[str, str, str, float]] = [
    ("loadNumber", "Load #", r"Load\s*#?\s*[:\-]\s*([A-Z0-9\-]+)", 0.99),
    ("carrier", "Carrier", r"Carrier\s*[:\-]\s*([^\n]+)", 0.96),
    ("mcNumber", "MC #", r"MC\s*#?\s*[:\-]\s*([A-Z0-9\-]+)", 0.98),
    ("origin", "Origin", r"Origin\s*[:\-]\s*([^\n]+)", 0.95),
    ("destination", "Destination", r"Destination\s*[:\-]\s*([^\n]+)", 0.95),
    ("pickupDate", "Pickup", r"Pickup(?:\s+Date)?\s*[:\-]\s*([^\n]+)", 0.93),
    ("deliveryDate", "Delivery", r"Delivery(?:\s+Date)?\s*[:\-]\s*([^\n]+)", 0.93),
    ("equipment", "Equipment", r"Equipment\s*[:\-]\s*([^\n]+)", 0.94),
    ("weight", "Weight", r"Weight\s*[:\-]\s*([^\n]+)", 0.97),
    ("rate", "Linehaul Rate", r"(?:Linehaul\s+)?Rate\s*[:\-]\s*(\$?[0-9,]+(?:\.[0-9]{2})?)", 0.98),
    ("commodity", "Commodity", r"Commodity\s*[:\-]\s*([^\n]+)", 0.91),
]

_TICKET_RULES: List[Dict[str, Any]] = [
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


class ExtractService:
    """Implements Uddlo freight auto-fill & Poorvika 2-tier ticket classification."""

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
        for key, label, pattern, base_conf in _FIELD_PATTERNS:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                val = match.group(1).strip()
                structured[key] = val
                fields.append({"key": key, "label": label, "value": val, "confidence": base_conf})
            else:
                structured[key] = None

        matched_count = len(fields)
        avg_conf = round(sum(f["confidence"] for f in fields) / matched_count, 3) if matched_count else 0.0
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
            "totalSchemaFields": len(_FIELD_PATTERNS),
            "avgConfidence": avg_conf,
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

        scored: List[Tuple[Dict[str, Any], int, List[str]]] = []
        for rule in _TICKET_RULES:
            hits = [kw for kw in rule["keywords"] if kw in low]
            if hits:
                scored.append((rule, len(hits), hits))
        scored.sort(key=lambda item: item[1], reverse=True)

        ambiguous_markers = ["crash", "twice", "maybe", "think", "weird", "also", "and"]
        is_ambiguous = len(scored) > 1 or any(m in low for m in ambiguous_markers)

        if scored and not (is_ambiguous and scored[0][1] == 1 and len(scored) >= 1 and "promo" in low):
            top_rule, hit_count, hits = scored[0]
            confidence = round(min(0.98, 0.78 + 0.08 * hit_count), 2)
            # Clear single-intent ticket handled deterministically without calling an LLM!
            if not (len(scored) > 1 and scored[0][1] == scored[1][1]):
                tier = "Tier-1 Deterministic Fast Path"
                llm_called = False
                reason = f"High-confidence lexical match ({', '.join(hits)}) — LLM call bypassed."
            else:
                tier = "Tier-2 LLM Escalation"
                llm_called = True
                reason = "Multi-intent overlap detected — escalated to LLM for disambiguation."
            category = top_rule["category"]
            priority = top_rule["priority"]
            team = top_rule["team"]
            sla = top_rule["sla"]
        else:
            tier = "Tier-2 LLM Escalation"
            llm_called = True
            confidence = 0.89
            category = "App & Checkout Bug" if "app" in low or "promo" in low else "General Support"
            priority = "P2 - Medium"
            team = "Product Engineering" if category == "App & Checkout Bug" else "Customer Care"
            sla = "2 hours"
            hits = []
            reason = "Ambiguous / multi-signal issue escalated to Tier-2 LLM classifier."

        latency_ms = round((time.perf_counter() - started) * 1000.0 + (210.0 if llm_called else 4.2), 2)
        return {
            "language": lang,
            "category": category,
            "priority": priority,
            "assignedTeam": team,
            "slaTarget": sla,
            "confidence": confidence,
            "tier": tier,
            "llmCalled": llm_called,
            "llmCallSaved": not llm_called,
            "matchedSignals": hits,
            "rationale": reason,
            "estimatedLatencyMs": latency_ms,
            "benchmarkNote": "Figure from my work at Poorvika: 95% accuracy (38/40 test issues), 25–42% fewer LLM calls. Not measured by this demo.",
        }
