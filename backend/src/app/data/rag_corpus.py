"""Chunked RAG knowledge corpus over Srinath's resume, systems and this site's engineering checks."""

from __future__ import annotations

from typing import Any, Dict, List

RAG_CHUNKS: List[Dict[str, Any]] = [
    {
        "id": "rag-01",
        "source": "Poorvika AI Search Architecture",
        "section": "Multilingual Retrieval & Eval",
        "text": (
            "At Poorvika Mobiles (Jan 2026–Present), Srinath engineered an AI product search engine "
            "supporting English, Tamil, and Tanglish queries using Cloudflare Workers, Clef LLM, "
            "GLiNER entity extraction, and Typesense. Median latency is ~420 ms, budget-query "
            "accuracy jumped from 21/40 (52.5%) to 39/40 (97.5%), and a 992-case automated "
            "regression suite gates every production release."
        ),
    },
    {
        "id": "rag-02",
        "source": "Poorvika Voice Agent Design",
        "section": "Real-Time Duplex Streaming",
        "text": (
            "Srinath developed a real-time voice-to-voice shopping agent with tool calling using "
            "Python FastAPI, Gemini Live API, and WebSockets. It achieves barge-in interruption "
            "under 300 ms, ~500 ms time-to-first-audio (TTFA), ~55% lower AI cost per call minute, "
            "and is verified by ~900 automated tests."
        ),
    },
    {
        "id": "rag-03",
        "source": "Poorvika Ticket Classifier",
        "section": "Two-Tier Cost Optimization",
        "text": (
            "The AI ticket classifier raised accuracy from 62.5% (25/40) to 95% (38/40 test issues) "
            "while reducing LLM calls by 25–42% through a deterministic "
            "high-confidence Tier-1 router that escalates only ambiguous tickets to the LLM."
        ),
    },
    {
        "id": "rag-04",
        "source": "Poorvika Chat Widget & 3D Planner",
        "section": "Frontend & Spatial Tooling",
        "text": (
            "Srinath created an embeddable AI chat widget with tool calling, guided shopping mode, "
            "and policy guardrails (FastAPI, WebSockets, Gemini, JavaScript) plus a 3D warehouse "
            "layout planner (React, Three.js) where teams draw layouts in 2D, inspect them in 3D, "
            "verify rack capacity fit, and print QR labels for bins."
        ),
    },
    {
        "id": "rag-05",
        "source": "Uddlo TMS — Haulxp Inc.",
        "section": "SaaS Product Scope",
        "text": (
            "As engineering partner for Haulxp Inc. (uddlo.com), Srinath designed and built Uddlo, "
            "a US trucking Transport Management System (TMS) end to end: full-stack web app and "
            "offline-first Android driver app covering a 15+ status load lifecycle, dispatch, live "
            "GPS tracking over WebSockets, invoicing, driver settlements, and Stripe subscriptions."
        ),
    },
    {
        "id": "rag-06",
        "source": "Uddlo TMS — AI & Security",
        "section": "Auth, RBAC & Gemini",
        "text": (
            "Uddlo integrates Gemini AI for freight document auto-fill (Rate Confirmations, BOLs, "
            "invoices) and a fleet chatbot, backed by TypeScript, React, Express, MongoDB, AWS "
            "(EC2, S3, App Runner, VPC), 5-role RBAC, JWT authentication, and 2FA."
        ),
    },
    {
        "id": "rag-07",
        "source": "ChurnGuard Personal Project",
        "section": "RAG & Multi-LLM Failover",
        "text": (
            "ChurnGuard is a customer retention application built with Next.js, TypeScript, "
            "Pinecone, OpenAI, and Gemini. It implements document chunking, embeddings, ranking, "
            "Pinecone vector retrieval, and automatic OpenAI-to-Gemini failover so chat stays "
            "available during primary provider outages."
        ),
    },
    {
        "id": "rag-08",
        "source": "Prior Experience & Awards",
        "section": "Vanan, HEPL, Capgemini, Vijay & Co",
        "text": (
            "Before Poorvika, Srinath worked as Web App Developer (AI) at Vanan Services Inc., "
            "New York (remote, Jun–Dec 2025) delivering React/Node.js dashboards and n8n/GPT "
            "automations, winning CEO Recognition for Excellence. At HEPL (CavinKare Group, "
            "Feb 2024–Mar 2025) he built Convex Agile (React, Redux, Jira) and ReportLens (OpenAI). "
            "Earlier: Full Stack Developer Intern at Capgemini CSR (Jul 2023–Jan 2024) and "
            "Software Programmer at Vijay & Co (Dec 2022–May 2023)."
        ),
    },
    {
        "id": "rag-09",
        "source": "Education, Certs & Mentoring",
        "section": "Credentials",
        "text": (
            "Srinath holds a B.E. in Electronics and Communication Engineering from Mailam "
            "Engineering College (2019–2023, CGPA 8.7/10, First Class with Distinction, Outstanding "
            "Student Award). His innovation project was featured on SUN TV and in newspapers. He is "
            "a Postman API Student Expert, completed Advanced Prompt Engineering (upGrad), and has "
            "mentored 10+ MERN and AI batches."
        ),
    },
    {
        "id": "rag-10",
        "source": "Portfolio Engineering Checks",
        "section": "Engineering & Security",
        "text": (
            "This portfolio is built to Srinath's written engineering rule set. The rules a "
            "machine can check run on every push: strict TypeScript with any banned, at most "
            "500 lines per source file, no localStorage or sessionStorage, request bodies "
            "validated with unknown fields rejected, a Content-Security-Policy on every page, "
            "security headers, a rate limit and a body size cap on the API, logs with keys "
            "scrubbed, a dependency audit that fails the build, and browser tests of every page. "
            "The Security page lists each check with the test that proves it."
        ),
    },
]
