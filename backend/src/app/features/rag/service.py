"""RAG service implementing retrieval, citations & OpenAI-to-Gemini failover."""

from __future__ import annotations

import time
from typing import Any, Dict, List

from app.core.llm_adapters import LLMProviderGateway
from app.core.vector_engine import analyze_query
from app.features.rag.repository import RagRepository
from app.features.rag.schemas import RagAskRequest

# Below this score the best passage has next to nothing in common with the question.
MIN_RELEVANCE = 0.12
NOT_FOUND_ANSWER = (
    "I could not find that in Srinath's project notes. Try asking about Uddlo, the voice agent, "
    "the search engine, the ticket classifier, ChurnGuard or the warehouse planner."
)

SYSTEM_PROMPT = (
    "You are Srinath Manivannan's technical architecture assistant. Answer concisely and strictly "
    "from the provided verified context chunks. Include inline citations like [1], [2]. Never invent metrics."
)


class RagService:
    """Grounded RAG pipeline with provider circuit-breaker failover."""

    def __init__(self, repo: RagRepository, llm: LLMProviderGateway) -> None:
        self.repo = repo
        self.llm = llm

    async def ask(self, req: RagAskRequest) -> Dict[str, Any]:
        started = time.perf_counter()
        analysis = analyze_query(req.question)
        scored = self.repo.index.score_all(analysis.normalized, analysis.tokens)
        scored.sort(key=lambda item: item[1], reverse=True)
        # Passages with next to nothing in common with the question are not passed on: the
        # answer must come from the notes or say that the notes do not cover it.
        top = [item for item in scored[: req.topK] if item[1] >= MIN_RELEVANCE]

        chunks: List[Dict[str, Any]] = []
        context_lines: List[str] = []
        for idx, (doc_id, hybrid, bm25_s, vec_s) in enumerate(top, start=1):
            raw = self.repo.chunk_map[doc_id]
            chunks.append({
                "citation": idx,
                "id": raw["id"],
                "source": raw["source"],
                "section": raw["section"],
                "snippet": raw["text"],
                "score": hybrid,
                "bm25Score": bm25_s,
                "vectorScore": vec_s,
            })
            context_lines.append(f"[{idx}] {raw['source']} — {raw['text']}")

        context_prompt = f"Question: {req.question}\n\nVerified Context:\n" + "\n".join(context_lines)

        failover_triggered = False
        failover_reason: str | None = None
        provider_used = "openai-primary"
        generation_mode = "local-grounded-synthesis"
        answer: str | None = None

        if req.simulateOpenAiOutage:
            failover_triggered = True
            failover_reason = "Simulated HTTP 503 from OpenAI primary -> circuit breaker tripped"
            provider_used = "gemini-failover"

        if not chunks:
            # Nothing relevant was retrieved, so no model is asked to answer from nothing.
            answer = NOT_FOUND_ANSWER
        elif req.simulateOpenAiOutage:
            live = await self.llm.generate_with_gemini(context_prompt, SYSTEM_PROMPT)
            if live:
                answer = live
                generation_mode = "live-gemini-api"
        else:
            live_openai = await self.llm.generate_with_openai(context_prompt, SYSTEM_PROMPT)
            if live_openai:
                answer = live_openai
                generation_mode = "live-openai-api"
            else:
                live_gemini = await self.llm.generate_with_gemini(context_prompt, SYSTEM_PROMPT)
                if live_gemini:
                    failover_triggered = True
                    failover_reason = "OpenAI key not set; routed to Gemini"
                    provider_used = "gemini-failover"
                    answer = live_gemini
                    generation_mode = "live-gemini-api"

        if answer is None:
            # No model answered: quote the retrieved passages, each with its citation number.
            parts = [f"From Srinath's project notes: {chunks[0]['snippet']} [1]"]
            if len(chunks) > 1:
                parts.append(f"Also, from {chunks[1]['source']}: {chunks[1]['snippet']} [2]")
            if len(chunks) > 2:
                parts.append(f"Related ({chunks[2]['section']}): {chunks[2]['snippet']} [3]")
            answer = "\n\n".join(parts)

        latency_ms = round((time.perf_counter() - started) * 1000.0, 2)
        return {
            "question": req.question,
            "answer": answer,
            "providerUsed": provider_used,
            "generationMode": generation_mode,
            "failoverTriggered": failover_triggered,
            "failoverReason": failover_reason,
            "circuitBreakerState": "OPEN · failover route" if failover_triggered else "CLOSED · primary route",
            "vectorStore": "embedded-hybrid-bm25-cosine",
            "latencyMs": latency_ms,
            "chunks": chunks,
        }
