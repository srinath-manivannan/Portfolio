import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const frontendRoot = path.resolve(import.meta.dirname, '../..');
const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));

const shared = readJson(path.join(frontendRoot, 'security-headers.json')) as Record<string, string>;

interface VercelHeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}
const vercel = readJson(path.resolve(frontendRoot, '../vercel.json')) as {
  headers: VercelHeaderRule[];
  rewrites: { source: string; destination: string }[];
};

/** The policy split into `directive -> sources`, so each rule can be checked by name. */
function parseCsp(policy: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const part of policy.split(';')) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) directives.set(name, sources);
  }
  return directives;
}

describe('page security headers', () => {
  it('vercel.json sends exactly the headers in security-headers.json to every page', () => {
    const pageRule = vercel.headers.find((rule) => rule.source === '/(.*)');
    expect(pageRule, 'vercel.json needs a headers rule for /(.*)').toBeDefined();
    const sent = Object.fromEntries((pageRule?.headers ?? []).map((h) => [h.key, h.value]));
    expect(sent).toEqual(shared);
  });

  it('the Docker static server reads the same file instead of keeping its own copy', () => {
    const server = fs.readFileSync(path.join(frontendRoot, 'server.mjs'), 'utf8');
    expect(server).toContain('security-headers.json');
    expect(server).not.toMatch(/'X-Frame-Options':/);
    const dockerfile = fs.readFileSync(path.resolve(frontendRoot, '../Dockerfile.frontend'), 'utf8');
    expect(dockerfile).toContain('security-headers.json');
  });

  it('the policy only allows scripts from this site and blocks framing, plugins and foreign forms', () => {
    const csp = parseCsp(shared['Content-Security-Policy'] ?? '');
    expect(csp.get('default-src')).toEqual(["'self'"]);
    // 'wasm-unsafe-eval' lets the 3D model decoder start its WebAssembly module. It does not allow eval().
    // The hash allows one fixed one-line script in the home page and nothing else; that it is
    // the hash of that exact script is checked in prerender.test.ts.
    const scriptSources = csp.get('script-src') ?? [];
    expect(scriptSources.slice(0, 2)).toEqual(["'self'", "'wasm-unsafe-eval'"]);
    expect(scriptSources).toHaveLength(3);
    expect(scriptSources[2]).toMatch(/^'sha256-[A-Za-z0-9+/]{43}='$/);
    expect(csp.get('object-src')).toEqual(["'none'"]);
    expect(csp.get('base-uri')).toEqual(["'self'"]);
    expect(csp.get('form-action')).toEqual(["'self'"]);
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
  });

  it('never allows inline scripts in general, eval or scripts from any other host', () => {
    const csp = parseCsp(shared['Content-Security-Policy'] ?? '');
    const scriptSources = csp.get('script-src') ?? [];
    for (const banned of ["'unsafe-inline'", "'unsafe-eval'", "'unsafe-hashes'", "'strict-dynamic'", '*', 'https:', 'http:', 'data:', 'blob:']) {
      expect(scriptSources).not.toContain(banned);
    }
    // No nonce either: a nonce would allow any inline script that carries it.
    expect(scriptSources.some((source) => source.startsWith("'nonce-"))).toBe(false);
    for (const sources of csp.values()) {
      expect(sources).not.toContain('*');
    }
  });

  it('does not answer a missing build file with the page', () => {
    // A year-long cache on /assets is only safe when a missing file is a 404, never a page.
    const fallback = vercel.rewrites.find((rule) => rule.destination === '/app.html');
    expect(fallback).toBeDefined();
    const pattern = new RegExp(`^${fallback?.source ?? ''}$`);
    expect(pattern.test('/labs/search')).toBe(true);
    for (const notAPage of ['/assets/old-chunk.js', '/avatars/none.glb', '/api/v1/x', '/healthz']) {
      expect(pattern.test(notAPage), notAPage).toBe(false);
    }
  });

  it('sends every page address except the home page to the empty page', () => {
    // index.html is the home page already drawn. Any other address must get app.html, or a
    // visitor would see the home page flash by before the page they asked for.
    expect(vercel.rewrites.some((rule) => rule.destination === '/index.html')).toBe(false);
    const fallback = vercel.rewrites.find((rule) => rule.destination === '/app.html');
    const pattern = new RegExp(`^${fallback?.source ?? ''}$`);
    expect(pattern.test('/')).toBe(false);
    for (const page of ['/systems', '/labs/voice', '/admin/login', '/a-page-that-does-not-exist']) {
      expect(pattern.test(page), page).toBe(true);
    }
  });

  it('the build really writes both pages the servers point to', () => {
    const buildScript = (readJson(path.join(frontendRoot, 'package.json')) as { scripts: Record<string, string> }).scripts.build ?? '';
    expect(buildScript).toContain('node scripts/prerender.mjs');
    const step = fs.readFileSync(path.join(frontendRoot, 'scripts/prerender.mjs'), 'utf8');
    expect(step).toContain("path.join(dist, 'app.html')");
    expect(step).toContain("path.join(dist, 'index.html')");
  });

  it('caches hashed build files for a year and nothing else that long', () => {
    const assets = vercel.headers.find((rule) => rule.source === '/assets/(.*)');
    const cache = assets?.headers.find((h) => h.key === 'Cache-Control')?.value;
    expect(cache).toBe('public, max-age=31536000, immutable');
    const immutableRules = vercel.headers.filter((rule) =>
      rule.headers.some((h) => h.key === 'Cache-Control' && h.value.includes('immutable')),
    );
    expect(immutableRules.map((rule) => rule.source)).toEqual(['/assets/(.*)']);
  });
});
