// Pure helpers for scripts/prerender.mjs: they take text and return text, so they can be tested.
import crypto from 'node:crypto';

export const ROOT_TAG = '<div id="root"></div>';

/** How long the prerendered page waits for its first paint before it fetches the app anyway. */
export const START_LATEST_MS = 400;

/**
 * Set on <html> when the ready-made home page must not be shown, because the address asks
 * for something else: another page, a role view (`?role=fde`) or the developer switch
 * (`?studio`). The app then draws the page itself. Same name as in src/prerender/shouldHydrate.ts.
 */
export const CLIENT_DRAWS_ATTR = 'data-client-draws';

/** If the app has not taken over after this long, the ready-made page is shown after all. */
export const GATE_REVEAL_AFTER_MS = 8000;

/**
 * The one inline script of the site. It runs in <head>, before anything is drawn, so a visitor
 * who opens a role link never sees the general home page flash by first.
 *
 * It only reads the address and sets one attribute. The page security policy allows exactly
 * this text by its hash (see `gateScriptHash`); a changed character makes the browser refuse
 * it, and the build and a unit test refuse it first.
 */
export const GATE_SCRIPT =
  '(function(d,l){' +
  'if(l.pathname!=="/"||/[?&](role=(?!all(&|$))|studio(=|&|$))/.test(l.search)){' +
  `d.setAttribute("${CLIENT_DRAWS_ATTR}","");` +
  `setTimeout(function(){d.removeAttribute("${CLIENT_DRAWS_ATTR}")},${GATE_REVEAL_AFTER_MS})` +
  '}})(document.documentElement,location)';

/** Hides the ready-made page while the attribute is set. */
export const GATE_STYLE = `html[${CLIENT_DRAWS_ATTR}] #root{display:none}`;

/** The id of the empty mark that stands right after the home page's first section. */
export const FIRST_SCREEN_END_ID = 'first-screen-end';

/**
 * Asks the browser to draw nothing until the first screen has arrived.
 *
 * A browser draws a page while it is still reading it. On a busy machine it stopped reading
 * the home page in the middle of the first section, drew the logo and the small label above
 * the headline, and drew the headline one step later. Nothing is wrong with that for a
 * visitor. But a speed test then records the headline as drawn "late", after everything that
 * had loaded in between, and Lighthouse's simulated slow connection turned that small gap
 * into 3.1 s instead of 1.8 s on about one run in ten.
 *
 * `rel="expect"` with `blocking="render"` holds the first picture until the element with this
 * id is in the page (Chrome and Edge 124 and later). An element counts as there from its
 * opening tag on, so the id belongs to an empty mark after the first section, not to the
 * section itself. Other browsers ignore the line and draw as before. If the mark never
 * comes, the browser draws when the page has ended.
 */
export const WAIT_FOR_FIRST_SCREEN = `<link rel="expect" href="#${FIRST_SCREEN_END_ID}" blocking="render">`;

/**
 * The value that allows `GATE_SCRIPT` in a Content-Security-Policy `script-src`.
 * @returns {string}
 */
export function gateScriptHash() {
  return `'sha256-${crypto.createHash('sha256').update(GATE_SCRIPT, 'utf8').digest('base64')}'`;
}

/**
 * Finds the entry stylesheet link that the build wrote into the page.
 * @param {string} shell the built index.html
 * @returns {{ tag: string, href: string } | null}
 */
export function findEntryStylesheet(shell) {
  const match = /<link\b[^>]*\brel="stylesheet"[^>]*>/i.exec(shell);
  if (!match) return null;
  const href = /\bhref="([^"]+)"/i.exec(match[0]);
  return href && href[1] ? { tag: match[0], href: href[1] } : null;
}

/**
 * Finds the script tag that starts the app.
 * @param {string} shell the built index.html
 * @returns {{ tag: string, src: string } | null}
 */
export function findEntryScript(shell) {
  const match = /<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"[^>]*><\/script>/i.exec(shell);
  return match && match[1] ? { tag: match[0], src: match[1] } : null;
}

/**
 * Finds the files the build asks the browser to fetch ahead for the entry script.
 * @param {string} shell the built index.html
 * @returns {{ tag: string, href: string }[]}
 */
export function findModulePreloads(shell) {
  return [...shell.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*>/gi)].flatMap((found) => {
    const href = /\bhref="([^"]+)"/i.exec(found[0]);
    return href && href[1] ? [{ tag: found[0], href: href[1] }] : [];
  });
}

/**
 * A tiny script for the prerendered home page.
 *
 * That page is already drawn in the HTML. What the visitor waits for is its text, fonts and
 * picture; the app's code only makes the page interactive. So the code is fetched and started
 * as soon as the text has been painted, instead of competing with it for the connection.
 * All of the app's files are then requested together, in parallel.
 *
 * The wait is short and bounded: a background tab (where no paint is coming) and a browser
 * that does not report paints start at once, and a timer starts the app after
 * `START_LATEST_MS` in every other case. When the ready-made page is hidden (see
 * `GATE_SCRIPT`), there is nothing to wait for and the app starts at once.
 *
 * @param {string} entrySrc address of the script that starts the app
 * @param {string[]} preloadHrefs the other files that script needs
 * @returns {string}
 */
export function afterPaintLoader(entrySrc, preloadHrefs) {
  const files = [entrySrc, ...preloadHrefs.filter((href) => href !== entrySrc)];
  return [
    '// Written by scripts/prerender.mjs: fetches and starts the app once the prerendered page has been painted.',
    `const files = ${JSON.stringify(files)};`,
    'let started = false;',
    'const start = () => {',
    '  if (started) return;',
    '  started = true;',
    '  for (const href of files) {',
    '    const link = document.createElement("link");',
    '    link.rel = "modulepreload";',
    '    link.crossOrigin = "";',
    '    link.href = href;',
    '    document.head.appendChild(link);',
    '  }',
    '  import(files[0]);',
    '};',
    'const painted = () => performance.getEntriesByName("first-contentful-paint").length > 0;',
    `const hiddenPage = document.documentElement.hasAttribute("${CLIENT_DRAWS_ATTR}");`,
    'if (hiddenPage || document.visibilityState === "hidden" || typeof PerformanceObserver !== "function" || painted()) {',
    '  start();',
    '} else {',
    '  try {',
    '    new PerformanceObserver((list, observer) => {',
    '      if (painted()) { observer.disconnect(); start(); }',
    '    }).observe({ type: "paint", buffered: true });',
    '  } catch {',
    '    start();',
    '  }',
    `  setTimeout(start, ${START_LATEST_MS});`,
    '}',
    '',
  ].join('\n');
}

/**
 * True when a stylesheet can be copied into the page as it is: every address in it must be
 * absolute, because an address relative to /assets/ would point somewhere else from /.
 * @param {string} css
 * @returns {boolean}
 */
export function canInlineStylesheet(css) {
  const urls = [...css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)].map((found) => found[2] ?? '');
  return !css.includes('</style') && urls.every((url) => /^(\/|data:|https?:)/.test(url));
}

/**
 * Builds the two pages the site serves.
 *
 * - `appHtml`: the page as the build made it, with an empty root. Served for every address
 *   except the home page; the app draws the page in the browser, so its code loads first.
 * - `indexHtml`: the same page with the home page already drawn inside the root and the
 *   styles it needs in the head. Served for the home page only. When `loaderHref` is given,
 *   this page starts the app through that small script (see `afterPaintLoader`) and no
 *   longer lists the app's files in its head. Its head starts with the gate (`GATE_SCRIPT`),
 *   which hides the drawn page when the address asks for something else, and with the line
 *   that holds the first picture until the first screen has arrived (`WAIT_FOR_FIRST_SCREEN`).
 *
 * @param {{ shell: string, html: string, styleTags: string, entryCss: string | null, loaderHref?: string | null }} parts
 * @returns {{ indexHtml: string, appHtml: string, inlinedStylesheet: boolean, startsAfterPaint: boolean }}
 */
export function assemblePages({ shell, html, styleTags, entryCss, loaderHref = null }) {
  if (shell.split(ROOT_TAG).length !== 2) {
    throw new Error(`The built page must contain ${ROOT_TAG} exactly once.`);
  }
  if (!shell.includes('</head>')) {
    throw new Error('The built page has no </head>.');
  }
  if (!/<h1[\s>]/.test(html)) {
    throw new Error('The prerendered home page has no main heading; refusing to write it.');
  }
  const mark = html.indexOf(` id="${FIRST_SCREEN_END_ID}"`);
  if (mark === -1) {
    throw new Error(`The prerendered home page has no element with id="${FIRST_SCREEN_END_ID}"; the first picture would wait for nothing.`);
  }
  if (mark < html.search(/<h1[\s>]/)) {
    throw new Error(`The mark id="${FIRST_SCREEN_END_ID}" comes before the main heading; the first picture would not wait for the headline.`);
  }
  if (/<script[\s>]/i.test(html) || /<script[\s>]/i.test(styleTags)) {
    throw new Error('The prerendered markup contains a script; the page security policy forbids inline scripts.');
  }

  // Function replacers on purpose: the markup may contain "$&" or "$1", which a replacement
  // string would treat as special.
  let page = shell.replace(ROOT_TAG, () => `<div id="root">${html}</div>`);
  page = page.replace('</head>', () => `${styleTags}\n  </head>`);

  // The gate goes first in the head (after the charset line, which must stay within the first
  // bytes of the page), so it has run before the browser reads the body.
  const gate = `<script>${GATE_SCRIPT}</script><style>${GATE_STYLE}</style>${WAIT_FOR_FIRST_SCREEN}`;
  const charset = /<meta\b[^>]*\bcharset=[^>]*>/i.exec(page);
  const anchor = charset ? charset[0] : (/<head\b[^>]*>/i.exec(page) ?? ['<head>'])[0];
  page = page.replace(anchor, () => `${anchor}\n    ${gate}`);

  let inlinedStylesheet = false;
  const link = findEntryStylesheet(shell);
  if (link && entryCss !== null && canInlineStylesheet(entryCss)) {
    page = page.replace(link.tag, () => `<style data-inlined="${link.href}">${entryCss}</style>`);
    inlinedStylesheet = true;
  }

  let startsAfterPaint = false;
  const entry = findEntryScript(shell);
  if (entry && loaderHref) {
    page = page.replace(entry.tag, () => `<script type="module" crossorigin src="${loaderHref}"></script>`);
    for (const preload of findModulePreloads(shell)) {
      page = page.replace(new RegExp(`[ \\t]*${escapeForRegExp(preload.tag)}\\r?\\n?`), '');
    }
    startsAfterPaint = true;
  }
  return { indexHtml: page, appHtml: shell, inlinedStylesheet, startsAfterPaint };
}

/** @param {string} text */
function escapeForRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
