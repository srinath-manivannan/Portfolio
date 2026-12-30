// @vitest-environment node
/**
 * Owner calls must obey the same rule as the rest of the site: one API request at a time.
 * A fake network adapter counts how many requests are open at once.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter } from 'axios';

const net = vi.hoisted(() => ({
  open: 0,
  mostOpenAtOnce: 0,
  calls: [] as { method: string; url: string; hadSignal: boolean; csrf: string | undefined }[],
}));

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal<typeof import('axios')>();
  const adapter: AxiosAdapter = async (config) => {
    net.open += 1;
    net.mostOpenAtOnce = Math.max(net.mostOpenAtOnce, net.open);
    net.calls.push({
      method: String(config.method),
      url: `${config.baseURL ?? ''}${config.url ?? ''}`,
      hadSignal: config.signal !== undefined,
      csrf: config.headers.get('X-CSRF-Protection')?.toString(),
    });
    await new Promise((resolve) => setTimeout(resolve, 4));
    net.open -= 1;
    return {
      data: { ok: true, data: config.url === '/audit-log' ? [] : { authenticated: true } },
      status: 200,
      statusText: 'OK',
      headers: { 'content-type': 'application/json' },
      config,
    };
  };
  const create = actual.default.create.bind(actual.default);
  actual.default.create = (config) => create({ ...config, adapter });
  return actual;
});

const { setBackendAvailable } = await import('@/shared/api/httpClient');
const { requestQueue } = await import('@/shared/api/requestQueue');
const admin = await import('./adminService');

describe('owner calls go through the request queue', () => {
  beforeEach(() => {
    net.open = 0;
    net.mostOpenAtOnce = 0;
    net.calls.length = 0;
    setBackendAvailable(true);
  });

  it('never has two owner requests open at the same time', async () => {
    const before = requestQueue.getSnapshot().completed;
    await Promise.all([
      admin.getAdminSession(),
      admin.fetchAuditLog(),
      admin.exportStoreBackup(),
      admin.saveProfile({} as Parameters<typeof admin.saveProfile>[0]),
      admin.resetStoreDefaults(),
    ]);
    expect(net.calls).toHaveLength(5);
    expect(net.mostOpenAtOnce).toBe(1);
    expect(requestQueue.getSnapshot().completed - before).toBe(5);
    expect(requestQueue.getSnapshot().active).toBe(0);
  });

  it('every owner request can be cancelled and carries the CSRF header', async () => {
    await admin.loginAdmin('owner@example.com', 'not-a-real-password');
    await admin.logoutAdmin();
    await admin.removeProject('a b/c');
    expect(net.calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'post /api/v1/admin/login',
      'post /api/v1/admin/logout',
      'delete /api/v1/admin/projects/a%20b%2Fc',
    ]);
    expect(net.calls.every((call) => call.hadSignal)).toBe(true);
    expect(net.calls.every((call) => call.csrf === '1')).toBe(true);
  });

  it('without a backend, signing in is refused before any request is sent', async () => {
    setBackendAvailable(false);
    await expect(admin.loginAdmin('owner@example.com', 'x')).rejects.toThrow(/needs the FastAPI server/);
    expect(await admin.getAdminSession()).toMatchObject({ authenticated: false, configured: false });
    expect(net.calls).toHaveLength(0);
  });
});
