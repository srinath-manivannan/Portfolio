// Last step of `npm run build`: writes the home page, already drawn, into dist/index.html.
//
//   1. `vite build`                    -> dist/ (the site, with an empty page)
//   2. `vite build --ssr ...`          -> .prerender/renderHomePage.js (Node code that draws the home page)
//   3. this script                     -> dist/index.html (home page drawn) + dist/app.html (empty page)
//
// A visitor's browser can then show the home page as soon as the HTML arrives, before the
// scripts have loaded. Servers send app.html for every other address (see server.mjs,
// vercel.json and the preview plugin in vite.config.ts).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  afterPaintLoader,
  assemblePages,
  findEntryScript,
  findEntryStylesheet,
  findModulePreloads,
  gateScriptHash,
} from './prerender-lib.mjs';

// React picks its production build from this, and stays quiet about development-only hints.
process.env.NODE_ENV = 'production';

const frontendRoot = path.resolve(import.meta.dirname, '..');
const dist = path.join(frontendRoot, 'dist');
const renderDir = path.join(frontendRoot, '.prerender');

// The home page carries one inline script (the gate). The page security policy must name it
// by its hash, or browsers would refuse it. Stop the build here instead of shipping that.
const policy = JSON.parse(fs.readFileSync(path.join(frontendRoot, 'security-headers.json'), 'utf8'))['Content-Security-Policy'] ?? '';
if (!policy.includes(gateScriptHash())) {
  throw new Error(
    `security-headers.json does not allow the gate script. Add ${gateScriptHash()} to script-src (and to vercel.json).`,
  );
}

const { renderHomePage } = await import(pathToFileURL(path.join(renderDir, 'renderHomePage.js')).href);
const { html, styleTags } = renderHomePage();

const shell = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const link = findEntryStylesheet(shell);
const cssFile = link ? path.join(dist, link.href.replace(/^\//, '')) : null;
const entryCss = cssFile && fs.existsSync(cssFile) ? fs.readFileSync(cssFile, 'utf8') : null;

// The small script that fetches and starts the app once the prerendered page has been painted.
// Its name carries a hash of its content, like every other file in assets/, so it can be
// cached for long.
const entry = findEntryScript(shell);
let loaderHref = null;
if (entry) {
  const code = afterPaintLoader(
    entry.src,
    findModulePreloads(shell).map((preload) => preload.href),
  );
  const hash = crypto.createHash('sha256').update(code).digest('hex').slice(0, 8);
  loaderHref = `/assets/after-paint-${hash}.js`;
  fs.writeFileSync(path.join(dist, loaderHref.replace(/^\//, '')), code);
}

const { indexHtml, appHtml, inlinedStylesheet, startsAfterPaint } = assemblePages({
  shell,
  html,
  styleTags,
  entryCss,
  loaderHref,
});
fs.writeFileSync(path.join(dist, 'app.html'), appHtml);
fs.writeFileSync(path.join(dist, 'index.html'), indexHtml);
fs.rmSync(renderDir, { recursive: true, force: true });

const kb = (/** @type {string} */ text) => `${(Buffer.byteLength(text) / 1024).toFixed(1)} KB`;
process.stdout.write(
  `prerender: index.html ${kb(indexHtml)} (home page drawn, entry stylesheet ${inlinedStylesheet ? 'inlined' : 'linked'}, app starts ${startsAfterPaint ? 'after the first paint' : 'at once'}), app.html ${kb(appHtml)}\n`,
);
