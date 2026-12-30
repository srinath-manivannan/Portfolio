import crypto from 'node:crypto';
import { expect, test, type Page } from './fixtures';
import { watchForProblems } from './helpers';

/**
 * The home page is drawn to HTML when the site is built, so a visitor sees it before any
 * script has loaded. These tests check that HTML, that the app attaches to it cleanly, and
 * that every other address still gets the empty page.
 */

test.describe('Home page with scripts switched off', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the headline, the navigation, the projects and the footer', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('I architect production AI systems');
    await expect(page.getByRole('link', { name: 'Try the live demos' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Systems I designed and built' })).toBeVisible();
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'GitHub' })).toBeVisible();
    // The still picture of the hero is there, with its own size, so nothing jumps when it loads.
    const poster = page.locator('img[src="/avatars/srinath-3d-poster.webp"]');
    await expect(poster).toHaveAttribute('width', '520');
    // Every section is visible without the scroll effect that scripts add.
    await expect(page.locator('.reveal[data-revealed="false"]')).toHaveCount(0);
  });

  test('its links are real addresses that work without scripts', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Try the live demos' })).toHaveAttribute('href', '/labs/search');
    const resume = page.getByRole('link', { name: 'Download resume' });
    await expect(resume).toHaveAttribute('href', '/Srinath-Manivannan-Resume.pdf');
  });
});

test.describe('The two pages the servers send', () => {
  test('the home page arrives drawn, every other address arrives empty', async ({ request }) => {
    const home = await (await request.get('/')).text();
    expect(home).toMatch(/<h1[\s>]/);
    expect(home).toContain('I architect production AI');

    for (const address of ['/systems', '/labs/search', '/contact', '/admin/login', '/no-such-page']) {
      const body = await (await request.get(address)).text();
      expect(body, address).toContain('<div id="root"></div>');
      expect(body, address).not.toMatch(/<h1[\s>]/);
    }
  });

  test('the home page holds one inline script, the one the policy names, and starts the app through one small file', async ({ request }) => {
    const response = await request.get('/');
    const home = await response.text();
    const scripts = [...home.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
      .map((found) => ({ attrs: found[1] ?? '', body: found[2] ?? '' }))
      // The data block for search engines is not code and is never run.
      .filter((script) => !script.attrs.includes('application/ld+json'));

    // Exactly two: the one-line gate, written into the page, and one module script from this site.
    expect(scripts).toHaveLength(2);
    const inline = scripts.filter((script) => script.body.trim() !== '');
    expect(inline).toHaveLength(1);
    // The header sent with this very page allows that text by its hash, and no other inline code.
    const hash = `'sha256-${crypto.createHash('sha256').update(inline[0]?.body ?? '', 'utf8').digest('base64')}'`;
    const scriptSrc = /script-src ([^;]+)/.exec(response.headers()['content-security-policy'] ?? '')?.[1] ?? '';
    expect(scriptSrc.split(/\s+/).filter((source) => source.startsWith("'sha"))).toEqual([hash]);
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    // The gate comes before the body, so it has run before anything is drawn.
    expect(home.indexOf(inline[0]?.body ?? 'missing')).toBeLessThan(home.indexOf('<body'));

    expect(home).toMatch(/<script type="module" crossorigin src="\/assets\/after-paint-[0-9a-f]{8}\.js"><\/script>/);
    // The app's files are not listed in the page: they are requested after the first paint.
    expect(home).not.toContain('rel="modulepreload"');
    // The site stylesheet is part of the page, so no extra request holds up the first paint.
    expect(home).not.toContain('rel="stylesheet"');
  });

  test('other pages load the app directly, with its files requested up front', async ({ request }) => {
    const shell = await (await request.get('/systems')).text();
    expect(shell).toMatch(/<script type="module" crossorigin src="\/assets\/index-[\w-]+\.js"><\/script>/);
    expect(shell).toContain('rel="modulepreload"');
    expect(shell).not.toContain('after-paint-');
  });
});

for (const [name, options] of [
  ['a laptop', { viewport: { width: 1440, height: 900 } }],
  ['a phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ['a visitor who asked for less motion', { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' as const }],
] as const) {
  test.describe(`Attaching the app to the prerendered home page on ${name}`, () => {
    test.use(options);

    test('reports no error or warning, keeps the first-painted heading and becomes interactive', async ({ page }) => {
      const problems = watchForProblems(page);

      await page.goto('/', { waitUntil: 'domcontentloaded' });
      // Mark the heading that came with the HTML. If React replaced it, the mark would be gone.
      await page.locator('h1').evaluate((heading) => heading.setAttribute('data-from-html', 'yes'));
      await page.waitForLoadState('networkidle');

      // Interactive: the colour mode button works. A click that lands before the app has
      // attached does nothing, so it is repeated until the button has switched.
      await expect(async () => {
        const toDark = page.getByRole('button', { name: 'Switch to dark mode' });
        if (await toDark.isVisible()) await toDark.click();
        await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible({ timeout: 1_000 });
      }).toPass({ timeout: 15_000 });

      // React attached to the heading that came with the HTML instead of drawing a new one.
      await expect(page.locator('h1')).toHaveAttribute('data-from-html', 'yes');
      await expect(page.locator('h1')).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.hasAttribute('data-client-draws'))).toBe(false);
      expect(problems).toEqual([]);
    });
  });
}

const GENERAL_HEADLINE = 'I architect production AI systems';
const FDE_HEADLINE = 'Turning ambiguous enterprise workflows';

/** Records, once per frame, the main heading a visitor can really see (not one in a hidden page). */
async function recordHeadingsSeen(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __headingsSeen: string[] }).__headingsSeen = seen;
    const sample = (): void => {
      const root = document.getElementById('root');
      const heading = root?.querySelector('h1');
      if (root && heading && getComputedStyle(root).display !== 'none') {
        const text = (heading.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (seen[seen.length - 1] !== text) seen.push(text);
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  return () => page.evaluate(() => (window as unknown as { __headingsSeen: string[] }).__headingsSeen);
}

test.describe('A role link (the link a recruiter gets)', () => {
  for (const [name, options] of [
    ['a laptop', { viewport: { width: 1440, height: 900 } }],
    ['a phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
  ] as const) {
    test.describe(`on ${name}`, () => {
      test.use(options);

      test('opens straight in that role: the general headline is never shown, not even for one frame', async ({ page }) => {
        const problems = watchForProblems(page);
        const headingsSeen = await recordHeadingsSeen(page);

        await page.goto('/?role=fde');
        await expect(page.getByRole('heading', { level: 1 })).toContainText(FDE_HEADLINE, { timeout: 15_000 });
        await page.waitForLoadState('networkidle');

        const seen = await headingsSeen();
        expect(seen.length).toBeGreaterThan(0);
        for (const heading of seen) expect(heading).toContain(FDE_HEADLINE);

        // The rest of the page is in that role too, and the address still names it.
        await expect(page.getByText('PRODUCTION SYSTEMS · ORDERED FOR FORWARD DEPLOYED (FDE)')).toBeVisible();
        await expect(page.getByRole('button', { name: 'Forward Deployed (FDE)', pressed: true })).toBeVisible();
        await expect(page).toHaveURL(/[?&]role=fde/);
        // The app has taken over: the gate's mark is gone and the page is shown.
        expect(await page.evaluate(() => document.documentElement.hasAttribute('data-client-draws'))).toBe(false);
        await expect(page.locator('h1')).toHaveCount(1);
        expect(problems).toEqual([]);
      });
    });
  }

  test('the plain address and "?role=all" show the ready-made page at once; a role link keeps it hidden until the app is there', async ({ page }) => {
    // Hold back every script file, so only the HTML and the one-line gate decide what is shown.
    await page.route(/\/assets\/.*\.js$/, (route) => route.abort());

    for (const address of ['/', '/?role=all', '/?utm_source=resume']) {
      await page.goto(address, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1'), address).toBeVisible();
      await expect(page.locator('h1'), address).toContainText(GENERAL_HEADLINE);
    }
    for (const address of ['/?role=fde', '/?utm_source=resume&role=mern', '/?studio']) {
      await page.goto(address, { waitUntil: 'domcontentloaded' });
      expect(await page.evaluate(() => document.documentElement.hasAttribute('data-client-draws')), address).toBe(true);
      await expect(page.locator('#root'), address).toBeHidden();
    }
  });

  test('if the app never arrives, the ready-made home page is shown after 8 seconds instead of a blank page', async ({ page }) => {
    await page.route(/\/assets\/.*\.js$/, (route) => route.abort());
    await page.goto('/?role=fde', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#root')).toBeHidden();
    await expect(page.locator('h1')).toBeVisible({ timeout: 12_000 });
    await expect(page.locator('h1')).toContainText(GENERAL_HEADLINE);
  });

  test('should the gate ever not run, the page still ends in the right role (after showing the general one first)', async ({ page }) => {
    const problems = watchForProblems(page);
    // Send the same page without its gate line, as an old cached copy or a stripping proxy might.
    await page.route(/\/\?role=fde$/, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/<script>\(function\(d,l\)[\s\S]*?<\/script>/, '');
      await route.fulfill({ response, body });
    });
    const headingsSeen = await recordHeadingsSeen(page);

    await page.goto('/?role=fde');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(FDE_HEADLINE, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Forward Deployed (FDE)', pressed: true })).toBeVisible();
    // This is the flash the gate exists to prevent; the test above proves it does not happen with the gate.
    const seen = await headingsSeen();
    expect(seen[0]).toContain(GENERAL_HEADLINE);
    expect(seen[seen.length - 1]).toContain(FDE_HEADLINE);
    expect(problems).toEqual([]);
  });

  test.describe('with scripts switched off', () => {
    test.use({ javaScriptEnabled: false });

    test('shows the general home page, readable, because nothing can hide it or draw another', async ({ page }) => {
      await page.goto('/?role=fde');
      await expect(page.getByRole('heading', { level: 1 })).toContainText(GENERAL_HEADLINE);
      await expect(page.locator('#root')).toBeVisible();
    });
  });
});

test.describe('Moving around after the ready-made page', () => {
  test('picking a role on the ready-made page reorders it and writes the role into the address', async ({ page }) => {
    await page.goto('/');
    await expect(async () => {
      await page.getByRole('button', { name: 'Forward Deployed (FDE)' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toContainText(FDE_HEADLINE, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await expect(page).toHaveURL(/[?&]role=fde/);
  });

  test('going from the home page to another page and back keeps one heading per page', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Primary navigation' });
    // A click before the app has attached is a normal link: the browser loads that page itself.
    await nav.getByRole('link', { name: 'Metrics' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Every number on this site', { timeout: 15_000 });
    await nav.getByRole('link', { name: 'Overview' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(GENERAL_HEADLINE, { timeout: 15_000 });
    await expect(page.locator('h1')).toHaveCount(1);
  });
});
