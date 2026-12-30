"""The packages the deployed server runs on are listed in the root requirements.txt.

Vercel installs exactly that file. An open version range there means the next deploy can pick
up a different package than the one the tests ran against, so every line must name one
exact version.
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PINNED = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*==[0-9][A-Za-z0-9.!+_-]*$")


def _requirement_lines() -> list[str]:
    lines = (ROOT / "requirements.txt").read_text(encoding="utf-8").splitlines()
    return [line.strip() for line in lines if line.strip() and not line.strip().startswith("#")]


def test_every_runtime_package_is_pinned_to_one_version() -> None:
    lines = _requirement_lines()
    assert len(lines) >= 10
    not_pinned = [line for line in lines if not PINNED.match(line)]
    assert not_pinned == []


def test_the_packages_the_app_imports_are_listed() -> None:
    names = {line.split("==")[0].lower().replace("_", "-") for line in _requirement_lines()}
    for needed in ("fastapi", "pydantic", "uvicorn", "httpx", "starlette"):
        assert needed in names
