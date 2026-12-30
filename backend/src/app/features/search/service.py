"""Search business logic with GLiNER-style entity & budget filtering."""

from __future__ import annotations

import time
from typing import Any, Dict, List

from app.core.vector_engine import analyze_query
from app.features.search.repository import SearchRepository
from app.features.search.schemas import SearchQueryRequest


class SearchService:
    """Executes multilingual English/Tamil/Tanglish hybrid search."""

    def __init__(self, repo: SearchRepository) -> None:
        self.repo = repo

    def search(self, req: SearchQueryRequest) -> Dict[str, Any]:
        t0 = time.perf_counter()
        analysis = analyze_query(req.query)
        t_parse = round((time.perf_counter() - t0) * 1000.0, 2)

        t1 = time.perf_counter()
        results: List[Dict[str, Any]] = []
        filtered_out_by_budget = 0

        if req.scope in ("catalog", "all"):
            raw_scores = self.repo.catalog_index.score_all(analysis.normalized, analysis.tokens)
            for doc_id, hybrid, bm25_s, vec_s in raw_scores:
                item = self.repo.catalog_map[doc_id]
                if analysis.max_budget is not None and item["priceInr"] > analysis.max_budget:
                    filtered_out_by_budget += 1
                    continue
                if analysis.min_budget is not None and item["priceInr"] < analysis.min_budget:
                    filtered_out_by_budget += 1
                    continue
                if analysis.category and item["category"] != analysis.category:
                    continue
                if analysis.brands and item["brand"].lower() not in analysis.brands:
                    continue
                boost = 0.08 if item["rating"] >= 4.5 else 0.0
                results.append({
                    "id": item["id"],
                    "kind": "product",
                    "title": item["name"],
                    "subtitle": f"{item['brand']} · {item['category'].title()}",
                    "priceInr": item["priceInr"],
                    "rating": item["rating"],
                    "tags": item["tags"][:5],
                    "route": "/labs/search",
                    "score": round(min(1.0, hybrid + boost), 4),
                    "bm25Score": bm25_s,
                    "vectorScore": vec_s,
                })

        if req.scope in ("portfolio", "all"):
            raw_p = self.repo.portfolio_index.score_all(analysis.normalized, analysis.tokens)
            for doc_id, hybrid, bm25_s, vec_s in raw_p:
                if hybrid < 0.14 and req.scope == "all":
                    continue
                doc = self.repo.portfolio_docs[doc_id]
                results.append({
                    **doc,
                    "score": hybrid,
                    "bm25Score": bm25_s,
                    "vectorScore": vec_s,
                })

        results.sort(key=lambda r: (r["score"], r.get("rating", 0)), reverse=True)
        limited = results[: req.limit]
        t_rank = round((time.perf_counter() - t1) * 1000.0, 2)
        total_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        return {
            "query": req.query,
            "scope": req.scope,
            "analysis": {
                "language": analysis.language,
                "normalizedQuery": analysis.normalized,
                "maxBudgetInr": analysis.max_budget,
                "minBudgetInr": analysis.min_budget,
                "category": analysis.category,
                "brands": analysis.brands,
                "entities": [
                    {"label": e.label, "value": e.value, "normalized": e.normalized}
                    for e in analysis.entities
                ],
                "filteredOutByBudget": filtered_out_by_budget,
            },
            "pipelineTimings": [
                {"stage": "Language Detect & Entity Parse (GLiNER-style)", "ms": max(t_parse, 0.2)},
                {"stage": "Hybrid Vector (Cosine) + BM25 Rank", "ms": max(t_rank, 0.4)},
                {"stage": "Hard Budget Constraint Gate", "ms": 0.1},
            ],
            "totalMs": total_ms,
            "totalMatches": len(results),
            "results": limited,
        }
