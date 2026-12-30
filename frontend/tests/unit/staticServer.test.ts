// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http, { type IncomingMessage, type Server } from 'node:http';
import net, { type AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createStaticServer,
  isApiPath,
  loadSecurityHeaders,
  parseApiUpstream,
  resolveInside,
} from '../../server.mjs';

let server: Server;
let base = '';
let dist = '';
const headers = loadSecurityHeaders();

beforeAll(async () => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-dist-'));
  fs.mkdirSync(path.join(dist, 'assets'));
  fs.mkdirSync(path.join(dist, 'avatars'));
  // The home page arrives already drawn; every other page gets the empty page.
  fs.writeFileSync(path.join(dist, 'index.html'), '<!doctype html><div id="root"><h1>Home, drawn</h1></div>');
  fs.writeFileSync(path.join(dist, 'app.html'), '<!doctype html><div id="root"></div>');
  fs.writeFileSync(path.join(dist, 'assets', 'app-abc123.js'), 'export const a = 1;');
  fs.writeFileSync(path.join(dist, 'avatars', 'model.glb'), Buffer.from([0x67, 0x6c, 0x54, 0x46]));
  fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  fs.writeFileSync(path.join(os.tmpdir(), 'portfolio-secret.txt'), 'outside the site folder');
  server = createStaticServer({ distDir: dist, headers });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(dist, { recursive: true, force: true });
  fs.rmSync(path.join(os.tmpdir(), 'portfolio-secret.txt'), { force: true });
});

describe('Docker static server', () => {
  it('serves the page with every shared security header and no long cache', async () => {
    const res = await fetch(`${base}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(res.headers.get('cache-control')).toBe('no-cache');
    for (const [name, value] of Object.entries(headers)) {
      expect(res.headers.get(name), name).toBe(value);
    }
  });

  it('sends every page address except the home page to the empty page, so the app can draw it', async () => {
    for (const route of ['/labs/search', '/metrics?role=ai', '/contact', '/a-page-that-does-not-exist']) {
      const res = await fetch(`${base}${route}`);
      expect(res.status, route).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-cache');
      const body = await res.text();
      expect(body, route).toContain('<div id="root"></div>');
      expect(body, route).not.toContain('Home, drawn');
    }
  });

  it('sends the home page already drawn, also with a query string', async () => {
    for (const route of ['/', '/?role=ai-llm']) {
      const res = await fetch(`${base}${route}`);
      expect(res.status, route).toBe(200);
      expect(await res.text(), route).toContain('<h1>Home, drawn</h1>');
    }
  });

  it('falls back to index.html for every page when a build has no empty page', async () => {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-plain-'));
    fs.writeFileSync(path.join(plain, 'index.html'), '<!doctype html><div id="root">only page</div>');
    const single = createStaticServer({ distDir: plain, headers });
    await new Promise<void>((resolve) => single.listen(0, '127.0.0.1', resolve));
    try {
      const res = await fetch(`http://127.0.0.1:${(single.address() as AddressInfo).port}/contact`);
      expect(res.status).toBe(200);
      expect(await res.text()).toContain('only page');
    } finally {
      await new Promise<void>((resolve) => single.close(() => resolve()));
      fs.rmSync(plain, { recursive: true, force: true });
    }
  });

  it('caches hashed build files for a year and named files for an hour', async () => {
    const hashed = await fetch(`${base}/assets/app-abc123.js`);
    expect(hashed.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(hashed.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    const model = await fetch(`${base}/avatars/model.glb`);
    expect(model.headers.get('cache-control')).toBe('public, max-age=3600');
    expect(model.headers.get('content-type')).toBe('model/gltf-binary');
    const robots = await fetch(`${base}/robots.txt`);
    expect(robots.headers.get('content-type')).toBe('text/plain; charset=utf-8');
  });

  it('answers 404, not the page, for a missing file', async () => {
    for (const missing of ['/assets/old-chunk-999.js', '/avatars/none.glb', '/missing.png']) {
      const res = await fetch(`${base}${missing}`);
      expect(res.status, missing).toBe(404);
      expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8');
      expect(await res.text()).not.toContain('id="root"');
    }
  });

  it('never serves a file outside the site folder', async () => {
    const attempts = [
      '/../portfolio-secret.txt',
      '/%2e%2e/portfolio-secret.txt',
      '/assets/..%2f..%2fportfolio-secret.txt',
      '/..%5cportfolio-secret.txt',
      '/assets/%00.js',
      '/%E0%A4%A',
    ];
    for (const attempt of attempts) {
      const res = await fetch(`${base}${attempt}`);
      expect([400, 404], attempt).toContain(res.status);
      expect(await res.text(), attempt).not.toContain('outside the site folder');
    }
    expect(resolveInside(dist, '/../../etc/passwd')).toBe(path.join(dist, 'etc', 'passwd'));
    expect(resolveInside(dist, '/a\\b')).toBeNull();
  });

  it('answers the health probe and says the API is not part of the static image', async () => {
    const health = await fetch(`${base}/healthz`);
    expect(await health.json()).toEqual({ ok: true, status: 'static-preview' });
    const api = await fetch(`${base}/api/v1/portfolio/profile`);
    expect(api.status).toBe(404);
    expect((await api.json()).error.code).toBe('NOT_FOUND');
  });

  it('allows only GET and HEAD', async () => {
    const post = await fetch(`${base}/`, { method: 'POST', body: 'x' });
    expect(post.status).toBe(405);
    expect(post.headers.get('allow')).toBe('GET, HEAD');
    const head = await fetch(`${base}/assets/app-abc123.js`, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.headers.get('content-length')).toBe('19');
    expect(await head.text()).toBe('');
  });
});

/**
 * Under docker-compose the web container also passes API requests on to the API container,
 * so the browser talks to one address. These tests put a small stand-in API behind it.
 */
describe('Docker web server with an API server behind it', () => {
  interface Seen {
    method: string;
    url: string;
    headers: IncomingMessage['headers'];
    body: string;
  }
  let api: Server;
  let web: Server;
  let webBase = '';
  let apiPort = 0;
  let seen: Seen[] = [];

  const listen = (server: Server): Promise<number> =>
    new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port)));
  const close = (server: Server): Promise<void> => new Promise((resolve) => server.close(() => resolve()));

  beforeEach(async () => {
    seen = [];
    api = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        seen.push({ method: req.method ?? '', url: req.url ?? '', headers: req.headers, body: Buffer.concat(chunks).toString('utf8') });
        if (req.url === '/api/v1/slow') return; // never answers
        const status = req.url === '/api/v1/admin/login' ? 401 : 200;
        res.writeHead(status, {
          'Content-Type': 'application/json',
          'X-Request-Id': 'req-123',
          'Set-Cookie': 'session=abc; HttpOnly; Path=/',
          'Content-Security-Policy': "default-src 'none'",
        });
        res.end(JSON.stringify({ ok: status === 200, from: 'api', path: req.url }));
      });
    });
    apiPort = await listen(api);
    web = createStaticServer({ distDir: dist, headers, apiUpstream: `http://127.0.0.1:${apiPort}`, apiTimeoutMs: 400 });
    webBase = `http://127.0.0.1:${await listen(web)}`;
  });

  afterEach(async () => {
    api.closeAllConnections();
    web.closeAllConnections();
    await close(api);
    await close(web);
  });

  it('passes an API read on with its path and query, and hands the answer back unchanged', async () => {
    const res = await fetch(`${webBase}/api/v1/portfolio/projects?role=fde&limit=3`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, from: 'api', path: '/api/v1/portfolio/projects?role=fde&limit=3' });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.method).toBe('GET');
    // The API's own headers come back, not the page headers of the static site.
    expect(res.headers.get('x-request-id')).toBe('req-123');
    expect(res.headers.get('content-security-policy')).toBe("default-src 'none'");
    expect(res.headers.get('set-cookie')).toContain('session=abc');
    expect(res.headers.get('x-frame-options')).toBeNull();
  });

  it('passes a write on with its method, body, cookies and content type', async () => {
    const res = await fetch(`${webBase}/api/v1/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: 'session=old', 'X-Requested-With': 'portfolio' },
      body: JSON.stringify({ email: 'owner@example.com', password: 'not-the-password' }),
    });
    // The API's refusal is passed back as it is.
    expect(res.status).toBe(401);
    expect(seen[0]?.method).toBe('POST');
    expect(seen[0]?.body).toBe('{"email":"owner@example.com","password":"not-the-password"}');
    expect(seen[0]?.headers['content-type']).toBe('application/json');
    expect(seen[0]?.headers.cookie).toBe('session=old');
    expect(seen[0]?.headers['x-requested-with']).toBe('portfolio');
  });

  it.each(['PUT', 'DELETE'])('passes %s on too (the owner area needs it)', async (method) => {
    const res = await fetch(`${webBase}/api/v1/admin/projects/p1`, { method, body: method === 'PUT' ? '{}' : undefined });
    expect(res.status).toBe(200);
    expect(seen[0]?.method).toBe(method);
  });

  it('the health addresses show the real API, not the stand-in answer of the static site', async () => {
    for (const address of ['/healthz', '/readyz']) {
      const res = await fetch(`${webBase}${address}`);
      expect(await res.json(), address).toEqual({ ok: true, from: 'api', path: address });
    }
  });

  it('tells the API the real address of the connection, whatever the visitor claims', async () => {
    await fetch(`${webBase}/api/v1/contact/status`, {
      headers: { 'X-Forwarded-For': '203.0.113.9, 198.51.100.7', 'X-Real-IP': '203.0.113.9', Forwarded: 'for=203.0.113.9' },
    });
    const headersSeen = seen[0]?.headers ?? {};
    expect(headersSeen['x-real-ip']).toBe('127.0.0.1');
    expect(headersSeen['x-forwarded-for']).toBe('127.0.0.1');
    expect(headersSeen.forwarded).toBeUndefined();
    // The API sees its own name as the host, not the one the visitor typed.
    expect(headersSeen.host).toBe(`127.0.0.1:${apiPort}`);
  });

  it('pages and files are still served here and never passed on', async () => {
    const page = await fetch(`${webBase}/contact`);
    expect(await page.text()).toContain('<div id="root"></div>');
    expect(page.headers.get('x-frame-options')).toBe('DENY');
    const file = await fetch(`${webBase}/assets/app-abc123.js`);
    expect(file.status).toBe(200);
    // A page whose name merely starts like the API prefix is a page.
    expect((await fetch(`${webBase}/apidocs`)).headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(seen).toEqual([]);
  });

  it('answers 502 with a plain reason when the API server is down', async () => {
    api.closeAllConnections();
    await close(api);
    const res = await fetch(`${webBase}/api/v1/portfolio/profile`);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, error: { code: 'UPSTREAM_UNAVAILABLE', message: 'The API server did not answer.' } });
    expect(res.headers.get('cache-control')).toBe('no-store');
    // Start a stand-in again so the shared clean-up has something to close.
    api = http.createServer();
    await listen(api);
  });

  it('answers 504 when the API server takes too long', async () => {
    const res = await fetch(`${webBase}/api/v1/slow`);
    expect(res.status).toBe(504);
    expect((await res.json()).error.code).toBe('UPSTREAM_TIMEOUT');
  });

  it('cannot be pointed at another server by the request line', async () => {
    // A second server that must never be reached.
    let reached = false;
    const other = http.createServer((_req, res) => {
      reached = true;
      res.end('other');
    });
    const otherPort = await listen(other);
    const webPort = Number(new URL(webBase).port);

    /** Sends one raw request line, as a hand-made client could, and returns the status line. */
    const raw = (requestLine: string): Promise<string> =>
      new Promise((resolve, reject) => {
        const socket = net.connect(webPort, '127.0.0.1', () => {
          socket.write(`${requestLine}\r\nHost: 127.0.0.1:${otherPort}\r\nConnection: close\r\n\r\n`);
        });
        let text = '';
        socket.on('data', (chunk: Buffer) => (text += chunk.toString('utf8')));
        socket.on('end', () => resolve(text.split('\r\n')[0] ?? ''));
        socket.on('error', reject);
      });

    // Both are answered here, as an unknown page address (the app then shows "page not found").
    // Neither is passed on: not to the other server, and not to the API either.
    const absolute = await raw(`GET http://127.0.0.1:${otherPort}/api/v1/x HTTP/1.1`);
    const schemeRelative = await raw(`GET //127.0.0.1:${otherPort}/api/v1/x HTTP/1.1`);
    expect(absolute).toMatch(/^HTTP\/1\.1 (200|400|404) /);
    expect(schemeRelative).toMatch(/^HTTP\/1\.1 (200|400|404) /);
    expect(reached).toBe(false);
    expect(seen).toEqual([]);
    // And a normal API request with a foreign Host header still goes to the one configured API.
    await raw('GET /api/v1/portfolio/profile HTTP/1.1');
    expect(seen.map((request) => request.url)).toEqual(['/api/v1/portfolio/profile']);
    expect(reached).toBe(false);
    await close(other);
  });
});

describe('the API_UPSTREAM setting', () => {
  it('is off when empty: the site then runs without an API', () => {
    expect(parseApiUpstream(undefined)).toBeNull();
    expect(parseApiUpstream('')).toBeNull();
    expect(parseApiUpstream('   ')).toBeNull();
  });

  it('keeps only the origin of a valid address', () => {
    expect(parseApiUpstream('http://backend:8000')).toBe('http://backend:8000');
    expect(parseApiUpstream(' http://backend:8000/some/path?x=1 ')).toBe('http://backend:8000');
    expect(parseApiUpstream('https://api.example.com')).toBe('https://api.example.com');
  });

  it('stops the server at start when the address is not usable', () => {
    expect(() => parseApiUpstream('backend:8000')).toThrow(/http:\/\/ or https:\/\//);
    expect(() => parseApiUpstream('not an address')).toThrow(/not a valid address/);
    expect(() => parseApiUpstream('file:///etc/passwd')).toThrow(/http:\/\/ or https:\/\//);
  });

  it('knows which addresses belong to the API', () => {
    for (const address of ['/api/v1/search/query', '/api/', '/healthz', '/readyz']) expect(isApiPath(address), address).toBe(true);
    for (const address of ['/', '/api', '/apidocs', '/healthz/x', '/assets/api/x.js', '//evil/api/']) expect(isApiPath(address), address).toBe(false);
  });
});

