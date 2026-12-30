"""Profile, role-lens definitions, metrics, education, awards, and security posture."""

from __future__ import annotations

from typing import Any, Dict, List

PROFILE_DATA: Dict[str, Any] = {
    "name": "Srinath Manivannan",
    "monogram": "SM.",
    "headline": "Full-Stack AI Engineer",
    "tagline": "LLM Search · Real-Time Voice Agents · RAG Systems · MERN & Python",
    "location": "Chennai, India",
    "availability": "Open to AI Engineer, AI Full-Stack, FDE & Staff-track SWE roles",
    "email": "srinathmpro2001@gmail.com",
    "phone": "+91 81444 29317",
    "githubUrl": "https://github.com/srinath-manivannan",
    "linkedinUrl": "https://linkedin.com/in/srinath-manivannan-57a751197",
    "uddloUrl": "https://uddlo.com",
    "summary": (
        "AI Engineer with 3.5+ years of software engineering experience building production "
        "multilingual LLM search, real-time voice-to-voice agents, RAG pipelines, and "
        "end-to-end MERN & Python platforms including Uddlo, a US trucking TMS."
    ),
    "metrics": [
        {"id": "search-latency", "label": "Search Median", "value": "~420 ms", "detail": "English, Tamil & Tanglish"},
        {"id": "budget-acc", "label": "Budget Accuracy", "value": "97.5%", "detail": "39/40 (up from 21/40)"},
        {"id": "barge-in", "label": "Voice Barge-In", "value": "<300 ms", "detail": "~500 ms first audio"},
        {"id": "voice-cost", "label": "AI Cost Cut", "value": "-55%", "detail": "Per call minute"},
        {"id": "auto-tests", "label": "Regression Suite", "value": "1,892+", "detail": "992 search + ~900 voice"},
        {"id": "tms-lifecycle", "label": "TMS Workflow", "value": "15+ states", "detail": "Web + offline Android"},
    ],
    "education": {
        "degree": "B.E. Electronics and Communication Engineering",
        "institution": "Mailam Engineering College",
        "period": "2019 – 2023",
        "cgpa": "8.7 / 10",
        "honors": "First Class with Distinction",
    },
    "awards": [
        {
            "title": "CEO Recognition for Excellence",
            "org": "Vanan Services Inc., New York",
            "year": "2025",
            "detail": "Awarded for shipping React/Node.js operational dashboards and n8n/GPT automations.",
        },
        {
            "title": "Outstanding Student Award",
            "org": "Mailam Engineering College",
            "year": "2023",
            "detail": "Graduated First Class with Distinction (CGPA 8.7/10).",
        },
        {
            "title": "Featured on SUN TV & Newspapers",
            "org": "Innovation Project Showcase",
            "year": "2023",
            "detail": "Engineering innovation project recognized in regional broadcast television and press.",
        },
    ],
    "certifications": [
        {"title": "Postman API Student Expert", "issuer": "Postman"},
        {"title": "Advanced Prompt Engineering", "issuer": "upGrad"},
        {"title": "Mentor — 10+ MERN & AI Batches", "issuer": "Community & Training"},
    ],
}

ROLE_LENSES: List[Dict[str, Any]] = [
    {
        "id": "all",
        "label": "Principal / All",
        "eyebrow": "AI SYSTEMS · FULL-STACK ARCHITECTURE · PRODUCTION DELIVERY",
        "heroTitle": "I architect production AI systems that survive real traffic.",
        "heroSub": (
            "From sub-500ms multilingual LLM search and Gemini Live voice agents to a "
            "full US trucking SaaS TMS — engineered with measurable evals, CI gates, and security rigor."
        ),
        "prioritySkills": ["Generative AI", "RAG", "AI Agents", "FastAPI", "React", "TypeScript", "Cloudflare Workers", "AWS"],
        "featuredProjectIds": ["uddlo-tms", "poorvika-search", "voice-agent", "churnguard", "warehouse-3d", "ticket-classifier"],
    },
    {
        "id": "ai-engineer",
        "label": "AI & LLM Engineer",
        "eyebrow": "LLM EVALUATION · HYBRID SEARCH · VOICE & RAG AGENTS",
        "heroTitle": "Eval-gated LLM apps with measurable latency and cost discipline.",
        "heroSub": (
            "97.5% budget-query accuracy across 992 regression cases, <300ms barge-in voice agents "
            "at 55% lower cost per minute, and 95% ticket classification with 25–42% fewer LLM calls."
        ),
        "prioritySkills": ["RAG", "Tool Calling", "LLM Evaluation", "Prompt Engineering", "Gemini", "OpenAI", "Pinecone", "FastAPI"],
        "featuredProjectIds": ["poorvika-search", "voice-agent", "ticket-classifier", "churnguard", "chat-widget", "uddlo-tms"],
    },
    {
        "id": "ai-fullstack",
        "label": "AI Full-Stack",
        "eyebrow": "END-TO-END AI PRODUCTS · PYTHON + TYPESCRIPT + REACT",
        "heroTitle": "Full-stack product craft paired with real-time AI pipelines.",
        "heroSub": (
            "Shipping complete vertical slices: React/Next.js/Three.js frontends, FastAPI/Express APIs, "
            "WebSocket streaming, vector retrieval, automated tests, and hardened Docker deployments."
        ),
        "prioritySkills": ["React", "TypeScript", "Next.js", "FastAPI", "Node.js", "WebSockets", "Gemini", "Docker"],
        "featuredProjectIds": ["uddlo-tms", "poorvika-search", "voice-agent", "warehouse-3d", "churnguard", "chat-widget"],
    },
    {
        "id": "fde",
        "label": "Forward Deployed (FDE)",
        "eyebrow": "0→1 CLIENT DELIVERY · ENTERPRISE OPS · MEASURABLE ROI",
        "heroTitle": "Turning ambiguous enterprise workflows into live production systems.",
        "heroSub": (
            "Partnered directly with Haulxp Inc. (US trucking TMS), Poorvika retail ops (4 AI products), "
            "and Vanan Services NY (CEO Recognition) — from discovery to SLA-backed deployment."
        ),
        "prioritySkills": ["AI Agents", "REST APIs", "WebSockets", "AWS", "Cloudflare Workers", "CI/CD", "Automated Testing", "Prompt Engineering"],
        "featuredProjectIds": ["uddlo-tms", "poorvika-search", "ticket-classifier", "voice-agent", "warehouse-3d", "convex-agile"],
    },
    {
        "id": "mern",
        "label": "MERN / Backend",
        "eyebrow": "TYPESCRIPT · NODE.JS · EXPRESS · MONGODB · FASTAPI · CLOUD",
        "heroTitle": "Clean layered backends, strict contracts, and resilient SaaS architecture.",
        "heroSub": (
            "Built Uddlo end-to-end with 15+ status workflows, Stripe billing, 5-role RBAC, JWT + 2FA, "
            "live GPS WebSockets, automated CI/CD, Prometheus, Sentry, and k6 load testing."
        ),
        "prioritySkills": ["MongoDB", "Express", "Node.js", "TypeScript", "FastAPI", "SQL", "AWS", "REST APIs"],
        "featuredProjectIds": ["uddlo-tms", "poorvika-search", "ticket-classifier", "convex-agile", "churnguard", "voice-agent"],
    },
    {
        "id": "frontend",
        "label": "Frontend",
        "eyebrow": "REACT · NEXT.JS · THREE.JS · STRICT TYPESCRIPT · ACCESSIBILITY",
        "heroTitle": "High-craft interfaces engineered for clarity, speed, and 3D interaction.",
        "heroSub": (
            "Built an interactive 2D-to-3D warehouse planner in Three.js, embeddable AI chat widgets, "
            "Redux/Jira workflow tools, and strict TypeScript architectures with zero junk renders."
        ),
        "prioritySkills": ["React", "Redux", "Next.js", "TypeScript", "JavaScript", "HTML", "CSS", "Three.js"],
        "featuredProjectIds": ["warehouse-3d", "chat-widget", "uddlo-tms", "convex-agile", "churnguard", "voice-agent"],
    },
]

SECURITY_PILLARS: List[Dict[str, Any]] = [
    {
        "id": "architecture",
        "ruleRange": "Rules 1–29",
        "title": "Layered Modular Monolith",
        "status": "enforced",
        "detail": "Strict routes -> controller -> service -> repository separation, Pydantic extra='forbid', /api/v1 versioning, zero any types.",
    },
    {
        "id": "frontend-discipline",
        "ruleRange": "Rules 39–69",
        "title": "Redux + Single-Queue HTTP Client",
        "status": "enforced",
        "detail": "MUI v6 layout, CSS Modules, RTK feature slices, typed hooks, single active Axios request queue with abort/dedup.",
    },
    {
        "id": "privacy-storage",
        "ruleRange": "Rules 57–58, 84, 87",
        "title": "Zero Browser Storage & Secret Hygiene",
        "status": "enforced",
        "detail": "Zero localStorage/sessionStorage for app data, zero bundled .env secrets, runtime env validation via single config module.",
    },
    {
        "id": "edge-owasp",
        "ruleRange": "Rules 29, 89, 165–170",
        "title": "OWASP Headers, CORS & Rate Limiting",
        "status": "enforced",
        "detail": "CSP, HSTS, X-Frame-Options: DENY, nosniff, Referrer-Policy, strict CORS allowlist, 256 KB body cap, sliding-window rate limiter.",
    },
    {
        "id": "supply-chain",
        "ruleRange": "Rules 98–99, 156–164",
        "title": "Distroless Containers & CI Gates",
        "status": "enforced",
        "detail": "Google Distroless Python 3.12 & Node 22 images (zero Alpine), .aiignore, GitHub Actions CI with pytest, tsc, lint, vitest & Playwright.",
    },
    {
        "id": "observability",
        "ruleRange": "Rules 90–93, 168",
        "title": "Request-ID Scrubbed Logs & Health Probes",
        "status": "enforced",
        "detail": "Every response carries X-Request-ID and latency telemetry; logs redact bearer tokens and API keys; /healthz & /readyz active.",
    },
]
