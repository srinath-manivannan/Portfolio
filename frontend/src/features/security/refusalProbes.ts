/**
 * Three bad requests a visitor can send to the running API from the Security page, to watch it
 * refuse them. Each one is a real request; the page shows the status and error code that
 * came back, whatever they are.
 */
export type ProbeId = 'unknown-field' | 'too-large' | 'no-session';

export interface ProbeSpec {
  id: ProbeId;
  title: string;
  /** What the browser sends, in plain words. */
  sends: string;
  expectStatus: number;
  expectCode: string;
  build: (maxRequestBytes: number) => { path: string; init: RequestInit };
}

const JSON_HEADERS = { 'Content-Type': 'application/json', Accept: 'application/json' };

export const REFUSAL_PROBES: ProbeSpec[] = [
  {
    id: 'unknown-field',
    title: 'Slip in an extra field',
    sends: 'A search request with one field the API does not know: "isAdmin": true.',
    expectStatus: 422,
    expectCode: 'VALIDATION_ERROR',
    build: () => ({
      path: '/search/query',
      init: {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ query: 'phone', scope: 'catalog', limit: 3, isAdmin: true }),
      },
    }),
  },
  {
    id: 'too-large',
    title: 'Send a body over the size cap',
    sends: 'A question that is 2 KB longer than the largest body the API accepts.',
    expectStatus: 413,
    expectCode: 'PAYLOAD_TOO_LARGE',
    build: (maxRequestBytes) => ({
      path: '/rag/ask',
      init: {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ question: 'x'.repeat(maxRequestBytes + 2048) }),
      },
    }),
  },
  {
    id: 'no-session',
    title: 'Read the owner log without signing in',
    sends: 'A request for the owner audit log, with no owner session.',
    expectStatus: 401,
    expectCode: 'UNAUTHORIZED',
    build: () => ({
      path: '/admin/audit-log',
      init: { method: 'GET', headers: { Accept: 'application/json' }, credentials: 'same-origin' },
    }),
  },
];

export interface ProbeOutcome {
  /** HTTP status of the reply; null when no reply came back at all. */
  status: number | null;
  code: string | null;
  message: string | null;
  requestId: string | null;
  /** True when the API refused the request with the expected status. */
  refused: boolean;
  ms: number;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value.slice(0, 200) : null;
}

/** Reads the API's error envelope without trusting its shape. */
export function readRefusal(body: unknown): Pick<ProbeOutcome, 'code' | 'message' | 'requestId'> {
  const root = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const error = (typeof root.error === 'object' && root.error !== null ? root.error : {}) as Record<string, unknown>;
  const meta = (typeof root.meta === 'object' && root.meta !== null ? root.meta : {}) as Record<string, unknown>;
  return { code: text(error.code), message: text(error.message), requestId: text(meta.requestId) };
}

export async function runProbe(
  spec: ProbeSpec,
  options: {
    apiBase: string;
    maxRequestBytes: number;
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
    now?: () => number;
  },
): Promise<ProbeOutcome> {
  const send = options.fetchImpl ?? fetch;
  const now = options.now ?? (() => performance.now());
  const { path, init } = spec.build(options.maxRequestBytes);
  const started = now();
  try {
    const response = await send(`${options.apiBase}${path}`, { ...init, signal: options.signal, cache: 'no-store' });
    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      // Not JSON (for example a proxy's own error page). The status alone is still reported.
    }
    return {
      status: response.status,
      ...readRefusal(body),
      refused: response.status === spec.expectStatus,
      ms: now() - started,
    };
  } catch {
    return { status: null, code: null, message: null, requestId: null, refused: false, ms: now() - started };
  }
}
