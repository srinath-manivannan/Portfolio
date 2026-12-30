"""The browser carries a copy of the demo data and a port of the demo engines.

`tools/demo_data/export_demo_data.py` writes that data, and the answers these Python engines
give, into frontend/src/shared/demo/. This test fails when the committed files are older
than the Python code, so a change here cannot ship without the browser side being
regenerated and re-checked against it.
"""

from __future__ import annotations

import importlib.util
from pathlib import Path
from types import ModuleType

ROOT = Path(__file__).resolve().parents[2]


def _load_exporter() -> ModuleType:
    spec = importlib.util.spec_from_file_location(
        "export_demo_data", ROOT / "tools" / "demo_data" / "export_demo_data.py"
    )
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_generated_browser_data_is_up_to_date() -> None:
    exporter = _load_exporter()
    stale = [
        name
        for name, text in exporter.build_files().items()
        if not (exporter.OUT_DIR / name).exists()
        or (exporter.OUT_DIR / name).read_text(encoding="utf-8") != text
    ]
    assert stale == [], (
        f"Out of date: {stale}. Run `python tools/demo_data/export_demo_data.py` from the "
        "repository root, then run the frontend tests."
    )


def test_export_is_deterministic() -> None:
    exporter = _load_exporter()
    assert exporter.build_files() == exporter.build_files()
