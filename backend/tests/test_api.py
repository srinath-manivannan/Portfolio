"""Functional API tests for all Portfolio v2 backend endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_ready() -> None:
    res = client.get("/healthz")
    assert res.status_code == 200
    assert res.json()["ok"] is True
    assert res.json()["data"]["status"] == "ok"

    ready = client.get("/readyz")
    assert ready.status_code == 200
    assert ready.json()["data"]["status"] == "ready"


def test_portfolio_endpoints_and_github_repos() -> None:
    profile = client.get("/api/v1/portfolio/profile")
    assert profile.status_code == 200
    data = profile.json()["data"]
    assert data["name"] == "Srinath Manivannan"
    assert len(data["roleLenses"]) == 6

    exp = client.get("/api/v1/portfolio/experience")
    assert exp.status_code == 200
    assert len(exp.json()["data"]) == 5

    projects = client.get("/api/v1/portfolio/projects")
    assert projects.status_code == 200
    ids = {p["id"] for p in projects.json()["data"]}
    assert {"uddlo-tms", "poorvika-search", "voice-agent", "warehouse-3d", "churnguard"}.issubset(ids)

    repos = client.get("/api/v1/portfolio/repos")
    assert repos.status_code == 200
    repo_names = {r["name"] for r in repos.json()["data"]}
    assert len(repo_names) == 12
    assert "3D-warehouse" in repo_names
    assert "Voice-search" in repo_names
    assert "churnguard" in repo_names

    skills = client.get("/api/v1/portfolio/skills?role=ai-engineer")
    assert skills.status_code == 200
    assert len(skills.json()["data"]) >= 2

    posture = client.get("/api/v1/portfolio/security-posture")
    assert posture.status_code == 200
    assert posture.json()["data"]["status"] == "compliant"


def test_multilingual_search_budget_accuracy() -> None:
    # Tanglish budget query
    res = client.post(
        "/api/v1/search/query",
        json={"query": "20k kulla best 5g phone", "scope": "catalog", "limit": 8},
    )
    assert res.status_code == 200
    payload = res.json()["data"]
    assert payload["analysis"]["language"] == "tanglish"
    assert payload["analysis"]["maxBudgetInr"] == 20000
    assert len(payload["results"]) > 0
    assert all(item["priceInr"] <= 20000 for item in payload["results"])

    # Tamil script query
    ta = client.post(
        "/api/v1/search/query",
        json={"query": "₹35,000 கீழ் லேப்டாப்", "scope": "catalog", "limit": 5},
    )
    assert ta.status_code == 200
    ta_data = ta.json()["data"]
    assert ta_data["analysis"]["language"] == "ta"
    assert ta_data["analysis"]["maxBudgetInr"] == 35000
    assert len(ta_data["results"]) >= 1
    assert all(item["priceInr"] <= 35000 for item in ta_data["results"])

    # Portfolio semantic query
    port = client.post(
        "/api/v1/search/query",
        json={"query": "uddlo stripe rbac", "scope": "portfolio", "limit": 5},
    )
    assert port.status_code == 200
    assert port.json()["data"]["results"][0]["id"] == "uddlo-tms"


def test_rag_answer_and_openai_to_gemini_failover() -> None:
    normal = client.post(
        "/api/v1/rag/ask",
        json={"question": "How fast is Srinath's voice agent and how much cost did it save?", "topK": 3},
    )
    assert normal.status_code == 200
    n_data = normal.json()["data"]
    assert n_data["failoverTriggered"] is False
    assert "300" in n_data["answer"]
    assert len(n_data["chunks"]) == 3

    failover = client.post(
        "/api/v1/rag/ask",
        json={
            "question": "How does ChurnGuard handle OpenAI outages?",
            "topK": 3,
            "simulateOpenAiOutage": True,
        },
    )
    assert failover.status_code == 200
    f_data = failover.json()["data"]
    assert f_data["failoverTriggered"] is True
    assert f_data["providerUsed"] == "gemini-failover"


def test_extract_document_and_ticket_classifier() -> None:
    samples = client.get("/api/v1/extract/samples")
    assert samples.status_code == 200
    doc_text = samples.json()["data"]["documents"][0]["content"]

    extracted = client.post("/api/v1/extract/document", json={"text": doc_text})
    assert extracted.status_code == 200
    ed = extracted.json()["data"]
    assert ed["docType"] == "rate_confirmation"
    assert ed["structured"]["loadNumber"] == "HX-2026-88412"
    assert ed["avgConfidence"] > 0.9

    fast_ticket = client.post(
        "/api/v1/extract/classify-ticket",
        json={"text": "Payment deducted via UPI but order confirmation failed"},
    )
    assert fast_ticket.status_code == 200
    assert fast_ticket.json()["data"]["llmCallSaved"] is True
    assert fast_ticket.json()["data"]["category"] == "Billing & Payment"

    ambig_ticket = client.post(
        "/api/v1/extract/classify-ticket",
        json={"text": "App crashed after switching stores and I think a promo code applied twice"},
    )
    assert ambig_ticket.status_code == 200
    assert ambig_ticket.json()["data"]["llmCalled"] is True


def test_voice_turn() -> None:
    res = client.post(
        "/api/v1/voice/turn",
        json={"transcript": "20k kulla 5g phone kaattu", "language": "auto"},
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["detectedLanguage"] == "tanglish"
    assert data["toolCalls"][0]["tool"] == "search_retail_catalog"
    assert data["telemetry"]["costSavingsPercent"] == 55

    about = client.post(
        "/api/v1/voice/turn",
        json={"transcript": "Tell me about Uddlo TMS", "language": "auto"},
    )
    assert about.status_code == 200
    assert "Uddlo" in about.json()["data"]["reply"]


def test_warehouse_layout_and_fit_check() -> None:
    layout = client.get("/api/v1/warehouse/layout")
    assert layout.status_code == 200
    assert len(layout.json()["data"]["racks"]) == 7

    fit = client.post(
        "/api/v1/warehouse/fit-check",
        json={
            "skuName": "iPhone 16 Pro Cartons",
            "lengthCm": 40,
            "widthCm": 30,
            "heightCm": 25,
            "weightKg": 5,
            "quantity": 10,
        },
    )
    assert fit.status_code == 200
    fd = fit.json()["data"]
    assert fd["fitsAnywhere"] is True
    assert fd["recommendedRackId"] is not None
    assert "WH-CHN|" in fd["qrPayload"]


def test_snapshot_returns_every_first_screen_section_in_one_reply() -> None:
    res = client.get("/api/v1/portfolio/snapshot")
    assert res.status_code == 200
    data = res.json()["data"]
    assert set(data) == {"profile", "experiences", "projects", "repos", "skills", "posture"}
    # The snapshot is the six single replies put together, nothing more and nothing less.
    assert data["profile"] == client.get("/api/v1/portfolio/profile").json()["data"]
    assert data["experiences"] == client.get("/api/v1/portfolio/experience").json()["data"]
    assert data["projects"] == client.get("/api/v1/portfolio/projects").json()["data"]
    assert data["repos"] == client.get("/api/v1/portfolio/repos").json()["data"]
    assert data["skills"] == client.get("/api/v1/portfolio/skills").json()["data"]
    assert data["posture"] == client.get("/api/v1/portfolio/security-posture").json()["data"]
    assert "s-maxage=60" in res.headers["cache-control"]
