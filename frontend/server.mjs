// Static server for the Docker image. No dependencies outside Node.
// Serves dist/ with the shared security headers (security-headers.json), sends page addresses
// to the app (index.html for the home page, app.html for the rest) and answers 404 for missing files.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.pdf': 'application/pdf',
};

/** Build files carry a content hash in their name, so they can be cached for a year. */
const CACHE_HASHED = 'public, max-age=31536000, immutable';
/** Files with fixed names (avatar, share image, robots.txt) must be able to change. */
const CACHE_NAMED = 'public, max-age=3600';
const CACHE_HTML = 'no-cache';

/**
 * Reads the security headers shared with `vite preview` and vercel.json.
 * @param {string} [file]
 * @returns {Record<string, string>}
 */
export function loadSecurityHeaders(file = path.join(HERE, 'security-headers.json')) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/**
 * Turns a request path into a file path inside `root`, or null when the path is not valid
 * or points outside `root`.
 * @param {string} root absolute folder
 * @param {string} rawPath the path part of the request URL, still percent-encoded
 * @returns {string | null}
 */
export function resolveInside(root, rawPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) return null;
  const candidate = path.resolve(root, `.${path.posix.normalize(`/${decoded}`)}`);
  return candidate === root || candidate.startsWith(root + path.sep) ? candidate : null;
}

/**
 * @param {{ distDir: string, headers: Record<string, string> }} options
 * @returns {import('node:http').Server}
 */
export function createStaticServer({ distDir, headers }) {
  const root = path.resolve(distDir);
  // index.html is the home page, already drawn when the site was built.
  // app.html is the same page with nothing drawn: the app fills it in the browser.
  const homeFile = path.join(root, 'index.html');
  const shellFile = path.join(root, 'app.html');

  /**
   * @param {import('node:http').ServerResponse} res
   * @param {number} status
   * @param {Record<string, string>} extra
   * @param {string} body
   * @param {boolean} headOnly
   */
  const sendText = (res, status, extra, body, headOnly) => {
    res.writeHead(status, {
      ...headers,
      'Content-Length': String(Buffer.byteLength(body)),
      ...extra,
    });
    res.end(headOnly ? undefined : body);
  };

  /**
   * @param {import('node:http').ServerResponse} res
   * @param {string} filePath
   * @param {string} cacheControl
   * @param {boolean} headOnly
   */
  const sendFile = (res, filePath, cacheControl, headOnly) => {
    const ext = path.extname(filePath).toLowerCase();
    const stat = fs.statSync(filePath);
    res.writeHead(200, {
      ...headers,
      'Content-Type': MIME[/** @type {keyof typeof MIME} */ (ext)] ?? 'application/octet-stream',
      'Content-Length': String(stat.size),
      'Cache-Control': cacheControl,
    });
    if (headOnly) {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => res.destroy());
    stream.pipe(res);
  };

  return http.createServer((req, res) => {
    const headOnly = req.method === 'HEAD';
    if (req.method !== 'GET' && !headOnly) {
      sendText(
        res,
        405,
        { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' },
        'Method Not Allowed',
        false,
      );
      return;
    }

    const rawPath = (req.url || '/').split(/[?#]/)[0] || '/';
    const json = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

    if (rawPath === '/healthz') {
      sendText(res, 200, json, JSON.stringify({ ok: true, status: 'static-preview' }), headOnly);
      return;
    }
    if (rawPath.startsWith('/api/') || rawPath === '/readyz') {
      sendText(
        res,
        404,
        json,
        JSON.stringify({
          ok: false,
          error: { code: 'NOT_FOUND', message: 'API route unavailable in static mode.' },
        }),
        headOnly,
      );
      return;
    }

    const filePath = resolveInside(root, rawPath);
    if (filePath === null) {
      sendText(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad Request', headOnly);
      return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const isHtml = path.extname(filePath).toLowerCase() === '.html';
      const isHashed = filePath.startsWith(path.join(root, 'assets') + path.sep);
      sendFile(res, filePath, isHtml ? CACHE_HTML : isHashed ? CACHE_HASHED : CACHE_NAMED, headOnly);
      return;
    }

    // A missing file must be a 404. Answering it with index.html would hand the browser HTML
    // where it asked for a script or an image, and a cache could keep that wrong answer.
    const looksLikeFile = path.posix.basename(rawPath).includes('.');
    if (looksLikeFile || rawPath.startsWith('/assets/') || rawPath.startsWith('/avatars/')) {
      sendText(
        res,
        404,
        { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
        'Not Found',
        headOnly,
      );
      return;
    }

    // A page address. The home page has its own file; every other page gets the empty page,
    // so a visitor never sees the home page flash by on the way to another one.
    const pageFile = rawPath === '/' || !fs.existsSync(shellFile) ? homeFile : shellFile;
    sendFile(res, pageFile, CACHE_HTML, headOnly);
  });
}

const startedDirectly =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (startedDirectly) {
  const port = Number(process.env.PORT || 8080);
  createStaticServer({ distDir: path.join(HERE, 'dist'), headers: loadSecurityHeaders() }).listen(
    port,
    '0.0.0.0',
    () => {
      process.stdout.write(`Portfolio frontend listening on :${port}\n`);
    },
  );
}
