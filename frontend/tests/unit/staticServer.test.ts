// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStaticServer, loadSecurityHeaders, resolveInside } from '../../server.mjs';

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
