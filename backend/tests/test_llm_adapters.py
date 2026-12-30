"""The optional OpenAI and Gemini calls, run against a fake network.

Nothing here reaches a real provider: httpx.MockTransport answers every request.
"""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Callable, List

import httpx
import pytest

from app.core.config import Settings
from app.core.llm_adapters import GEMINI_URL, OPENAI_URL, LLMProviderGateway
from app.features.rag.repository import RagRepository
from app.features.rag.schemas import RagAskRequest
from app.features.rag.service import NOT_FOUND_ANSWER, RagService

OPENAI_KEY = "sk-" + "test-openai-key-000000"  # made-up value, built from parts
GEMINI_KEY = "AIza" + "TestGeminiKey0000000000000"  # made-up value, built from parts
Handler = Callable[[httpx.Request], httpx.Response]


def settings(**overrides: str) -> Settings:
    values = {
        "openai_api_key": OPENAI_KEY,
        "openai_model": "an-openai-model",
        "gemini_api_key": GEMINI_KEY,
        "gemini_model": "a-gemini-model",
    }
    values.update(overrides)
    return Settings(**values)


def gateway(handler: Handler, **overrides: str) -> LLMProviderGateway:
    return LLMProviderGateway(settings(**overrides), transport=httpx.MockTransport(handler))


def openai_reply(text: str | None) -> httpx.Response:
    return httpx.Response(200, json={"choices": [{"message": {"content": text}}]})


def gemini_reply(*texts: str) -> httpx.Response:
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": t} for t in texts]}}]})


def test_openai_request_uses_the_current_api_shape() -> None:
    seen: List[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return openai_reply("  Uddlo is a trucking TMS [1].  ")

    answer = asyncio.run(gateway(handler).generate_with_openai("Question", "System"))
    assert answer == "Uddlo is a trucking TMS [1]."
    request = seen[0]
    assert str(request.url) == OPENAI_URL
    assert request.headers["authorization"] == f"Bearer {OPENAI_KEY}"
    body = json.loads(request.content)
    assert body["model"] == "an-openai-model"
    assert [m["role"] for m in body["messages"]] == ["system", "user"]
    # `max_tokens` is deprecated and refused by reasoning models.
    assert "max_tokens" not in body and body["max_completion_tokens"] > 0


def test_gemini_key_travels_in_a_header_and_never_in_the_url() -> None:
    seen: List[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return gemini_reply("The voice agent ", "answers in under 500 ms [1].")

    answer = asyncio.run(gateway(handler).generate_with_gemini("Question", "System"))
    assert answer == "The voice agent answers in under 500 ms [1]."
    request = seen[0]
    assert str(request.url) == GEMINI_URL.format(model="a-gemini-model")
    assert request.url.query == b""
    assert GEMINI_KEY not in str(request.url)
    assert request.headers["x-goog-api-key"] == GEMINI_KEY
    body = json.loads(request.content)
    assert body["systemInstruction"]["parts"][0]["text"] == "System"
    assert body["contents"][0]["parts"][0]["text"] == "Question"


@pytest.mark.parametrize(
    "overrides",
    [
        {"openai_api_key": "", "gemini_api_key": ""},
        {"openai_model": "", "gemini_model": ""},
        {"openai_api_key": "   ", "gemini_model": "  "},
    ],
)
def test_no_request_is_sent_unless_both_key_and_model_are_set(overrides: dict[str, str]) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise AssertionError(f"unexpected request to {request.url}")

    gate = gateway(handler, **overrides)
    assert asyncio.run(gate.generate_with_openai("q", "s")) is None
    assert asyncio.run(gate.generate_with_gemini("q", "s")) is None


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(401, json={"error": {"message": "bad key"}}),
        httpx.Response(404, json={"error": {"message": "model not found"}}),
        httpx.Response(429, json={"error": {"message": "rate limited"}}),
        httpx.Response(500, text="upstream exploded"),
        httpx.Response(200, text="<html>not json</html>"),
        httpx.Response(200, json={"unexpected": "shape"}),
        httpx.Response(200, json={"choices": [], "candidates": []}),
    ],
)
def test_any_provider_failure_becomes_none_not_an_error(response: httpx.Response) -> None:
    gate = gateway(lambda request: response)
    assert asyncio.run(gate.generate_with_openai("q", "s")) is None
    assert asyncio.run(gate.generate_with_gemini("q", "s")) is None


def test_an_empty_reply_counts_as_no_answer() -> None:
    assert asyncio.run(gateway(lambda r: openai_reply("")).generate_with_openai("q", "s")) is None
    assert asyncio.run(gateway(lambda r: openai_reply(None)).generate_with_openai("q", "s")) is None
    assert asyncio.run(gateway(lambda r: gemini_reply("  ")).generate_with_gemini("q", "s")) is None


def test_a_network_failure_becomes_none() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectTimeout("timed out", request=request)

    gate = gateway(handler)
    assert asyncio.run(gate.generate_with_openai("q", "s")) is None
    assert asyncio.run(gate.generate_with_gemini("q", "s")) is None


def test_failures_are_logged_without_the_key_the_prompt_or_the_reply(caplog: pytest.LogCaptureFixture) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"error": {"message": f"key {OPENAI_KEY} is wrong"}})

    with caplog.at_level(logging.DEBUG):
        gate = gateway(handler)
        asyncio.run(gate.generate_with_openai("a private question", "system text"))
        asyncio.run(gate.generate_with_gemini("a private question", "system text"))
    logged = caplog.text
    assert "HTTP 401" in logged
    for secret in (OPENAI_KEY, GEMINI_KEY, "a private question", "is wrong"):
        assert secret not in logged


class ScriptedGateway(LLMProviderGateway):
    """Stands in for the providers: answers with fixed text, or with None for "failed"."""

    def __init__(self, openai: str | None, gemini: str | None) -> None:
        super().__init__(Settings())
        self.openai, self.gemini = openai, gemini
        self.asked: List[str] = []

    async def generate_with_openai(self, prompt: str, system: str) -> str | None:
        self.asked.append("openai")
        return self.openai

    async def generate_with_gemini(self, prompt: str, system: str) -> str | None:
        self.asked.append("gemini")
        return self.gemini


def ask(llm: ScriptedGateway, question: str = "What is Uddlo and who uses it?", outage: bool = False) -> dict:
    request = RagAskRequest(question=question, topK=3, simulateOpenAiOutage=outage)
    return asyncio.run(RagService(RagRepository(), llm).ask(request))


def test_rag_uses_openai_first_and_says_a_live_model_answered() -> None:
    llm = ScriptedGateway("Uddlo is a TMS [1].", "from gemini")
    result = ask(llm)
    assert result["answer"] == "Uddlo is a TMS [1]."
    assert result["generationMode"] == "live-openai-api"
    assert result["providerUsed"] == "openai-primary"
    assert result["failoverTriggered"] is False
    assert llm.asked == ["openai"]


def test_rag_fails_over_to_gemini_when_openai_gives_nothing() -> None:
    llm = ScriptedGateway(None, "Uddlo is a TMS [1].")
    result = ask(llm)
    assert result["generationMode"] == "live-gemini-api"
    assert result["providerUsed"] == "gemini-failover"
    assert result["failoverTriggered"] is True
    assert llm.asked == ["openai", "gemini"]


def test_rag_outage_drill_skips_openai() -> None:
    llm = ScriptedGateway("from openai", "from gemini")
    result = ask(llm, outage=True)
    assert result["answer"] == "from gemini"
    assert result["generationMode"] == "live-gemini-api"
    assert llm.asked == ["gemini"]


def test_rag_quotes_the_passages_when_no_model_answers_and_does_not_claim_one() -> None:
    llm = ScriptedGateway(None, None)
    result = ask(llm)
    assert result["answer"].startswith("From Srinath's project notes:")
    assert not result["generationMode"].startswith("live-")
    assert llm.asked == ["openai", "gemini"]


def test_rag_never_asks_a_model_when_nothing_relevant_was_found() -> None:
    llm = ScriptedGateway("made-up answer", "made-up answer")
    result = ask(llm, question="who won the world cup")
    assert result["answer"] == NOT_FOUND_ANSWER
    assert result["chunks"] == []
    assert llm.asked == []
