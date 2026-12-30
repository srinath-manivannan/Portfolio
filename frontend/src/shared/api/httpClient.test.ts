/**
 * The API client: the backend check, retries, and the rule that every call goes through the
 * one-request queue. A fake network adapter answers the requests.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

type Reply = { status?: number; data?: unknown; contentType?: string } | Error;

const net = vi.hoisted(() => ({
  open: 0,
  mostOpenAtOnce: 0,
  calls: [] as string[],
  replies: [] as Reply[],
}));

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  const adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    net.open += 1;
    net.mostOpenAtOnce = Math.max(net.mostOpenAtOnce, net.open);
    net.calls.push(`${String(config.method).toUpperCase()} ${config.baseURL ?? ''}${config.url ?? ''}`);
    await new Promise((resolve) => setTimeout(resolve, 2));
    net.open -= 1;
    const reply = net.replies.shift() ?? { data: { ok: true, data: { status: 'ok' } } };
    if (reply instanceof Error) throw reply;
    const status = reply.status ?? 200;
    const response: AxiosResponse = {
      data: reply.data,
      status,
      statusText: String(status),
      headers: { 'content-type': reply.contentType ?? 'application/json' },
      config,
    };
    if (status >= 400) {
      throw new actual.AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_RESPONSE', config, null, response);
    }
    return response;
  };
  const create = actual.default.create.bind(actual.default);
  actual.default.create = (config) => create({ ...config, adapter });
  actual.default.defaults.adapter = adapter;
  return actual;
});

const http = await import('./httpClient');
const { requestQueue } = await import('./requestQueue');

const ok = (data: unknown): Reply => ({ data: { ok: true, data } });
const htmlPage: Reply = { data: '<!doctype html><html></html>', contentType: 'text/html; charset=utf-8' };

beforeEach(() => {
  net.open = 0;
  net.mostOpenAtOnce = 0;
  net.calls.length = 0;
  net.replies.length = 0;
  http.setBackendAvailable(null);
});

describe('backend check', () => {
  it('a healthy reply marks the API as live, and the answer is remembered', async () => {
    net.replies.push(ok({ status: 'ok' }));
    expect(await http.ensureBackendChecked()).toBe(true);
    expect(http.isStaticDemoMode()).toBe(false);
    expect(await http.ensureBackendChecked()).toBe(true);
    expect(net.calls).toEqual(['GET /healthz']);
  });

  it.each([
    ['the page instead of JSON (a static host)', htmlPage],
    ['a reply that is not healthy', ok({ status: 'starting' })],
    ['a server error', { status: 500, data: 'Internal Server Error' } as Reply],
    ['no reply at all', new Error('Network Error') as Reply],
  ])('%s means "no API", without throwing', async (_name, reply) => {
    net.replies.push(reply);
    expect(await http.probeBackendHealth()).toBe(false);
    expect(http.isStaticDemoMode()).toBe(true);
  });

  it('two checks at the same moment share one request', async () => {
    net.replies.push(ok({ status: 'ok' }));
    const [a, b] = await Promise.all([http.probeBackendHealth(), http.probeBackendHealth()]);
    expect([a, b]).toEqual([true, true]);
    expect(net.calls).toHaveLength(1);
  });

  it('"check again" forgets the old answer', async () => {
    net.replies.push(new Error('Network Error'), ok({ status: 'ok' }));
    expect(await http.ensureBackendChecked()).toBe(false);
    http.setBackendAvailable(null);
    expect(await http.ensureBackendChecked()).toBe(true);
  });
});

describe('reads', () => {
  it('returns the reply body', async () => {
    net.replies.push(ok({ name: 'Srinath' }));
    const reply = await http.queuedGet<{ name: string }>('/portfolio/profile');
    expect(reply.data.name).toBe('Srinath');
    expect(net.calls).toEqual(['GET /api/v1/portfolio/profile']);
  });

  it('tries once more after a server error, then gives up', async () => {
    net.replies.push({ status: 503, data: 'busy' }, ok({ ready: true }));
    expect((await http.queuedGet<{ ready: boolean }>('/a')).data.ready).toBe(true);
    expect(net.calls).toHaveLength(2);

    net.calls.length = 0;
    net.replies.push({ status: 500, data: 'x' }, { status: 500, data: 'x' }, { status: 500, data: 'x' });
    await expect(http.queuedGet('/b')).rejects.toThrow(/500/);
    expect(net.calls).toHaveLength(2);
  });

  it('does not retry a request the server refused (4xx), nor when retries are switched off', async () => {
    net.replies.push({ status: 404, data: { ok: false } });
    await expect(http.queuedGet('/missing')).rejects.toThrow(/404/);
    expect(net.calls).toHaveLength(1);

    net.calls.length = 0;
    net.replies.push({ status: 500, data: 'x' });
    await expect(http.queuedGet('/c', { retries: 0 })).rejects.toThrow(/500/);
    expect(net.calls).toHaveLength(1);
  });

  it('rejects a web page that arrives where JSON was expected', async () => {
    net.replies.push(htmlPage);
    await expect(http.queuedGet('/portfolio/profile')).rejects.toThrow(/HTML/);
  });

  it('identical reads at the same moment share one request', async () => {
    net.replies.push(ok({ n: 1 }));
    const before = requestQueue.getSnapshot().deduped;
    const [a, b] = await Promise.all([http.queuedGet('/same'), http.queuedGet('/same')]);
    expect(a).toBe(b);
    expect(net.calls).toHaveLength(1);
    expect(requestQueue.getSnapshot().deduped).toBe(before + 1);
  });
});

describe('writes', () => {
  it('sends the body once and never retries', async () => {
    net.replies.push({ status: 500, data: 'x' });
    await expect(http.queuedPost('/contact/inquiry', { name: 'A' })).rejects.toThrow(/500/);
    expect(net.calls).toEqual(['POST /api/v1/contact/inquiry']);
  });

  it('a newer request in the same group replaces the older one', async () => {
    net.replies.push(ok({ id: 'first' }), ok({ id: 'second' }));
    const first = http.queuedPost<{ q: string }, { id: string }>('/search/query', { q: 'a' }, { cancelGroup: 'search' });
    const second = http.queuedPost<{ q: string }, { id: string }>('/search/query', { q: 'ab' }, { cancelGroup: 'search' });
    const settled = await Promise.allSettled([first, second]);
    expect(settled[0]?.status).toBe('rejected');
    expect(settled[1]?.status).toBe('fulfilled');
  });
});

describe('one request at a time', () => {
  it('ten calls of every kind never overlap on the network', async () => {
    for (let i = 0; i < 10; i += 1) net.replies.push(ok({ i }));
    await Promise.all([
      http.probeBackendHealth(),
      ...Array.from({ length: 5 }, (_, i) => http.queuedGet(`/read-${i}`)),
      ...Array.from({ length: 4 }, (_, i) => http.queuedPost(`/write-${i}`, { i })),
    ]);
    expect(net.calls).toHaveLength(10);
    expect(net.mostOpenAtOnce).toBe(1);
    expect(requestQueue.getSnapshot().active).toBe(0);
    expect(requestQueue.getSnapshot().queued).toBe(0);
  });
});
