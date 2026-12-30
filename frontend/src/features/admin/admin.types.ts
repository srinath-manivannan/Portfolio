/** Where the server keeps the owner's edits. Only `file` survives a server restart. */
export type StorageMode = 'file' | 'temporary' | 'memory';

export interface AdminSessionInfo {
  authenticated: boolean;
  configured: boolean;
  email: string | null;
  expiresAt: string | null;
  storage?: StorageMode | null;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export interface ProfileUpdatePayload {
  headline?: string;
  tagline?: string;
  location?: string;
  availability?: string;
  email?: string;
  phone?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  uddloUrl?: string;
  summary?: string;
}

export interface ProjectUpsertPayload {
  id: string;
  title: string;
  org: string;
  period: string;
  category: string;
  tagline: string;
  impact: string[];
  stack: string[];
  liveUrl: string | null;
  githubUrl: string | null;
  labRoute: string;
}

export interface ExperienceUpsertPayload {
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
