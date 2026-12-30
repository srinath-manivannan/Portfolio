"""Search route handler."""

from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from app.core.responses import success_response
from app.features.search.repository import SearchRepository
from app.features.search.schemas import SearchQueryRequest
from app.features.search.service import SearchService

router = APIRouter(prefix="/search", tags=["search"])
_service = SearchService(SearchRepository())


@router.post("/query")
async def query_search(request: Request, body: SearchQueryRequest) -> JSONResponse:
    return success_response(request, _service.search(body), engine="hybrid-bm25-vector")
