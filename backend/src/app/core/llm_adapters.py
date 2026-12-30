"""Optional dependency-injected LLM & Pinecone adapters (Rules 12, 69, 87).

Uses httpx with strict timeouts and graceful deterministic fallback whenever
API keys are unset or an upstream provider fails.
"""

from __future__ import annotations

import logging
from typing import Optional

import httpx

from app.core.config import Settings

logger = logging.getLogger("portfolio.llm")


class LLMProviderGateway:
    """Thin gateway supporting optional live OpenAI / Gemini calls with failover."""

    def __init__(self, settings: Settings, timeout_seconds: float = 8.0) -> None:
        self.settings = settings
        self.timeout_seconds = timeout_seconds

    async def generate_with_openai(self, prompt: str, system: str) -> Optional[str]:
        """Attempt live OpenAI completion if configured."""
        if not self.settings.has_openai:
            return None
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {self.settings.openai_api_key}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": self.settings.openai_model,
                        "messages": [
                            {"role": "system", "content": system},
                            {"role": "user", "content": prompt},
                        ],
                        "temperature": 0.2,
                        "max_tokens": 350,
                    },
                )
                resp.raise_for_status()
                body = resp.json()
                return str(body["choices"][0]["message"]["content"]).strip()
        except Exception as exc:  # noqa: BLE001 - intentional graceful fallback
            logger.warning("OpenAI live call failed (%s); falling back.", type(exc).__name__)
            return None

    async def generate_with_gemini(self, prompt: str, system: str) -> Optional[str]:
        """Attempt live Gemini generation if configured."""
        if not self.settings.has_gemini:
            return None
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.settings.gemini_model}:generateContent"
        )
        try:
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                resp = await client.post(
                    url,
                    params={"key": self.settings.gemini_api_key},
                    json={
                        "systemInstruction": {"parts": [{"text": system}]},
                        "contents": [{"parts": [{"text": prompt}]}],
                        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 350},
                    },
                )
                resp.raise_for_status()
                body = resp.json()
                return str(body["candidates"][0]["content"]["parts"][0]["text"]).strip()
        except Exception as exc:  # noqa: BLE001 - intentional graceful fallback
            logger.warning("Gemini live call failed (%s); falling back.", type(exc).__name__)
            return None
