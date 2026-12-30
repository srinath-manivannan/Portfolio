import type { Middleware } from '@reduxjs/toolkit';

export interface ApiMeta {
  requestId: string;
  latencyMs: number;
  engine: string;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T;
  meta: ApiMeta;
}

export type RoleLensId =
  | 'all'
  | 'ai-engineer'
  | 'ai-fullstack'
  | 'fde'
  | 'mern'
  | 'frontend';

export interface MetricItem {
  id: string;
  label: string;
  value: string;
  detail: string;
}

export interface RoleLens {
  id: RoleLensId;
  label: string;
  eyebrow: string;
  heroTitle: string;
  heroSub: string;
  prioritySkills: string[];
  featuredProjectIds: string[];
}

export interface AwardItem {
  title: string;
  org: string;
  year: string;
  detail: string;
}

export interface CertItem {
  title: string;
  issuer: string;
}

export interface EducationItem {
  degree: string;
  institution: string;
  period: string;
  cgpa: string;
  honors: string;
}

export interface ProfileBundle {
  name: string;
  monogram: string;
  headline: string;
  tagline: string;
  location: string;
  availability: string;
  email: string;
  phone: string;
  githubUrl: string;
  linkedinUrl: string;
  uddloUrl: string;
  summary: string;
  metrics: MetricItem[];
  education: EducationItem;
  awards: AwardItem[];
  certifications: CertItem[];
  roleLenses: RoleLens[];
  providers: {
    gemini: string;
    openai: string;
  };
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  period: string;
  current: boolean;
  summary: string;
  bullets: string[];
  stack: string[];
}

export interface ArchNode {
  id: string;
  label: string;
  sub: string;
  col: number;
  row: number;
}

export interface ArchEdge {
  from: string;
  to: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  org: string;
  period: string;
  category: string;
  liveUrl: string | null;
  githubUrl: string | null;
  labRoute: string;
  tagline: string;
  impact: string[];
  stack: string[];
  architecture: {
    nodes: ArchNode[];
    edges: ArchEdge[];
  };
}

export interface GithubRepoItem {
  name: string;
  category: string;
  language: string;
  stars: number;
  updated: string;
  summary: string;
  githubUrl: string;
  liveUrl: string | null;
}

export interface SkillGroup {
  category: string;
  roleTags: string[];
  skills: Array<{ name: string; level: string }>;
}

/**
 * Facts the running API reports about itself (`GET /portfolio/security-posture`).
 * There is no posture when no backend answers: a static host has no API to describe.
 */
export interface SecurityPosture {
  apiVersion: string;
  environment: string;
  rateLimitRpm: number;
  maxRequestBytes: number;
  corsOriginCount: number;
  trustsProxyHeaders: boolean;
  sessionTtlMinutes: number;
  contactDelivery: boolean;
  apiDocsEnabled: boolean;
  activeHeaders: string[];
  llm: { primary: string; failover: string };
}

export type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';
/**
 * Whether the FastAPI server answers on this address.
 * `in-browser`: it does not, so the demos run on the copy of the engine inside the page.
 */
export type BackendMode = 'checking' | 'live' | 'in-browser';

export type UnusedMiddleware = Middleware;
