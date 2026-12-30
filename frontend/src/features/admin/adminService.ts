import axios from 'axios';
import type { ApiEnvelope } from '@/shared/types/portfolio.types';
import type {
  AdminSessionInfo,
  AuditEntry,
  ExperienceUpsertPayload,
  ProfileUpdatePayload,
  ProjectUpsertPayload,
} from '@/features/admin/admin.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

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

export function extractAdminError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const body = err.response?.data as { error?: { message?: string }; detail?: string } | undefined;
    return body?.error?.message || body?.detail || err.message || 'Admin request failed.';
  }
  return 'Could not reach the backend API.';
}

export async function getAdminSession(): Promise<AdminSessionInfo> {
  const resp = await adminHttp.get<ApiEnvelope<AdminSessionInfo>>('/session');
  return resp.data.data;
}

export async function loginAdmin(email: string, password: string): Promise<AdminSessionInfo> {
  const resp = await adminHttp.post<ApiEnvelope<AdminSessionInfo>>('/login', { email, password });
  return resp.data.data;
}

export async function logoutAdmin(): Promise<void> {
  await adminHttp.post('/logout');
}

export async function saveProfile(payload: ProfileUpdatePayload): Promise<void> {
  await adminHttp.put('/profile', payload);
}

export async function saveProject(payload: ProjectUpsertPayload, isNew: boolean): Promise<void> {
  if (isNew) {
    await adminHttp.post('/projects', payload);
  } else {
    await adminHttp.put(`/projects/${encodeURIComponent(payload.id)}`, payload);
  }
}

export async function removeProject(projectId: string): Promise<void> {
  await adminHttp.delete(`/projects/${encodeURIComponent(projectId)}`);
}

export async function saveExperience(
  payload: ExperienceUpsertPayload,
  isNew: boolean,
): Promise<void> {
  if (isNew) {
    await adminHttp.post('/experience', payload);
  } else {
    await adminHttp.put(`/experience/${encodeURIComponent(payload.id)}`, payload);
  }
}

export async function removeExperience(expId: string): Promise<void> {
  await adminHttp.delete(`/experience/${encodeURIComponent(expId)}`);
}

export async function fetchAuditLog(): Promise<AuditEntry[]> {
  const resp = await adminHttp.get<ApiEnvelope<AuditEntry[]>>('/audit-log');
  return resp.data.data;
}

export async function exportStoreBackup(): Promise<Record<string, unknown>> {
  const resp = await adminHttp.get<ApiEnvelope<Record<string, unknown>>>('/export');
  return resp.data.data;
}

export async function resetStoreDefaults(): Promise<void> {
  await adminHttp.post('/reset');
}
