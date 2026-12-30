import axios, { type AxiosResponse } from 'axios';
import {
  assertApiEnvelope,
  ensureBackendChecked,
  isStaticDemoMode,
} from '@/shared/api/httpClient';
import { requestQueue } from '@/shared/api/requestQueue';
import type {
  AdminSessionInfo,
  AuditEntry,
  ExperienceUpsertPayload,
  ProfileUpdatePayload,
  ProjectUpsertPayload,
} from '@/features/admin/admin.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';
const STATIC_LOGIN_ERROR =
  'Owner sign-in needs the FastAPI server. It is not connected on this address, so the site is read-only.';

// A separate client for the owner area: it sends the HttpOnly session cookie and the CSRF header.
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

/**
 * Sends one owner request through the shared queue, so owner calls obey the same
 * "one API request at a time" rule as the rest of the site, and unwraps the reply.
 */
function send<T>(request: (signal: AbortSignal) => Promise<AxiosResponse<unknown>>): Promise<T> {
  return requestQueue.enqueue(async (signal) => {
    const resp = await request(signal);
    return unwrap<T>(resp.data, resp.headers as Record<string, unknown>);
  });
}

export function extractAdminError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    if (status === 404 || status === 405) {
      return 'The FastAPI server is not connected on this address, so the site is read-only.';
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
  return send<AdminSessionInfo>((signal) => adminHttp.get<unknown>('/session', { signal }));
}

export async function loginAdmin(email: string, password: string): Promise<AdminSessionInfo> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    throw new Error(STATIC_LOGIN_ERROR);
  }
  return send<AdminSessionInfo>((signal) =>
    adminHttp.post<unknown>('/login', { email, password }, { signal }),
  );
}

export async function logoutAdmin(): Promise<void> {
  if (isStaticDemoMode()) return;
  await send<unknown>((signal) => adminHttp.post<unknown>('/logout', undefined, { signal }));
}

export async function saveProfile(payload: ProfileUpdatePayload): Promise<void> {
  await send<unknown>((signal) => adminHttp.put<unknown>('/profile', payload, { signal }));
}

export async function saveProject(payload: ProjectUpsertPayload, isNew: boolean): Promise<void> {
  await send<unknown>((signal) =>
    isNew
      ? adminHttp.post<unknown>('/projects', payload, { signal })
      : adminHttp.put<unknown>(`/projects/${encodeURIComponent(payload.id)}`, payload, { signal }),
  );
}

export async function removeProject(projectId: string): Promise<void> {
  await send<unknown>((signal) =>
    adminHttp.delete<unknown>(`/projects/${encodeURIComponent(projectId)}`, { signal }),
  );
}

export async function saveExperience(
  payload: ExperienceUpsertPayload,
  isNew: boolean,
): Promise<void> {
  await send<unknown>((signal) =>
    isNew
      ? adminHttp.post<unknown>('/experience', payload, { signal })
      : adminHttp.put<unknown>(`/experience/${encodeURIComponent(payload.id)}`, payload, { signal }),
  );
}

export async function removeExperience(expId: string): Promise<void> {
  await send<unknown>((signal) =>
    adminHttp.delete<unknown>(`/experience/${encodeURIComponent(expId)}`, { signal }),
  );
}

export async function fetchAuditLog(): Promise<AuditEntry[]> {
  return send<AuditEntry[]>((signal) => adminHttp.get<unknown>('/audit-log', { signal }));
}

export async function exportStoreBackup(): Promise<Record<string, unknown>> {
  return send<Record<string, unknown>>((signal) => adminHttp.get<unknown>('/export', { signal }));
}

export async function resetStoreDefaults(): Promise<void> {
  await send<unknown>((signal) => adminHttp.post<unknown>('/reset', undefined, { signal }));
}
