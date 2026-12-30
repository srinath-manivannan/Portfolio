# Srinath Manivannan — Portfolio

The personal site of Srinath Manivannan, Full-Stack AI Engineer (Chennai, India).
It shows his work, lets a visitor run small working copies of the systems he built, and
states how every number on it was measured.

Live site: https://srinath-portfolio-jet.vercel.app/

## What is on the site

| Page | Address | What it shows |
|---|---|---|
| Overview | `/` | Who he is, a 3D character, six headline figures, the demos and the main systems |
| AI Search demo | `/labs/search` | Search in English, Tamil and Tanglish with entity extraction and a budget filter |
| RAG demo | `/labs/rag` | Questions answered from a small knowledge base, with sources and a failover switch |
| Voice demo | `/labs/voice` | Speak or type a turn, follow the tool calls, interrupt the reply |
| Warehouse demo | `/labs/warehouse` | A warehouse plan in 2D and 3D, a rack fit check and QR labels |
| Document demo | `/labs/extract` | Freight documents read into fields, and a two-step ticket classifier |
| Systems | `/systems` | Architecture diagrams of the main systems and the GitHub repositories |
| Experience | `/experience` | Jobs, skills and credentials |
| Metrics | `/metrics` | Every figure used on the site, with its baseline and test size |
| Security | `/security` | The rules the site enforces, each with the file that sets it and the test that checks it |
| Contact | `/contact` | A contact form |
| Owner area | `/admin/login` | Sign-in for the owner, who can edit the content. Kept out of search results |

A link can open the site tuned to one role: add `?role=fde` (also `ai`, `fullstack`, `mern`,
`frontend`). The home page has a button that copies such a link.

## Two kinds of numbers

The site keeps these apart on purpose.

| Kind | Where | How to read it |
|---|---|---|
| Figures from real work | `/metrics`, and wherever one is quoted | Each has a baseline and a test size. Small test sets also show a 95% range |
| Demo results | The five demo pages | Small rebuilds with sample data. Every result is labelled with what produced it |

The labels on demo results:

| Label | Meaning |
|---|---|
| `Live AI` | A real AI model answered (only when the owner has set a key and a model name) |
| `Live API · no AI model` | The FastAPI server answered with its rule and search engines |
| `Runs in browser` | The server could not be reached; the same engines ran in the visitor's browser |

Nothing on a demo page is presented as a production result.

## How it is built

| Part | Made with |
|---|---|
| Pages | React 18, TypeScript 5 (strict), Vite 8, MUI 6, Redux Toolkit 2, React Router 7 |
| 3D | three.js with React Three Fiber, a rigged character (`frontend/public/avatars/`) |
| Forms | Zod in the browser, Pydantic on the server (unknown fields are refused) |
| API | Python FastAPI, layered as routes, controller, service, repository per feature |
| Search engine | BM25 plus a small vector index, built in; no outside vector database |
| Tests | Vitest and Testing Library, Playwright with axe-core, pytest, mypy (strict), ruff |
| Hosting | Vercel (static site plus one Python function). Docker files for running it yourself |

Fonts are served from the site itself (Inter, Space Grotesk, JetBrains Mono; SIL Open Font
License). No request goes to a third-party host.

## How a page reaches the visitor

| Step | What happens | Why |
|---|---|---|
| Build | The home page is drawn to HTML (`dist/index.html`). Every other address gets an empty page (`dist/app.html`) | The home page can be shown before any script has loaded |
| First paint | The browser shows the HTML with its styles, which are inside the page. It draws nothing until the whole first screen has arrived (one line in the head; Chrome and Edge follow it) | No extra request stands between the visitor and the first screen, and the first picture already has the headline in it |
| After the paint | A small script fetches the app; the app attaches to the page that is already there | The text is on screen first; the buttons start working a moment later |
| Role links | A one-line script in the page head hides the ready-made page when the address asks for a role; the app then draws that role directly | The visitor never sees the general headline flash by |
| Fonts | Until the real fonts arrive, a font of the device stands in. It is resized to the real font's widths, with its own factor for capitals, small letters, digits and the space | Lines break at the same places, so the first screen does not move when the real fonts take over |
| 3D | A still picture is shown first. Devices with enough power start 3D by themselves; weaker ones get a "View in 3D" button | The page stays fast on every device |

The one-line script is the only inline script on the site. The page security policy allows
it by its exact SHA-256 hash; the build stops if the two do not match.

Measured on a test machine with Lighthouse's phone profile on 30 Dec 2026 (not on real
phones, simulated slow connection; the home page 16 times, every other page once):

| Page | Performance | First paint | Accessibility, best practices, SEO |
|---|---|---|---|
| Home page (ready-made HTML) | 99 | 1.5 s | 100, 100, 100 |
| The ten other public pages (empty page first, then the app draws) | 81 to 91 | 2.8 to 3.1 s | 100, 100, 100 |
| A role link such as `/?role=fde` (drawn by the app) | 91 | 2.2 s | 100, 100, 100 |

The owner login page is kept out of search engines on purpose, so its SEO score is 66.

## Run it on your machine

You need Node 22.12 or newer and Python 3.11 or 3.12. No keys are needed.

**API**

```bash
cd backend
python -m venv .venv && . .venv/bin/activate
pip install -r ../requirements.txt
PYTHONPATH=src python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Pages** (in a second terminal)

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:8080. The dev server passes `/api` on to port 8000.

**Or with Docker**

```bash
docker compose up --build
```

Open http://localhost:8080. The web container serves the pages and passes `/api/*` on to
the API container. Both run as a non-root user with a read-only file system. The owner's
edits are kept in a Docker volume.

## Settings

Every setting is optional. Copy `.env.example` to `.env` for local use, or set the values
in your host's settings page. Never commit `.env`.

| Setting | What it switches on | When empty |
|---|---|---|
| `RESEND_API_KEY` | The contact form sends an email through Resend | The form gives the visitor a ready email draft instead, and says so |
| `CONTACT_TO_EMAIL` | Where contact messages go | They go to `ADMIN_EMAIL` |
| `OPENAI_API_KEY` and `OPENAI_MODEL` | The RAG demo writes answers with OpenAI | The built-in engine answers; results are labelled "no AI model" |
| `GEMINI_API_KEY` and `GEMINI_MODEL` | The RAG demo falls back to Gemini when OpenAI fails | Same as above |
| `ADMIN_PASSWORD_HASH` (or `ADMIN_PASSWORD`) | The owner can sign in and edit the content | The owner login is off |
| `SESSION_SECRET` | Its own secret for signing the owner's session cookie | The secret is worked out from the password setting, so the login still works |
| `ADMIN_EMAIL` | The owner's sign-in address | The address in `.env.example` |
| `TRUST_PROXY_HEADERS` | The API reads the visitor's address from the proxy in front of it | It uses the address of the connection. Vercel and docker-compose set this for you |
| `RATE_LIMIT_RPM` | Requests allowed per address per minute | 120 |
| `PORTFOLIO_STORE_PATH` | Where the owner's edits are saved | A file under `backend/data_store/` |

A model is used only when both its key and its model name are set. Model names change, so
copy a current one from the provider's own list.

## Checks

| What | Command | Where |
|---|---|---|
| Types | `npm run typecheck` | `frontend/` |
| Lint | `npm run lint` | `frontend/` |
| Unit and component tests, with coverage floors | `npm run test:coverage` | `frontend/` |
| Build (includes drawing the home page) | `npm run build` | `frontend/` |
| Browser tests | `npx playwright test` (needs the API on port 8000 and `npx vite preview --port 4173`) | `frontend/` |
| Package audit | `npm audit --audit-level=high` | `frontend/` |
| API lint | `ruff check src tests ../tools/demo_data` | `backend/` |
| API types | `PYTHONPATH=src mypy src` | `backend/` |
| API tests, coverage at least 94% | `PYTHONPATH=src pytest --cov=app --cov-fail-under=94` | `backend/` |
| API package audit | `pip-audit -r ../requirements.txt --strict` | `backend/` |

GitHub Actions runs all of these on every push (`.github/workflows/ci.yml`), the API tests on
Python 3.11 and 3.12, and one more job that builds both Docker images, starts them and
checks that the site and the API answer.

The browser tests state which kind of device they run as: a typical one, where 3D starts by
itself, or a weak one, which keeps the still picture. They cover every page in light mode,
dark mode and at phone width, with the axe-core accessibility rules (WCAG 2.0, 2.1 and 2.2,
levels A and AA).

On 30 Dec 2026 the counts were 948 unit and component tests, 114 browser tests and 170 API
tests.

## Deploy on Vercel

`vercel.json` holds the whole setup: it builds `frontend/`, serves `frontend/dist`, sends
`/api/*` to one Python function (`api/index.py`, which installs `requirements.txt`) and sets
the security headers. Every address except the home page and real files is answered with
`app.html`.

After the first deploy, set the values from the Settings table that you want in
Project > Settings > Environment Variables. `SESSION_SECRET` should always be set if the
owner login is on.

The address of the site is written in `frontend/index.html`, `frontend/public/robots.txt`
and `frontend/public/sitemap.xml`. Change it in those three files if the domain changes.

## Folder map

```
Portfolio/
├── api/index.py             The Python function Vercel runs; it loads the FastAPI app
├── backend/
│   ├── src/app/core/        Settings, security middleware, rate limit, search engine, AI adapters
│   ├── src/app/data/        Resume data, demo catalogue, warehouse plan, sample documents
│   ├── src/app/features/    One folder per feature: routes, controller, service, repository, schemas
│   └── tests/               pytest
├── frontend/
│   ├── scripts/             The build step that draws the home page to HTML
│   ├── src/app/             Store and typed hooks
│   ├── src/features/        One folder per page or demo
│   ├── src/prerender/       Drawing the home page at build time, and attaching to it in the browser
│   ├── src/shared/          Theme, API client, page shell, shared parts
│   ├── src/three/           The 3D character: rig, gestures, device tiers
│   ├── tests/unit/          Tests of the build, the servers and the project rules
│   ├── tests/e2e/           Playwright browser tests
│   ├── security-headers.json  One list of security headers for every way the site is served
│   └── server.mjs           The small web server used in the Docker image
├── tools/avatar/            How the 3D character file was made
├── tools/demo_data/         Writes the demo data the browser uses when the API is away
├── tools/fonts/             Writes the stand-in font rules at the end of frontend/src/fonts.css
├── Dockerfile.backend, Dockerfile.frontend, docker-compose.yml
├── requirements.txt         The API's packages, each pinned to one version
└── vercel.json
```

## Known limits

- The rate limit and the login lockout are counted in the memory of each server instance.
  With several instances, each keeps its own count.
- Signing out cannot cancel a copied session cookie on another instance. A session ends by
  itself after its time limit.
- On Vercel the owner's edits are kept in temporary storage and are lost when the instance
  is replaced. Under Docker they are kept in a volume.
- The accessibility checks are automatic. No one has tested the site with a screen reader.
- Speed and layout were measured in a test browser, not on real phones.
- The character speaks with a voice of the visitor's device. The site picks a man's voice
  where the device names one; some phones offer only one unnamed voice.
- Role links (`?role=`) and pages other than the home page are drawn in the browser, so they
  appear later than the home page does.
- Until the real fonts arrive, text is shown in a resized font of the device. The first
  screen keeps its place when the real fonts take over (checked at 13 common screen widths).
  Further down the page a paragraph can gain or lose a line at that moment. This was checked
  with Liberation Sans and Roboto in a test browser, not on real Windows, Mac, iPhone or
  Android devices.

The Security page of the site lists the same limits next to the rules.
