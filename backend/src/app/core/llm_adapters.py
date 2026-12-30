"""Optional live calls to OpenAI and Gemini for the RAG demo.

A provider is used only when both its key and its model name are set. Every failure (no key,
network error, refused request, unexpected reply) returns None, and the caller answers from
the retrieved passages instead. Keys travel in request headers only: never in a URL, and
never into a log line.
"""

from __future__ import annotations

import logging
from typing import Any, Optional

import httpx

from app.core.config import Settings

logger = logging.getLogger("portfolio.llm")

OPENAI_URL = "https://api.openai.com/v1/chat/completions"
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
# Upper bound on the reply. On reasoning models this also covers the hidden reasoning tokens,
# so it is set well above the two or three sentences the demo needs.
MAX_OUTPUT_TOKENS = 800


def _reason(exc: Exception) -> str:
    """What went wrong, safe to log: the error type and, if there is one, the HTTP status."""
    if isinstance(exc, httpx.HTTPStatusError):
        return f"HTTP {exc.response.status_code}"
    return type(exc).__name__


class LLMProviderGateway:
    """Thin gateway for optional live OpenAI / Gemini calls."""

    def __init__(
        self,
        settings: Settings,
        timeout_seconds: float = 8.0,
        transport: Optional[httpx.AsyncBaseTransport] = None,
    ) -> None:
        self.settings = settings
        self.timeout_seconds = timeout_seconds
        # Tests pass a fake transport here; production uses the real network.
        self._transport = transport

    async def _post(self, url: str, headers: dict[str, str], body: dict[str, Any]) -> Any:
        async with httpx.AsyncClient(timeout=self.timeout_seconds, transport=self._transport) as client:
            resp = await client.post(url, headers=headers, json=body)
            resp.raise_for_status()
            return resp.json()

    async def generate_with_openai(self, prompt: str, system: str) -> Optional[str]:
        """Ask OpenAI. None when it is not configured or the call fails."""
        if not self.settings.has_openai:
            return None
        try:
            body = await self._post(
                OPENAI_URL,
                {"Authorization": f"Bearer {self.settings.openai_api_key.strip()}"},
                {
                    "model": self.settings.openai_model.strip(),
                    "messages": [
                        {"role": "system", "content": system},
                        {"role": "user", "content": prompt},
                    ],
                    # `max_tokens` is deprecated and refused by reasoning models.
                    "max_completion_tokens": MAX_OUTPUT_TOKENS,
                },
            )
            text = str(body["choices"][0]["message"]["content"] or "").strip()
            return text or None
        except Exception as exc:  # noqa: BLE001 - any failure means "answer without a model"
            logger.warning("OpenAI call failed (%s); answering without a model.", _reason(exc))
            return None

    async def generate_with_gemini(self, prompt: str, system: str) -> Optional[str]:
        """Ask Gemini. None when it is not configured or the call fails."""
        if not self.settings.has_gemini:
            return None
        try:
            body = await self._post(
                GEMINI_URL.format(model=self.settings.gemini_model.strip()),
                # The key goes in this header, as the API reference asks. As a `?key=` URL
                # parameter it would end up in request logs.
                {"x-goog-api-key": self.settings.gemini_api_key.strip()},
                {
                    "systemInstruction": {"parts": [{"text": system}]},
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"maxOutputTokens": MAX_OUTPUT_TOKENS},
                },
            )
            parts = body["candidates"][0]["content"]["parts"]
            text = "".join(str(part.get("text", "")) for part in parts).strip()
            return text or None
        except Exception as exc:  # noqa: BLE001 - any failure means "answer without a model"
            logger.warning("Gemini call failed (%s); answering without a model.", _reason(exc))
            return None
