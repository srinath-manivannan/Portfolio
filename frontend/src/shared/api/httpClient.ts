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
  (error: AxiosError) => {
    // Central error normalization (Rules 64, 69)
    return Promise.reject(error);
  },
);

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
          const resp = await httpClient.get<ApiEnvelope<T>>(url, { signal });
          return resp.data;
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
      const resp = await httpClient.post<ApiEnvelope<TResult>>(url, body, { signal });
      return resp.data;
    },
    { cancelGroup: options?.cancelGroup },
  );
}

export async function probeBackendHealth(): Promise<boolean> {
  try {
    const resp = await axios.get('/healthz', { timeout: 2000 });
    return resp.status === 200 && Boolean(resp.data?.ok);
  } catch {
    return false;
  }
}
