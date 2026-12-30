# Srinath Manivannan — Full-Stack AI Engineer Portfolio (v3)

Tier-1 MNC editorial portfolio and interactive AI engineering workbench rebuilt from the ground up with **React + Vite + Strict TypeScript + MUI v6 + Redux Toolkit** and a self-contained **Python FastAPI** backend (zero Supabase dependency).

The site has two kinds of proof, kept apart on purpose:

- **Figures from real work**, listed once on `/metrics` with their baseline and test size (and a 95% confidence range where the test set is small).
- **Interactive demos**: small rebuilds with sample data. Every result is labelled with what produced it: `Live AI` (a real model answered), `Live API · no AI model` (the FastAPI rule and search engine) or `Runs in your browser` (the same engine, client side).

## What v3 added

| Area | Change |
|---|---|
| Hero character | Rigged 3D avatar (`frontend/public/avatars/srinath-avatar.glb`, 1.4 MB) with its idle animation, code-driven gestures (wave, present, type), head that follows the pointer, real shadow. A still picture paints first; 3D starts when the page is idle and pauses off screen. Engine in `frontend/src/three/`, asset pipeline in `tools/avatar/`. |
| Device tiers | `full` / `lite` / `static` chosen from cores, memory, pointer type, reduced-motion and save-data. `static` shows the picture and a "View in 3D" button. |
| Honest demos | Run-mode label on every lab result, legend on the labs page, simulated routes named as simulated. |
| Metrics page | `/metrics`: every number, baseline, test size, Wilson 95% range for small test sets. |
| Recruiter path | `?role=fde` (also `ai`, `fullstack`, `mern`, `frontend`) opens the site in that role view; copy-link chip; resume download; per-page titles; Open Graph, JSON-LD, `robots.txt`, `sitemap.xml`. |
| Motion | Scroll reveal, counting figures, data moving along the system diagrams. All switched off under `prefers-reduced-motion`. |
| Speed | Fonts self-hosted (no third-party requests); the 3D library no longer loads on every page; no voice plays unless the visitor presses the button. |

The canonical address in `frontend/index.html`, `robots.txt` and `sitemap.xml` is `https://srinath-portfolio-jet.vercel.app/`. Change it in those three files if the domain changes.

## Architecture

```
Portfolio/
├── backend/src/app/
│   ├── core/          # Config, Request-ID logging, OWASP middleware, Hybrid Vector+BM25 engine, LLM adapters
│   ├── data/          # Resume data, demo catalog, warehouse layout, sample freight documents
│   └── features/      # Strict modular monolith: routes -> controller -> service -> repository + schemas
│       ├── portfolio/ # Profile, role-lenses, experience, systems, skills, security posture
│       ├── search/    # English / Tamil / Tanglish hybrid vector + BM25 + GLiNER-style entity extraction
│       ├── rag/       # Grounded RAG Q&A with inline citations + OpenAI -> Gemini circuit-breaker failover
│       ├── extract/   # Uddlo freight document auto-fill + Poorvika 2-tier ticket classifier
│       ├── voice/     # Dictate & Voice-to-Voice turn engine + tool-calling trace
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

## Interactive demos

1. **Multilingual AI Search (`⌘K` & `/labs/search`)** — English, Tamil (`தமிழ்`), and Tanglish hybrid vector + BM25 search with budget/entity extraction and pipeline timing breakdown.
2. **RAG Knowledge Engine (`/labs/rag`)** — Career & architecture Q&A with Retrieval X-Ray chunk similarity scores, citations, and an interactive OpenAI-to-Gemini failover circuit-breaker toggle.
3. **Voice-to-Voice & Dictate Studio (`/labs/voice`)** — Web Speech STT (`en-IN` / `ta-IN`), SpeechSynthesis TTS, 60fps reactive canvas waveform, barge-in interruption, and a tool-calling trace.
4. **3D Warehouse Layout Planner (`/labs/warehouse`)** — Split 2D blueprint + interactive Three.js 3D viewport, volumetric SKU fit-check, capacity heatmap, and printable QR bin labels.
5. **AI Document Auto-Fill & Ticket Classifier (`/labs/extract`)** — US freight Rate Confirmation / BOL extraction into a 15-status TMS load + 2-tier support ticket classifier demonstrating LLM call savings.
6. **Security checks (`/security`)** — A header check that runs in the visitor's browser, three bad requests the visitor can send to watch the API refuse them, and a list of rules where each one names the file that sets it and the test that guards it.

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
- `OPENAI_API_KEY` — the RAG demo writes its answer with OpenAI
- `GEMINI_API_KEY` — the RAG demo falls back to Gemini when OpenAI fails

Without a key every demo still works: the answers then come from the rule engines, and each result says so on screen. Search and retrieval always use the built-in BM25 + hashed-vector index.

### Docker (Distroless, Zero Alpine)
```bash
docker compose up --build
```

## Quality & Security Standards

Each line below is checked by a test or a CI step. The `/security` page lists them with links.

- Strict TypeScript (`strict: true`, zero `any`) and `<= 500` lines per handwritten source file
- Zero `localStorage` / `sessionStorage` app persistence
- Layered backend (`routes -> controller -> service -> repository`), Pydantic `extra="forbid"`, `/api/v1` versioning
- Single-active-request Axios queue with deduplication, cancellation, and guaranteed slot release
- OWASP headers, restricted CORS, per-IP rate limiting, request-ID scrubbed logs, payload caps
- Multi-stage Google Distroless images (zero Alpine)
- Unit tests (`pytest`, `vitest`), E2E & OWASP API tests (`playwright`)
