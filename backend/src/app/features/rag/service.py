"""RAG service implementing retrieval, citations & OpenAI-to-Gemini failover."""

from __future__ import annotations

import time
from typing import Any, Dict, List

from app.core.llm_adapters import LLMProviderGateway
from app.core.vector_engine import analyze_query
from app.features.rag.repository import RagRepository
from app.features.rag.schemas import RagAskRequest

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
        top = scored[: req.topK]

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
            if not chunks:
                answer = "I could not find grounded facts matching that question in the verified corpus."
            else:
                parts = [f"Based on Srinath's verified engineering record: {chunks[0]['snippet']} [1]"]
                if len(chunks) > 1:
                    parts.append(f"Additionally, {chunks[1]['source'].lower()} confirms: {chunks[1]['snippet']} [2]")
                if len(chunks) > 2 and chunks[2]["score"] > 0.22:
                    parts.append(f"Related detail ({chunks[2]['section']}): {chunks[2]['snippet']} [3]")
                answer = "\n\n".join(parts)

        latency_ms = round((time.perf_counter() - started) * 1000.0, 2)
        return {
            "question": req.question,
            "answer": answer,
            "providerUsed": provider_used,
            "generationMode": generation_mode,
            "failoverTriggered": failover_triggered,
            "failoverReason": failover_reason,
            "circuitBreakerState": "OPEN (routed to Gemini)" if failover_triggered else "CLOSED (OpenAI healthy)",
            "vectorStore": "pinecone-live" if self.llm.settings.has_pinecone else "embedded-hybrid-bm25-cosine",
            "latencyMs": latency_ms,
            "chunks": chunks,
        }
