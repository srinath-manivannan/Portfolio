import { describe, expect, it } from 'vitest';
import { compareHeaders, readStorageReport } from './liveChecks';

describe('compareHeaders', () => {
  const expected = { 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Test': 'a' };

  it('marks each header as matching, different or missing', () => {
    const sent = new Map([
      ['x-frame-options', 'DENY '],
      ['referrer-policy', 'no-referrer'],
    ]);
    const results = compareHeaders(expected, (name) => sent.get(name.toLowerCase()) ?? null);
    expect(results.map((r) => [r.name, r.status])).toEqual([
      ['X-Frame-Options', 'match'],
      ['Referrer-Policy', 'different'],
      ['X-Test', 'missing'],
    ]);
    expect(results[1]?.actual).toBe('no-referrer');
    expect(results[2]?.actual).toBeNull();
  });
});

describe('readStorageReport', () => {
  it('counts stored keys and script-readable cookies', () => {
    const report = readStorageReport({
      localStorage: { length: 0 } as Storage,
      sessionStorage: { length: 2 } as Storage,
      document: { cookie: 'a=1; b=2' },
    });
    expect(report).toEqual({ localStorageKeys: 0, sessionStorageKeys: 2, scriptReadableCookies: 2 });
    expect(
      readStorageReport({
        localStorage: { length: 0 } as Storage,
        sessionStorage: { length: 0 } as Storage,
        document: { cookie: '' },
      }).scriptReadableCookies,
    ).toBe(0);
  });

  it('reports "unknown" instead of failing when the browser blocks storage', () => {
    const blocked = {
      get localStorage(): Storage {
        throw new Error('SecurityError');
      },
      get sessionStorage(): Storage {
        throw new Error('SecurityError');
      },
      document: { cookie: '' },
    };
    expect(readStorageReport(blocked)).toEqual({
      localStorageKeys: null,
      sessionStorageKeys: null,
      scriptReadableCookies: 0,
    });
  });
});
