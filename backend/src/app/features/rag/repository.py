"""RAG repository backed by embedded vector+BM25 index."""

from __future__ import annotations

from typing import Any, Dict

from app.core.vector_engine import HybridIndex
from app.data.rag_corpus import RAG_CHUNKS


class RagRepository:
    """Stores chunked portfolio & architecture corpus."""

    def __init__(self) -> None:
        self.chunk_map: Dict[str, Dict[str, Any]] = {c["id"]: c for c in RAG_CHUNKS}
        ids = [c["id"] for c in RAG_CHUNKS]
        texts = [f"{c['source']} {c['section']} {c['text']}" for c in RAG_CHUNKS]
        self.index = HybridIndex(ids, texts)
