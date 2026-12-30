import { expect, test } from '@playwright/test';

const API_BASE = process.env.E2E_API_URL || 'http://127.0.0.1:8000';

test.describe('OWASP & API Security Suite (Rules 165–170)', () => {
  test('returns all required OWASP security headers and Request-ID', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/v1/portfolio/profile`);
    expect(res.status()).toBe(200);
    const headers = res.headers();
    expect(headers['x-request-id']).toBeTruthy();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['strict-transport-security']).toContain('max-age=');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
  });

  test('blocks unauthorized cross-origin preflight requests', async ({ request }) => {
    const res = await request.fetch(`${API_BASE}/api/v1/search/query`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://untrusted-site.example',
        'Access-Control-Request-Method': 'POST',
      },
    });
    expect(res.headers()['access-control-allow-origin']).not.toBe('https://untrusted-site.example');
  });

  test('rejects mass-assignment extra fields with HTTP 422', async ({ request }) => {
    const res = await request.post(`${API_BASE}/api/v1/search/query`, {
      data: { query: '5g phone', scope: 'catalog', isAdmin: true },
    });
    expect(res.status()).toBe(422);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  test('serves 12 curated GitHub repositories', async ({ request }) => {
    const res = await request.get(`${API_BASE}/api/v1/portfolio/repos`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.length).toBe(12);
  });
});
