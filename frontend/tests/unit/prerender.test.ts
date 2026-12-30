// @vitest-environment node
/**
 * The build writes the home page, already drawn, into dist/index.html (scripts/prerender.mjs).
 * These tests cover the text handling of that step: what goes into the two pages and into the
 * small script that starts the app on the prerendered page.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import {
  afterPaintLoader,
  assemblePages,
  canInlineStylesheet,
  CLIENT_DRAWS_ATTR,
  FIRST_SCREEN_END_ID,
  findEntryScript,
  findEntryStylesheet,
  findModulePreloads,
  GATE_REVEAL_AFTER_MS,
  GATE_SCRIPT,
  GATE_STYLE,
  gateScriptHash,
  ROOT_TAG,
  START_LATEST_MS,
  WAIT_FOR_FIRST_SCREEN,
} from '../../scripts/prerender-lib.mjs';
import { FIRST_SCREEN_END_ID as APP_FIRST_SCREEN_END_ID } from '../../src/prerender/firstScreen';
import { CLIENT_DRAWS_ATTR as APP_ATTR } from '../../src/prerender/shouldHydrate';

const frontendRoot = path.resolve(import.meta.dirname, '../..');

const SHELL = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Site</title>
    <script type="application/ld+json">{"@type":"Person"}</script>
    <script type="module" crossorigin src="/assets/index-AAAA.js"></script>
    <link rel="modulepreload" crossorigin href="/assets/vendor-react-BBBB.js">
    <link rel="modulepreload" crossorigin href="/assets/vendor-mui-CCCC.js">
    <link rel="stylesheet" crossorigin href="/assets/index-DDDD.css">
  </head>
  <body>
    ${ROOT_TAG}
  </body>
</html>`;
const HTML = '<main><div><h1>I architect production AI systems</h1></div><span id="first-screen-end" hidden=""></span><p>Costs $1 &amp; up: $& $1</p></main>';
const STYLES = '<style data-emotion="css abc">.css-abc{color:red}</style>';
const CSS = '@font-face{font-family:Inter;src:url(/assets/inter.woff2) format("woff2")}body{margin:0}';

describe('finding the parts of the built page', () => {
  it('finds the script that starts the app, not the data block', () => {
    expect(findEntryScript(SHELL)).toEqual({
      tag: '<script type="module" crossorigin src="/assets/index-AAAA.js"></script>',
      src: '/assets/index-AAAA.js',
    });
    expect(findEntryScript('<html><head></head></html>')).toBeNull();
  });

  it('finds the stylesheet and the files fetched ahead', () => {
    expect(findEntryStylesheet(SHELL)?.href).toBe('/assets/index-DDDD.css');
    expect(findModulePreloads(SHELL).map((preload) => preload.href)).toEqual([
      '/assets/vendor-react-BBBB.js',
      '/assets/vendor-mui-CCCC.js',
    ]);
    expect(findEntryStylesheet('<html></html>')).toBeNull();
    expect(findModulePreloads('<html></html>')).toEqual([]);
  });
});

describe('copying the stylesheet into the page', () => {
  it('is allowed when every address in it is absolute', () => {
    expect(canInlineStylesheet(CSS)).toBe(true);
    expect(canInlineStylesheet('a{background:url("data:image/png;base64,AAAA")}')).toBe(true);
    expect(canInlineStylesheet('a{background:url(https://example.com/x.png)}')).toBe(true);
  });

  it('is refused for an address relative to the stylesheet, which would break from another folder', () => {
    expect(canInlineStylesheet('@font-face{src:url(./inter.woff2)}')).toBe(false);
    expect(canInlineStylesheet("a{background:url('img/x.png')}")).toBe(false);
  });

  it('is refused when the text could close the style element early', () => {
    expect(canInlineStylesheet('a{content:"</style><p>"}')).toBe(false);
  });
});

describe('the two pages', () => {
  const pages = assemblePages({ shell: SHELL, html: HTML, styleTags: STYLES, entryCss: CSS, loaderHref: '/assets/after-paint-1234abcd.js' });

  it('app.html is the page exactly as the build made it', () => {
    expect(pages.appHtml).toBe(SHELL);
    expect(pages.appHtml).toContain(ROOT_TAG);
  });

  it('index.html has the home page drawn inside the root, character for character', () => {
    expect(pages.indexHtml).toContain(`<div id="root">${HTML}</div>`);
    // "$&" and "$1" in the markup are kept as written, not treated as replacement patterns.
    expect(pages.indexHtml).toContain('Costs $1 &amp; up: $& $1');
    expect(pages.indexHtml).not.toContain(ROOT_TAG);
  });

  it('index.html carries the styles of that markup, after the site stylesheet', () => {
    const head = pages.indexHtml.slice(0, pages.indexHtml.indexOf('</head>'));
    expect(head).toContain(STYLES);
    expect(head.indexOf('data-inlined')).toBeLessThan(head.indexOf('data-emotion'));
  });

  it('index.html has the site stylesheet copied in, so no extra request holds up the first paint', () => {
    expect(pages.inlinedStylesheet).toBe(true);
    expect(pages.indexHtml).toContain(`<style data-inlined="/assets/index-DDDD.css">${CSS}</style>`);
    expect(pages.indexHtml).not.toContain('rel="stylesheet"');
  });

  it('index.html starts the app through the small script and lists none of the app files itself', () => {
    expect(pages.startsAfterPaint).toBe(true);
    expect(pages.indexHtml).toContain('<script type="module" crossorigin src="/assets/after-paint-1234abcd.js"></script>');
    expect(pages.indexHtml).not.toContain('/assets/index-AAAA.js');
    expect(pages.indexHtml).not.toContain('modulepreload');
    // The data block for search engines stays.
    expect(pages.indexHtml).toContain('<script type="application/ld+json">');
  });

  it('keeps the stylesheet as a link when it cannot be copied in safely', () => {
    const linked = assemblePages({ shell: SHELL, html: HTML, styleTags: STYLES, entryCss: '@font-face{src:url(./x.woff2)}' });
    expect(linked.inlinedStylesheet).toBe(false);
    expect(linked.indexHtml).toContain('<link rel="stylesheet" crossorigin href="/assets/index-DDDD.css">');
  });

  it('without the small script the page starts the app directly, as before', () => {
    const direct = assemblePages({ shell: SHELL, html: HTML, styleTags: STYLES, entryCss: null });
    expect(direct.startsAfterPaint).toBe(false);
    expect(direct.indexHtml).toContain('<script type="module" crossorigin src="/assets/index-AAAA.js"></script>');
    expect(direct.indexHtml).toContain('rel="modulepreload"');
  });

  it.each([
    ['no root element', SHELL.replace(ROOT_TAG, ''), HTML, /exactly once/],
    ['two root elements', SHELL.replace(ROOT_TAG, ROOT_TAG + ROOT_TAG), HTML, /exactly once/],
    ['no head', SHELL.replace('</head>', ''), HTML, /no <\/head>/],
    ['markup without a main heading', SHELL, '<main><p>nothing</p></main>', /no main heading/],
    ['markup without the mark after the first screen', SHELL, '<main><h1>x</h1></main>', /no element with id="first-screen-end"/],
    ['markup with that mark before the main heading', SHELL, '<main><span id="first-screen-end"></span><h1>x</h1></main>', /comes before the main heading/],
    ['markup with a script', SHELL, '<main><h1>x</h1><span id="first-screen-end"></span><script>alert(1)</script></main>', /contains a script/],
  ])('refuses to write a page with %s', (_case, shell, html, message) => {
    expect(() => assemblePages({ shell, html, styleTags: STYLES, entryCss: CSS })).toThrow(message);
  });

  it('refuses styles that carry a script', () => {
    expect(() => assemblePages({ shell: SHELL, html: HTML, styleTags: '<script src="/x.js"></script>', entryCss: CSS })).toThrow(/contains a script/);
  });
});

describe('the small script that starts the app on the prerendered page', () => {
  const ENTRY = '/assets/index-AAAA.js';
  const DEPS = ['/assets/vendor-react-BBBB.js', '/assets/vendor-mui-CCCC.js'];
  const code = afterPaintLoader(ENTRY, [...DEPS, ENTRY]);

  /** Runs the script in a made-up page and reports what it did. */
  function run(page: { hidden?: boolean; alreadyPainted?: boolean; hasObserver?: boolean; observerThrows?: boolean; hiddenByGate?: boolean }) {
    const preloads: string[] = [];
    const imports: string[] = [];
    const timers: { fn: () => void; ms: number }[] = [];
    let report: (() => void) | null = null;
    let painted = page.alreadyPainted === true;
    let disconnected = false;
    class Observer {
      constructor(private readonly callback: (list: unknown, observer: Observer) => void) {}
      observe(): void {
        if (page.observerThrows) throw new Error('not supported');
        report = () => this.callback({}, this);
      }
      disconnect(): void {
        disconnected = true;
      }
    }
    const context = vm.createContext({
      document: {
        visibilityState: page.hidden ? 'hidden' : 'visible',
        documentElement: { hasAttribute: (name: string) => page.hiddenByGate === true && name === CLIENT_DRAWS_ATTR },
        createElement: () => ({}) as Record<string, string>,
        head: { appendChild: (link: { rel: string; href: string; crossOrigin: string }) => preloads.push(`${link.rel}:${link.href}:${link.crossOrigin}`) },
      },
      performance: { getEntriesByName: () => (painted ? [{}] : []) },
      PerformanceObserver: page.hasObserver === false ? undefined : Observer,
      setTimeout: (fn: () => void, ms: number) => timers.push({ fn, ms }),
    });
    // `import(...)` cannot run inside this sandbox, so it is swapped for a recorder.
    vm.runInContext(code.replace('import(files[0])', 'importApp(files[0])'), Object.assign(context, { importApp: (href: string) => imports.push(href) }));
    return {
      preloads,
      imports,
      timers,
      paint: () => {
        painted = true;
        report?.();
      },
      reportWithoutPaint: () => report?.(),
      wasDisconnected: () => disconnected,
    };
  }

  it('does nothing until the page text has been painted, then fetches every file at once and starts the app', () => {
    const page = run({});
    expect(page.imports).toEqual([]);
    expect(page.preloads).toEqual([]);

    page.reportWithoutPaint();
    expect(page.imports).toEqual([]);

    page.paint();
    expect(page.preloads).toEqual([ENTRY, ...DEPS].map((href) => `modulepreload:${href}:`));
    expect(page.imports).toEqual([ENTRY]);
    expect(page.wasDisconnected()).toBe(true);
  });

  it('starts only once, also when the timer fires after the paint', () => {
    const page = run({});
    page.paint();
    for (const timer of page.timers) timer.fn();
    expect(page.imports).toEqual([ENTRY]);
    expect(page.preloads).toHaveLength(3);
  });

  it(`starts after ${START_LATEST_MS} ms at the latest when no paint is reported`, () => {
    const page = run({});
    expect(page.timers.map((timer) => timer.ms)).toEqual([START_LATEST_MS]);
    page.timers[0]?.fn();
    expect(page.imports).toEqual([ENTRY]);
  });

  it.each([
    ['in a background tab, where no paint is coming', { hidden: true }],
    ['when the text is already painted', { alreadyPainted: true }],
    ['in a browser that does not report paints', { hasObserver: false }],
    ['in a browser that refuses this kind of report', { observerThrows: true }],
    ['when the gate has hidden the ready-made page, so no paint is coming', { hiddenByGate: true }],
  ])('starts at once %s', (_case, page) => {
    expect(run(page).imports).toEqual([ENTRY]);
  });

  it('lists the entry file first and never twice', () => {
    expect(code).toContain(`const files = ${JSON.stringify([ENTRY, ...DEPS])};`);
  });

  it('is plain code: no markup, nothing that the page security policy would block', () => {
    expect(code).not.toMatch(/<script|eval\(|new Function|innerHTML|document\.write/);
  });
});

describe('the gate: the one inline script of the site', () => {
  /** Runs the gate at a made-up address and reports what it did to <html>. */
  function runGate(pathname: string, search: string) {
    const attributes = new Set<string>();
    const timers: { fn: () => void; ms: number }[] = [];
    vm.runInNewContext(GATE_SCRIPT, {
      document: {
        documentElement: {
          setAttribute: (name: string) => attributes.add(name),
          removeAttribute: (name: string) => attributes.delete(name),
        },
      },
      location: { pathname, search },
      setTimeout: (fn: () => void, ms: number) => timers.push({ fn, ms }),
    });
    return { hidden: () => attributes.has(CLIENT_DRAWS_ATTR), timers };
  }

  it.each([
    ['/', ''],
    ['/', '?utm_source=resume'],
    ['/', '?role=all'],
    ['/', '?role=all&utm_source=resume'],
    ['/', '?xrole=fde'],
    ['/', '?studious=1'],
  ])('leaves the ready-made home page visible at %s%s', (pathname, search) => {
    const gate = runGate(pathname, search);
    expect(gate.hidden()).toBe(false);
    expect(gate.timers).toEqual([]);
  });

  it.each([
    ['/', '?role=fde', 'a role link'],
    ['/', '?utm_source=resume&role=mern', 'a role link with other values before it'],
    ['/', '?role=', 'a role link with no value'],
    ['/', '?role=allround', 'a value that only starts like the general view'],
    ['/', '?studio', 'the developer switch'],
    ['/', '?studio=1&x=2', 'the developer switch with a value'],
    ['/systems', '', 'another page, should a server ever send this file for it'],
    ['/index.html', '', 'the file asked for by its name'],
  ])('hides it at %s%s (%s)', (pathname, search) => {
    expect(runGate(pathname, search).hidden()).toBe(true);
  });

  it(`shows the ready-made page after all if the app has not taken over in ${GATE_REVEAL_AFTER_MS / 1000} seconds`, () => {
    const gate = runGate('/', '?role=fde');
    expect(gate.timers.map((timer) => timer.ms)).toEqual([GATE_REVEAL_AFTER_MS]);
    expect(GATE_REVEAL_AFTER_MS).toBeGreaterThanOrEqual(5000);
    gate.timers[0]?.fn();
    expect(gate.hidden()).toBe(false);
  });

  it('does nothing else: no network, no storage, no markup, no code from text', () => {
    expect(GATE_SCRIPT).not.toMatch(/fetch|XMLHttpRequest|import|cookie|Storage|innerHTML|document\.write|eval|Function\(|src=|href/);
    expect(GATE_SCRIPT.length).toBeLessThan(300);
    // It must not be able to end its own <script> element early.
    expect(GATE_SCRIPT).not.toContain('</');
  });

  it('uses the same attribute name as the app and the style that hides the page', () => {
    expect(CLIENT_DRAWS_ATTR).toBe(APP_ATTR);
    expect(GATE_SCRIPT).toContain(`setAttribute("${APP_ATTR}"`);
    expect(GATE_STYLE).toBe(`html[${APP_ATTR}] #root{display:none}`);
  });

  it('the page security policy lists exactly this script by its hash, and no other', () => {
    const expected = `'sha256-${crypto.createHash('sha256').update(GATE_SCRIPT, 'utf8').digest('base64')}'`;
    expect(gateScriptHash()).toBe(expected);
    const headers = JSON.parse(fs.readFileSync(path.join(frontendRoot, 'security-headers.json'), 'utf8')) as Record<string, string>;
    const scriptSrc = /script-src ([^;]+)/.exec(headers['Content-Security-Policy'] ?? '')?.[1]?.split(/\s+/) ?? [];
    expect(scriptSrc.filter((source) => source.startsWith("'sha"))).toEqual([expected]);
  });

  it('the build stops when the policy does not allow the script', () => {
    const step = fs.readFileSync(path.join(frontendRoot, 'scripts/prerender.mjs'), 'utf8');
    expect(step).toContain('if (!policy.includes(gateScriptHash()))');
    expect(step).toContain('throw new Error(');
  });
});

describe('the gate inside the prerendered page', () => {
  const pages = assemblePages({ shell: SHELL, html: HTML, styleTags: STYLES, entryCss: CSS, loaderHref: '/assets/after-paint-1234abcd.js' });
  const head = pages.indexHtml.slice(0, pages.indexHtml.indexOf('</head>'));

  it('is the first thing in the head after the charset line, before any style', () => {
    expect(head).toContain(`<meta charset="UTF-8" />\n    <script>${GATE_SCRIPT}</script><style>${GATE_STYLE}</style>`);
    expect(head.indexOf(GATE_SCRIPT)).toBeLessThan(head.indexOf('data-inlined'));
    expect(head.indexOf(GATE_SCRIPT)).toBeLessThan(head.indexOf('data-emotion'));
  });

  it('is the only inline code in the page: one gate, one data block, one script file', () => {
    const scripts = [...pages.indexHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].map((found) => ({ attrs: found[1] ?? '', body: found[2] ?? '' }));
    const inlineCode = scripts.filter((script) => script.body.trim() !== '' && !script.attrs.includes('application/ld+json'));
    expect(inlineCode).toEqual([{ attrs: '', body: GATE_SCRIPT }]);
    expect(scripts.filter((script) => script.attrs.includes('src='))).toHaveLength(1);
  });

  it('is not in the empty page, which has nothing to hide', () => {
    expect(pages.appHtml).not.toContain(GATE_SCRIPT);
    expect(pages.appHtml).not.toContain(CLIENT_DRAWS_ATTR);
  });

  it('still goes in when the page has no charset line', () => {
    const plain = assemblePages({ shell: SHELL.replace('    <meta charset="UTF-8" />\n', ''), html: HTML, styleTags: STYLES, entryCss: CSS });
    expect(plain.indexHtml).toContain(`<head>\n    <script>${GATE_SCRIPT}</script>`);
  });
});

describe('holding the first picture until the first screen has arrived', () => {
  const pages = assemblePages({ shell: SHELL, html: HTML, styleTags: STYLES, entryCss: CSS, loaderHref: '/assets/after-paint-1234abcd.js' });
  const head = pages.indexHtml.slice(0, pages.indexHtml.indexOf('</head>'));

  it('the ready-made page asks the browser to wait for the mark after its first section, right after the gate', () => {
    expect(head).toContain(`<style>${GATE_STYLE}</style>${WAIT_FOR_FIRST_SCREEN}`);
    expect(head.split(WAIT_FOR_FIRST_SCREEN)).toHaveLength(2);
  });

  it('is one plain line: it fetches no file and runs no code', () => {
    expect(WAIT_FOR_FIRST_SCREEN).toBe('<link rel="expect" href="#first-screen-end" blocking="render">');
  });

  it('names the id the app gives that mark', () => {
    expect(FIRST_SCREEN_END_ID).toBe(APP_FIRST_SCREEN_END_ID);
    const homePage = fs.readFileSync(path.join(frontendRoot, 'src/features/portfolio/HomePage.tsx'), 'utf8');
    expect(homePage).toContain('<span id={FIRST_SCREEN_END_ID} hidden />');
  });

  it('is not in the empty page: the app draws that page itself, in one go', () => {
    expect(pages.appHtml).not.toContain('rel="expect"');
  });
});
