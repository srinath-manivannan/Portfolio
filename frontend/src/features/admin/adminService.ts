import axios from 'axios';
import {
  assertApiEnvelope,
  ensureBackendChecked,
  isStaticDemoMode,
} from '@/shared/api/httpClient';
import type {
  AdminSessionInfo,
  AuditEntry,
  ExperienceUpsertPayload,
  ProfileUpdatePayload,
  ProjectUpsertPayload,
} from '@/features/admin/admin.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';
const STATIC_LOGIN_ERROR =
  'Owner login requires the live FastAPI backend. Static Edge Demo mode is read-only.';

// Dedicated credentialed client for HttpOnly owner session cookies + CSRF header (Rules 27, 89)
const adminHttp = axios.create({
  baseURL: `${API_BASE_URL}/admin`,
  timeout: 8000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-CSRF-Protection': '1',
  },
});

function unwrap<T>(data: unknown, headers: Record<string, unknown> | undefined): T {
  const ct = String(headers?.['content-type'] ?? '');
  return assertApiEnvelope<T>(data, ct).data;
}

export function extractAdminError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    if (status === 404 || status === 405) {
      return 'FastAPI backend is not connected on this host (static Edge Demo mode).';
    }
    const body = err.response?.data as { error?: { message?: string }; detail?: string } | undefined;
    return body?.error?.message || body?.detail || err.message || 'Admin request failed.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Could not reach the backend API.';
}

export async function getAdminSession(): Promise<AdminSessionInfo> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return { authenticated: false, configured: false, email: null, expiresAt: null, storage: null };
  }
  const resp = await adminHttp.get<unknown>('/session');
  return unwrap<AdminSessionInfo>(resp.data, resp.headers as Record<string, unknown>);
}

export async function loginAdmin(email: string, password: string): Promise<AdminSessionInfo> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    throw new Error(STATIC_LOGIN_ERROR);
  }
  const resp = await adminHttp.post<unknown>('/login', { email, password });
  return unwrap<AdminSessionInfo>(resp.data, resp.headers as Record<string, unknown>);
}

export async function logoutAdmin(): Promise<void> {
  if (isStaticDemoMode()) return;
  const resp = await adminHttp.post<unknown>('/logout');
  unwrap<unknown>(resp.data, resp.headers as Record<string, unknown>);
}

export async function saveProfile(payload: ProfileUpdatePayload): Promise<void> {
  const resp = await adminHttp.put<unknown>('/profile', payload);
  unwrap<unknown>(resp.data, resp.headers as Record<string, unknown>);
}

export async function saveProject(payload: ProjectUpsertPayload, isNew: boolean): Promise<void> {
  const resp = isNew
    ? await adminHttp.post<unknown>('/projects', payload)
    : await adminHttp.put<unknown>(`/projects/${encodeURIComponent(payload.id)}`, payload);
  unwrap<unknown>(resp.data, resp.headers as Record<string, unknown>);
}

export async function removeProject(projectId: string): Promise<void> {
  const resp = await adminHttp.delete<unknown>(`/projects/${encodeURIComponent(projectId)}`);
  unwrap<unknown>(resp.data, resp.headers as Record<string, unknown>);
}

export async function saveExperience(
  payload: ExperienceUpsertPayload,
  isNew: boolean,
): Promise<void> {
  const resp = isNew
    ? await adminHttp.post<unknown>('/experience', payload)
    : await adminHttp.put<unknown>(`/experience/${encodeURIComponent(payload.id)}`, payload);
  unwrap<unknown>(resp.data, resp.headers as Record<string, unknown>);
}

export async function removeExperience(expId: string): Promise<void> {
  const resp = await adminHttp.delete<unknown>(`/experience/${encodeURIComponent(expId)}`);
  unwrap<unknown>(resp.data, resp.headers as Record<string, unknown>);
}

export async function fetchAuditLog(): Promise<AuditEntry[]> {
  const resp = await adminHttp.get<unknown>('/audit-log');
  return unwrap<AuditEntry[]>(resp.data, resp.headers as Record<string, unknown>);
}

export async function exportStoreBackup(): Promise<Record<string, unknown>> {
  const resp = await adminHttp.get<unknown>('/export');
  return unwrap<Record<string, unknown>>(resp.data, resp.headers as Record<string, unknown>);
}

export async function resetStoreDefaults(): Promise<void> {
  const resp = await adminHttp.post<unknown>('/reset');
  unwrap<unknown>(resp.data, resp.headers as Record<string, unknown>);
}
