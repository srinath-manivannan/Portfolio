# Srinath Manivannan — Full-Stack AI Engineer Portfolio (v2)

Tier-1 MNC editorial portfolio and interactive AI engineering workbench rebuilt from the ground up with **React + Vite + Strict TypeScript + MUI v6 + Redux Toolkit** and a self-contained **Python FastAPI** backend (zero Supabase dependency).

Every headline claim on Srinath's resume is backed by a live, testable interactive lab running locally or in production.

## Architecture

```
Portfolio/
├── backend/src/app/
│   ├── core/          # Config, Request-ID logging, OWASP middleware, Hybrid Vector+BM25 engine, LLM adapters
│   ├── data/          # Verified resume corpus, catalog, warehouse layout, freight docs, 217-rule posture
│   └── features/      # Strict modular monolith: routes -> controller -> service -> repository + schemas
│       ├── portfolio/ # Profile, role-lenses, experience, systems, skills, security posture
│       ├── search/    # English / Tamil / Tanglish hybrid vector + BM25 + GLiNER-style entity extraction
│       ├── rag/       # Grounded RAG Q&A with inline citations + OpenAI -> Gemini circuit-breaker failover
│       ├── extract/   # Uddlo freight document auto-fill + Poorvika 2-tier ticket classifier
│       ├── voice/     # Dictate & Voice-to-Voice turn engine + WebSocket adapter + tool-calling trace
│       ├── warehouse/ # 3D spatial layout, volumetric SKU fit-check, printable QR bin label payloads
│       └── contact/   # Zod + Pydantic validated recruiter inquiry intake
├── frontend/src/
│   ├── app/           # Redux Toolkit store, typed hooks, router
│   ├── shared/        # MUI theme, single-queue Axios client, Error Boundaries, AppShell, Command Palette
│   └── features/      # portfolio, labs, search, rag, voice, warehouse, extract, systems, experience, security, contact
├── tests/e2e/         # Playwright E2E + OWASP API Security suites
├── Dockerfile.backend # Distroless Python 3.12 (zero Alpine)
└── Dockerfile.frontend# Distroless Node.js 22 (zero Alpine)
```

## Live AI Labs

1. **Multilingual AI Search (`⌘K` & `/labs/search`)** — English, Tamil (`தமிழ்`), and Tanglish hybrid vector + BM25 search with budget/entity extraction and pipeline timing breakdown.
2. **RAG Knowledge Engine (`/labs/rag`)** — Career & architecture Q&A with Retrieval X-Ray chunk similarity scores, citations, and an interactive OpenAI-to-Gemini failover circuit-breaker toggle.
3. **Voice-to-Voice & Dictate Studio (`/labs/voice`)** — Web Speech STT (`en-IN` / `ta-IN`), SpeechSynthesis TTS, 60fps reactive canvas waveform, barge-in interruption, and live tool-calling trace.
4. **3D Warehouse Layout Planner (`/labs/warehouse`)** — Split 2D blueprint + interactive Three.js 3D viewport, volumetric SKU fit-check, capacity heatmap, and printable QR bin labels.
5. **AI Document Auto-Fill & Ticket Classifier (`/labs/extract`)** — US freight Rate Confirmation / BOL extraction into a 15-status TMS load + 2-tier support ticket classifier demonstrating LLM call savings.
6. **Security & 217-Rule Posture (`/security`)** — Live `/healthz`, OWASP header checks, single-request Axios queue telemetry, and Distroless container verification.

## Quick Start (Zero External Keys Required)

### 1. Backend (FastAPI)
```bash
cd backend
PYTHONPATH=src python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm ci
npm run dev
```
Open `http://localhost:8080`.

### Optional Live AI / Vector Providers
Set environment variables (see `.env.example`, never commit `.env`):
- `GEMINI_API_KEY` — live Gemini synthesis & voice turn reasoning
- `OPENAI_API_KEY` — primary LLM provider (with automatic failover to Gemini)
- `PINECONE_API_KEY` + `PINECONE_INDEX_HOST` — external Pinecone vector retrieval (defaults to built-in hybrid BM25 + hashed trigram cosine vector engine when unset)

### Docker (Distroless, Zero Alpine)
```bash
docker compose up --build
```

## Quality & Security Standards (217 Rules)
- Strict TypeScript (`strict: true`, zero `any`) and `<= 500` lines per handwritten source file
- Zero `localStorage` / `sessionStorage` app persistence
- Layered backend (`routes -> controller -> service -> repository`), Pydantic `extra="forbid"`, `/api/v1` versioning
- Single-active-request Axios queue with deduplication, cancellation, and guaranteed slot release
- OWASP headers, restricted CORS, per-IP rate limiting, request-ID scrubbed logs, payload caps
- Multi-stage Google Distroless images (zero Alpine)
- Unit tests (`pytest`, `vitest`), E2E & OWASP API tests (`playwright`)
