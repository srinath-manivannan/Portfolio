// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { REFUSAL_PROBES, readRefusal, runProbe, type ProbeSpec } from './refusalProbes';

const probe = (id: string): ProbeSpec => {
  const found = REFUSAL_PROBES.find((spec) => spec.id === id);
  if (!found) throw new Error(`no probe ${id}`);
  return found;
};

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

describe('refusal probes', () => {
  it('the oversized probe really is larger than the cap it is given', () => {
    const cap = 262_144;
    const { init } = probe('too-large').build(cap);
    expect(String(init.body).length).toBeGreaterThan(cap);
    expect(String(init.body).length).toBeLessThan(cap + 4096);
  });

  it('the extra-field probe is a valid search request apart from the one unknown field', () => {
    const { path, init } = probe('unknown-field').build(0);
    expect(path).toBe('/search/query');
    expect(JSON.parse(String(init.body))).toEqual({ query: 'phone', scope: 'catalog', limit: 3, isAdmin: true });
  });

  it('reports the status and error code the API sent', async () => {
    let asked = '';
    const outcome = await runProbe(probe('unknown-field'), {
      apiBase: '/api/v1',
      maxRequestBytes: 1000,
      fetchImpl: async (url) => {
        asked = String(url);
        return reply(422, {
          ok: false,
          error: { code: 'VALIDATION_ERROR', message: 'Request validation failed.' },
          meta: { requestId: 'req-1' },
        });
      },
      now: (() => {
        let t = 0;
        return () => (t += 12);
      })(),
    });
    expect(asked).toBe('/api/v1/search/query');
    expect(outcome).toEqual({
      status: 422,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      requestId: 'req-1',
      refused: true,
      ms: 12,
    });
  });

  it('says "not refused" when the API accepts what it should have refused', async () => {
    const outcome = await runProbe(probe('no-session'), {
      apiBase: '/api/v1',
      maxRequestBytes: 1000,
      fetchImpl: async () => reply(200, { ok: true, data: [] }),
    });
    expect(outcome.status).toBe(200);
    expect(outcome.refused).toBe(false);
  });

  it('survives a reply that is not JSON and a request that never gets a reply', async () => {
    const html = await runProbe(probe('too-large'), {
      apiBase: '/api/v1',
      maxRequestBytes: 1000,
      fetchImpl: async () => new Response('<html>Request Entity Too Large</html>', { status: 413 }),
    });
    expect(html).toMatchObject({ status: 413, code: null, refused: true });

    const offline = await runProbe(probe('too-large'), {
      apiBase: '/api/v1',
      maxRequestBytes: 1000,
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch');
      },
    });
    expect(offline).toMatchObject({ status: null, refused: false });
  });

  it('never trusts the shape of an error reply', () => {
    expect(readRefusal(null)).toEqual({ code: null, message: null, requestId: null });
    expect(readRefusal({ error: 'boom', meta: 7 })).toEqual({ code: null, message: null, requestId: null });
    expect(readRefusal({ error: { code: 5, message: 'x'.repeat(500) } }).message).toHaveLength(200);
  });
});
