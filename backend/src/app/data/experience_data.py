"""Experience timeline and categorized skills matrix sourced from resume."""

from __future__ import annotations

from typing import Any, Dict, List

EXPERIENCES: List[Dict[str, Any]] = [
    {
        "id": "poorvika",
        "role": "Software Developer (AI Products)",
        "company": "Poorvika Mobiles Pvt. Ltd.",
        "location": "Chennai, India",
        "period": "Jan 2026 – Present",
        "current": True,
        "summary": "Owns end-to-end architecture and production delivery of retail AI search, voice, chat, ticket triage, and 3D warehouse tooling.",
        "bullets": [
            "Engineered AI product search for English, Tamil, and Tanglish (Cloudflare Workers, Clef LLM, GLiNER, Typesense): ~420 ms median latency, budget-query accuracy 39/40 (97.5%, up from 21/40), gated by a 992-case regression suite.",
            "Developed a real-time voice-to-voice shopping agent with tool calling (FastAPI, Gemini Live API, WebSockets): barge-in under 300 ms, ~500 ms first audio, ~55% lower AI cost per call minute, ~900 automated tests.",
            "Built a two-tier AI ticket classifier achieving 95% top-1 accuracy on held-out issues (38/40, up from 25/40) while cutting LLM calls by 25–42%.",
            "Created an embeddable AI chat widget (tool calling, guided mode, guardrails) and a 2D-to-3D warehouse layout planner with QR bin labeling (React, Three.js).",
        ],
        "stack": ["Python", "FastAPI", "Gemini Live API", "Cloudflare Workers", "GLiNER", "Typesense", "WebSockets", "React", "Three.js"],
    },
    {
        "id": "vanan",
        "role": "Web App Developer (AI)",
        "company": "Vanan Services Inc.",
        "location": "New York (Remote)",
        "period": "Jun 2025 – Dec 2025",
        "current": False,
        "summary": "Delivered client-facing web dashboards and intelligent operations automations across US remote workflows.",
        "bullets": [
            "Delivered React and Node.js operational dashboards and automated daily business workflows with n8n and GPT.",
            "Awarded CEO Recognition for Excellence for delivery speed, ownership, and measurable workflow impact.",
        ],
        "stack": ["React", "Node.js", "Express", "n8n", "GPT", "REST APIs"],
    },
    {
        "id": "hepl",
        "role": "Trainee Software Developer",
        "company": "HEPL (CavinKare Group)",
        "location": "Puducherry, India",
        "period": "Feb 2024 – Mar 2025",
        "current": False,
        "summary": "Built enterprise internal platforms integrating agile project governance and AI reporting.",
        "bullets": [
            "Built Convex Agile (React, Redux), a hybrid waterfall-and-agile project management tool integrated with Jira.",
            "Delivered ReportLens, an automated reporting workspace powered by OpenAI APIs.",
        ],
        "stack": ["React", "Redux", "JavaScript", "Jira API", "OpenAI", "REST APIs"],
    },
    {
        "id": "capgemini",
        "role": "Full Stack Developer Intern",
        "company": "Capgemini CSR Programme (via EduBridge)",
        "location": "India",
        "period": "Jul 2023 – Jan 2024",
        "current": False,
        "summary": "Intensive 7-month full-stack software engineering internship covering web architecture, APIs, and databases.",
        "bullets": [
            "Completed full-stack web application modules across frontend UI, RESTful APIs, relational/document data modeling, and Git workflows.",
        ],
        "stack": ["JavaScript", "React", "Node.js", "SQL", "Git"],
    },
    {
        "id": "vijay",
        "role": "Software Programmer",
        "company": "Vijay & Co",
        "location": "Tindivanam, India",
        "period": "Dec 2022 – May 2023",
        "current": False,
        "summary": "Early-career software development supporting business operations and web tooling.",
        "bullets": [
            "Developed and maintained application features and internal software utilities alongside senior stakeholders.",
        ],
        "stack": ["JavaScript", "HTML", "CSS", "SQL"],
    },
]

SKILL_GROUPS: List[Dict[str, Any]] = [
    {
        "category": "AI & LLM Systems",
        "roleTags": ["all", "ai-engineer", "ai-fullstack", "fde"],
        "skills": [
            {"name": "Generative AI", "level": "Production"},
            {"name": "RAG", "level": "Production"},
            {"name": "AI Agents", "level": "Production"},
            {"name": "Tool Calling", "level": "Production"},
            {"name": "LLM Evaluation", "level": "Production"},
            {"name": "Prompt Engineering", "level": "Production"},
            {"name": "Gemini / Live API", "level": "Production"},
            {"name": "OpenAI", "level": "Production"},
            {"name": "Pinecone", "level": "Production"},
            {"name": "GLiNER / Typesense", "level": "Production"},
        ],
    },
    {
        "category": "Full-Stack & Languages",
        "roleTags": ["all", "ai-fullstack", "mern", "frontend", "fde"],
        "skills": [
            {"name": "TypeScript", "level": "Production"},
            {"name": "JavaScript", "level": "Production"},
            {"name": "Python", "level": "Production"},
            {"name": "React", "level": "Production"},
            {"name": "Redux Toolkit", "level": "Production"},
            {"name": "Next.js", "level": "Production"},
            {"name": "Node.js", "level": "Production"},
            {"name": "Express", "level": "Production"},
            {"name": "FastAPI", "level": "Production"},
            {"name": "MongoDB", "level": "Production"},
            {"name": "SQL", "level": "Working"},
            {"name": "Three.js", "level": "Production"},
            {"name": "HTML / CSS", "level": "Production"},
        ],
    },
    {
        "category": "Cloud, Edge & Protocols",
        "roleTags": ["all", "ai-engineer", "ai-fullstack", "mern", "fde"],
        "skills": [
            {"name": "AWS (EC2, S3, App Runner, VPC)", "level": "Production"},
            {"name": "Cloudflare Workers", "level": "Production"},
            {"name": "Cloudflare Workers AI", "level": "Production"},
            {"name": "Cloudflare Pages & R2", "level": "Production"},
            {"name": "REST APIs", "level": "Production"},
            {"name": "WebSockets", "level": "Production"},
        ],
    },
    {
        "category": "Quality, Security & Ops",
        "roleTags": ["all", "ai-engineer", "mern", "fde", "frontend"],
        "skills": [
            {"name": "Automated Testing", "level": "Production"},
            {"name": "CI/CD (GitHub Actions, GitLab CI)", "level": "Production"},
            {"name": "Docker", "level": "Production"},
            {"name": "Git", "level": "Production"},
            {"name": "Prometheus", "level": "Working"},
            {"name": "Sentry", "level": "Production"},
            {"name": "k6 Load Testing", "level": "Working"},
            {"name": "5-Role RBAC / JWT / 2FA", "level": "Production"},
        ],
    },
]
