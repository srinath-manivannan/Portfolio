import axios, { AxiosError, type AxiosInstance } from 'axios';
import { requestQueue } from '@/shared/api/requestQueue';
import type { ApiEnvelope } from '@/shared/types/portfolio.types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

export const httpClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 7000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

httpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => Promise.reject(error),
);

let backendAvailability: boolean | null = null;
let healthProbePromise: Promise<boolean> | null = null;

export function setBackendAvailable(available: boolean | null): void {
  backendAvailability = available;
  if (available === null) {
    healthProbePromise = null;
  }
}

export function isStaticDemoMode(): boolean {
  return backendAvailability === false;
}

function getHealthCheckUrl(): string {
  if (/^https?:\/\//i.test(API_BASE_URL)) {
    try {
      return `${new URL(API_BASE_URL).origin}/healthz`;
    } catch {
      return '/healthz';
    }
  }
  return '/healthz';
}

/**
 * Strictly validate FastAPI JSON envelope so a static SPA catch-all returning
 * `200 OK text/html` (index.html) is ALWAYS rejected and triggers clean fallback.
 */
export function assertApiEnvelope<T>(raw: unknown, contentType?: string): ApiEnvelope<T> {
  if (contentType && contentType.toLowerCase().includes('text/html')) {
    throw new Error('Expected JSON API response, received HTML.');
  }
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Invalid API response envelope (non-object).');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.ok !== true || obj.data === undefined || obj.data === null) {
    throw new Error('Invalid API response envelope (missing ok/data).');
  }
  return raw as ApiEnvelope<T>;
}

export interface RequestOptions {
  dedupKey?: string;
  cancelGroup?: string;
  retries?: number;
}

export async function queuedGet<T>(url: string, options?: RequestOptions): Promise<ApiEnvelope<T>> {
  const maxRetries = Math.min(options?.retries ?? 1, 2);
  return requestQueue.enqueue<ApiEnvelope<T>>(
    async (signal) => {
      let attempt = 0;
      while (true) {
        try {
          const resp = await httpClient.get<unknown>(url, { signal });
          const ct = String(resp.headers?.['content-type'] ?? '');
          return assertApiEnvelope<T>(resp.data, ct);
        } catch (err) {
          attempt += 1;
          const isAbort = axios.isCancel(err) || signal.aborted;
          const isTimeoutOr5xx =
            axios.isAxiosError(err) &&
            (!err.response || err.response.status >= 500 || err.code === 'ECONNABORTED');
          if (isAbort || !isTimeoutOr5xx || attempt > maxRetries) {
            throw err;
          }
        }
      }
    },
    {
      dedupKey: options?.dedupKey ?? `GET:${url}`,
      cancelGroup: options?.cancelGroup,
    },
  );
}

export async function queuedPost<TBody, TResult>(
  url: string,
  body: TBody,
  options?: { cancelGroup?: string },
): Promise<ApiEnvelope<TResult>> {
  return requestQueue.enqueue<ApiEnvelope<TResult>>(
    async (signal) => {
      // Never auto-retry non-idempotent POST writes (Rule 69)
      const resp = await httpClient.post<unknown>(url, body, { signal });
      const ct = String(resp.headers?.['content-type'] ?? '');
      return assertApiEnvelope<TResult>(resp.data, ct);
    },
    { cancelGroup: options?.cancelGroup },
  );
}

export async function probeBackendHealth(): Promise<boolean> {
  if (healthProbePromise) {
    return healthProbePromise;
  }
  healthProbePromise = (async () => {
    try {
      // Through the queue like every other call, so the page never has two API requests open.
      const resp = await requestQueue.enqueue((signal) =>
        axios.get<unknown>(getHealthCheckUrl(), { timeout: 2200, signal }),
      );
      const ct = String(resp.headers?.['content-type'] ?? '');
      const env = assertApiEnvelope<{ status?: string }>(resp.data, ct);
      const live = resp.status === 200 && env.data?.status === 'ok';
      backendAvailability = live;
      return live;
    } catch {
      backendAvailability = false;
      return false;
    } finally {
      healthProbePromise = null;
    }
  })();
  return healthProbePromise;
}

export async function ensureBackendChecked(): Promise<boolean> {
  if (backendAvailability !== null) {
    return backendAvailability;
  }
  return probeBackendHealth();
}
