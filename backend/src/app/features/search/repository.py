"""Search repository holding indexed catalog & portfolio records."""

from __future__ import annotations

from typing import Any, Dict, List

from app.core.vector_engine import HybridIndex
from app.data.catalog_data import CATALOG_ITEMS
from app.data.experience_data import EXPERIENCES
from app.data.projects_data import PROJECTS


class SearchRepository:
    """In-memory hybrid vector+BM25 indices for catalog and portfolio scopes."""

    def __init__(self) -> None:
        self.catalog_map: Dict[str, Dict[str, Any]] = {item["id"]: item for item in CATALOG_ITEMS}
        catalog_ids = [item["id"] for item in CATALOG_ITEMS]
        catalog_texts = [
            f"{item['name']} {item['brand']} {item['category']} {' '.join(item['tags'])} {item['priceInr']}"
            for item in CATALOG_ITEMS
        ]
        self.catalog_index = HybridIndex(catalog_ids, catalog_texts)

        self.portfolio_docs: Dict[str, Dict[str, Any]] = {}
        p_ids: List[str] = []
        p_texts: List[str] = []
        for proj in PROJECTS:
            doc_id = f"proj:{proj['id']}"
            self.portfolio_docs[doc_id] = {
                "id": proj["id"],
                "kind": "project",
                "title": proj["title"],
                "subtitle": proj["org"],
                "summary": proj["tagline"],
                "route": proj["labRoute"],
                "tags": proj["stack"],
                "score": 0.0,
            }
            p_ids.append(doc_id)
            p_texts.append(
                f"{proj['title']} {proj['org']} {proj['tagline']} {' '.join(proj['impact'])} {' '.join(proj['stack'])}"
            )
        for exp in EXPERIENCES:
            doc_id = f"exp:{exp['id']}"
            self.portfolio_docs[doc_id] = {
                "id": exp["id"],
                "kind": "experience",
                "title": f"{exp['role']} — {exp['company']}",
                "subtitle": exp["period"],
                "summary": exp["summary"],
                "route": "/experience",
                "tags": exp["stack"],
                "score": 0.0,
            }
            p_ids.append(doc_id)
            p_texts.append(
                f"{exp['role']} {exp['company']} {exp['summary']} {' '.join(exp['bullets'])} {' '.join(exp['stack'])}"
            )
        self.portfolio_index = HybridIndex(p_ids, p_texts)
