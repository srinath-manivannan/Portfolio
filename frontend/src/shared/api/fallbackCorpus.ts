/** Full static catalog & RAG knowledge corpus matching backend data modules. */

export interface StaticCatalogItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  priceInr: number;
  rating: number;
  tags: string[];
}

export interface StaticRagChunk {
  id: string;
  source: string;
  section: string;
  text: string;
}

export const STATIC_CATALOG: StaticCatalogItem[] = [
  { id: 'p01', name: 'Samsung Galaxy A35 5G', brand: 'Samsung', category: 'phone', priceInr: 27999, rating: 4.4, tags: ['5g', 'amoled', 'camera', 'battery', 'samsung', 'போன்'] },
  { id: 'p02', name: 'Samsung Galaxy M35 5G', brand: 'Samsung', category: 'phone', priceInr: 16999, rating: 4.3, tags: ['5g', 'amoled', 'battery', 'budget', 'samsung', 'போன்'] },
  { id: 'p03', name: 'Redmi Note 13 5G', brand: 'Redmi', category: 'phone', priceInr: 17999, rating: 4.2, tags: ['5g', 'amoled', 'budget', 'camera', 'redmi', 'xiaomi', 'போன்'] },
  { id: 'p04', name: 'iQOO Z9 5G', brand: 'iQOO', category: 'phone', priceInr: 19499, rating: 4.5, tags: ['5g', 'gaming', 'amoled', 'budget', 'iqoo', 'கேமிங்', 'போன்'] },
  { id: 'p05', name: 'Realme Narzo 70 Pro 5G', brand: 'Realme', category: 'phone', priceInr: 18999, rating: 4.3, tags: ['5g', 'camera', 'amoled', 'budget', 'realme', 'கேமரா', 'போன்'] },
  { id: 'p06', name: 'Motorola Edge 50 Fusion', brand: 'Motorola', category: 'phone', priceInr: 22999, rating: 4.5, tags: ['5g', 'oled', 'camera', 'battery', 'motorola', 'போன்'] },
  { id: 'p07', name: 'Nothing Phone (2a)', brand: 'Nothing', category: 'phone', priceInr: 23999, rating: 4.4, tags: ['5g', 'amoled', 'design', 'battery', 'nothing', 'போன்'] },
  { id: 'p08', name: 'OnePlus Nord CE4 5G', brand: 'OnePlus', category: 'phone', priceInr: 24999, rating: 4.5, tags: ['5g', 'fast charging', 'amoled', 'oneplus', 'போன்'] },
  { id: 'p09', name: 'Apple iPhone 15 (128GB)', brand: 'Apple', category: 'phone', priceInr: 59999, rating: 4.8, tags: ['5g', 'oled', 'camera', 'apple', 'iphone', 'கேமரா', 'போன்'] },
  { id: 'p10', name: 'Google Pixel 8a', brand: 'Google', category: 'phone', priceInr: 42999, rating: 4.6, tags: ['5g', 'camera', 'oled', 'ai', 'pixel', 'google', 'போன்'] },
  { id: 'p11', name: 'Vivo T3 5G', brand: 'Vivo', category: 'phone', priceInr: 19999, rating: 4.3, tags: ['5g', 'amoled', 'camera', 'budget', 'vivo', 'போன்'] },
  { id: 'p12', name: 'Redmi 13C 5G', brand: 'Redmi', category: 'phone', priceInr: 10999, rating: 4.0, tags: ['5g', 'budget', 'battery', 'redmi', 'xiaomi', 'போன்'] },
  { id: 'p13', name: 'Lenovo IdeaPad Slim 3 (i5/16GB)', brand: 'Lenovo', category: 'laptop', priceInr: 48990, rating: 4.4, tags: ['laptop', 'ssd', 'office', 'student', 'lenovo', 'லேப்டாப்'] },
  { id: 'p14', name: 'HP 15s Ryzen 5 (16GB/512GB)', brand: 'HP', category: 'laptop', priceInr: 44990, rating: 4.3, tags: ['laptop', 'ssd', 'battery', 'budget', 'hp', 'லேப்டாப்'] },
  { id: 'p15', name: 'ASUS Vivobook 15 (i3/8GB)', brand: 'ASUS', category: 'laptop', priceInr: 33990, rating: 4.2, tags: ['laptop', 'ssd', 'budget', 'student', 'asus', 'லேப்டாப்'] },
  { id: 'p16', name: 'Acer Aspire Lite (Ryzen 3)', brand: 'Acer', category: 'laptop', priceInr: 29990, rating: 4.1, tags: ['laptop', 'ssd', 'budget', 'acer', 'லேப்டாப்'] },
  { id: 'p17', name: 'Apple MacBook Air M2 (16GB)', brand: 'Apple', category: 'laptop', priceInr: 89900, rating: 4.9, tags: ['laptop', 'macbook', 'apple', 'battery', 'ssd', 'லேப்டாப்'] },
  { id: 'p18', name: 'Dell Inspiron 14 (i5/16GB)', brand: 'Dell', category: 'laptop', priceInr: 54990, rating: 4.4, tags: ['laptop', 'ssd', 'office', 'dell', 'லேப்டாப்'] },
  { id: 'p19', name: 'ASUS TUF Gaming A15 (RTX 3050)', brand: 'ASUS', category: 'laptop', priceInr: 62990, rating: 4.6, tags: ['laptop', 'gaming', 'ssd', 'asus', 'கேமிங்', 'லேப்டாப்'] },
  { id: 'p20', name: 'OnePlus Nord Buds 3 Pro', brand: 'OnePlus', category: 'audio', priceInr: 3299, rating: 4.4, tags: ['audio', 'earbuds', 'anc', 'battery', 'budget', 'oneplus'] },
  { id: 'p21', name: 'Sony WH-CH720N ANC', brand: 'Sony', category: 'audio', priceInr: 9490, rating: 4.6, tags: ['audio', 'headphones', 'anc', 'battery', 'sony'] },
  { id: 'p22', name: 'boAt Airdopes 141 ANC', brand: 'boAt', category: 'audio', priceInr: 1499, rating: 4.1, tags: ['audio', 'earbuds', 'budget', 'battery', 'boat'] },
  { id: 'p23', name: 'Samsung Galaxy Watch 6', brand: 'Samsung', category: 'smartwatch', priceInr: 19999, rating: 4.5, tags: ['smartwatch', 'amoled', 'fitness', 'samsung', 'வாட்ச்'] },
  { id: 'p24', name: 'Apple Watch SE (2nd Gen)', brand: 'Apple', category: 'smartwatch', priceInr: 24900, rating: 4.7, tags: ['smartwatch', 'fitness', 'apple', 'வாட்ச்'] },
];

export const STATIC_RAG_CHUNKS: StaticRagChunk[] = [
  { id: 'rag-01', source: 'Poorvika AI Search Architecture', section: 'Multilingual Retrieval & Eval', text: 'At Poorvika Mobiles (Jan 2026–Present), Srinath engineered an AI product search engine supporting English, Tamil, and Tanglish queries using Cloudflare Workers, Clef LLM, GLiNER entity extraction, and Typesense. Median latency is ~420 ms, budget-query accuracy jumped from 21/40 (52.5%) to 39/40 (97.5%), and a 992-case automated regression suite gates every production release.' },
  { id: 'rag-02', source: 'Poorvika Voice Agent Design', section: 'Real-Time Duplex Streaming', text: 'Srinath developed a real-time voice-to-voice shopping agent with tool calling using Python FastAPI, Gemini Live API, and WebSockets. It achieves barge-in interruption under 300 ms, ~500 ms time-to-first-audio (TTFA), ~55% lower AI cost per call minute, and is verified by ~900 automated tests.' },
  { id: 'rag-03', source: 'Poorvika Ticket Classifier', section: 'Two-Tier Cost Optimization', text: 'The AI ticket classifier reaches 95% top-1 accuracy on held-out issues (38/40, up from 25/40 / 62.5%) while reducing LLM calls by 25–42% through a deterministic high-confidence Tier-1 router that escalates only ambiguous tickets to the LLM.' },
  { id: 'rag-04', source: 'Poorvika Chat Widget & 3D Planner', section: 'Frontend & Spatial Tooling', text: 'Srinath created an embeddable AI chat widget with tool calling, guided shopping mode, and policy guardrails (FastAPI, WebSockets, Gemini, JavaScript) plus a 3D warehouse layout planner (React, Three.js) where teams draw layouts in 2D, inspect them in 3D, verify rack capacity fit, and print QR labels for bins.' },
  { id: 'rag-05', source: 'Uddlo TMS — Haulxp Inc.', section: 'SaaS Product Scope', text: 'As engineering partner for Haulxp Inc. (uddlo.com), Srinath designed and built Uddlo, a US trucking Transport Management System (TMS) end to end: full-stack web app and offline-first Android driver app covering a 15+ status load lifecycle, dispatch, live GPS tracking over WebSockets, invoicing, driver settlements, and Stripe subscriptions.' },
  { id: 'rag-06', source: 'Uddlo TMS — AI & Security', section: 'Auth, RBAC & Gemini', text: 'Uddlo integrates Gemini AI for freight document auto-fill (Rate Confirmations, BOLs, invoices) and a fleet chatbot, backed by TypeScript, React, Express, MongoDB, AWS (EC2, S3, App Runner, VPC), 5-role RBAC, JWT authentication, and 2FA.' },
  { id: 'rag-07', source: 'ChurnGuard Personal Project', section: 'RAG & Multi-LLM Failover', text: 'ChurnGuard is a customer retention application built with Next.js, TypeScript, Pinecone, OpenAI, and Gemini. It implements document chunking, embeddings, ranking, Pinecone vector retrieval, and automatic OpenAI-to-Gemini failover so chat stays available during primary provider outages.' },
  { id: 'rag-08', source: 'Prior Experience & Awards', section: 'Vanan, HEPL, Capgemini, Vijay & Co', text: 'Before Poorvika, Srinath worked as Web App Developer (AI) at Vanan Services Inc., New York (remote, Jun–Dec 2025) winning CEO Recognition for Excellence, and at HEPL (CavinKare Group, Feb 2024–Mar 2025) building Convex Agile (React, Redux, Jira) and ReportLens (OpenAI). Earlier: Capgemini CSR Intern (Jul 2023–Jan 2024) and Vijay & Co (Dec 2022–May 2023).' },
  { id: 'rag-09', source: 'Education, Certs & Mentoring', section: 'Credentials', text: 'Srinath holds a B.E. in Electronics and Communication Engineering from Mailam Engineering College (2019–2023, CGPA 8.7/10, First Class with Distinction, Outstanding Student Award), featured on SUN TV and in newspapers. Postman API Student Expert, Advanced Prompt Engineering (upGrad), mentored 10+ MERN & AI batches.' },
  { id: 'rag-10', source: 'Portfolio 217-Rule Architecture', section: 'Engineering & Security Posture', text: 'This rebuilt portfolio enforces Srinath’s 217 Full Stack and Security Rules: strict TypeScript (zero any), <=500 lines per file, zero browser-storage persistence, layered FastAPI backend, Pydantic extra=forbid, single-active-request Axios queue, OWASP headers, HttpOnly owner-only CMS sessions with CSRF guard, GitHub Actions CI, and Google Distroless containers (zero Alpine).' },
];
