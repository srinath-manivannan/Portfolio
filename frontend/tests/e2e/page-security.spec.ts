import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { startHeroStage } from './helpers';

const sharedHeaders = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '../../security-headers.json'), 'utf8'),
) as Record<string, string>;

const ROUTES = [
  '/',
  '/labs/search',
  '/labs/rag',
  '/labs/voice',
  '/labs/extract',
  '/labs/warehouse',
  '/systems',
  '/experience',
  '/security',
  '/metrics',
  '/contact',
  '/admin/login',
];

interface Violation {
  directive: string;
  blocked: string;
}

/** Records every Content-Security-Policy violation the browser reports on any page of this tab. */
async function recordViolations(page: Page): Promise<() => Promise<Violation[]>> {
  await page.addInitScript(() => {
    const store: { directive: string; blocked: string }[] = [];
    (window as unknown as { __cspViolations: typeof store }).__cspViolations = store;
    document.addEventListener('securitypolicyviolation', (event) => {
      store.push({ directive: event.effectiveDirective, blocked: event.blockedURI });
    });
  });
  return () =>
    page.evaluate(
      () => (window as unknown as { __cspViolations: Violation[] }).__cspViolations ?? [],
    );
}

test.describe('Page security headers', () => {
  test('the page response carries every header in security-headers.json', async ({ request }) => {
    const res = await request.get('/');
    expect(res.status()).toBe(200);
    const headers = res.headers();
    for (const [name, value] of Object.entries(sharedHeaders)) {
      expect(headers[name.toLowerCase()], name).toBe(value);
    }
  });

  test('no page breaks the Content-Security-Policy, including the 3D stage', async ({ page }) => {
    const consoleCsp: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('Content Security Policy')) consoleCsp.push(msg.text());
    });
    const readViolations = await recordViolations(page);

    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#root')).not.toBeEmpty();
      await page.waitForLoadState('networkidle');
      if (route === '/') {
        // Loads the 3D model, its WebAssembly decoder and the textures it keeps as blob: URLs.
        await startHeroStage(page);
        await page.waitForTimeout(1500);
      }
      if (route === '/contact') {
        // Runs the form rules. The validation library must not try eval() to speed itself up.
        await page.getByRole('button', { name: 'Send message' }).click();
        await expect(page.getByRole('alert')).toContainText('Please enter your name.');
      }
      expect(await readViolations(), `violations on ${route}`).toEqual([]);
    }
    expect(consoleCsp).toEqual([]);
  });

  test('the policy is enforced: an injected inline script does not run', async ({ page }) => {
    const readViolations = await recordViolations(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const ran = await page.evaluate(() => {
      const marker = window as unknown as { __injectedRan?: boolean };
      const script = document.createElement('script');
      script.textContent = 'window.__injectedRan = true;';
      document.head.appendChild(script);
      return marker.__injectedRan === true;
    });
    expect(ran).toBe(false);
    const violations = await readViolations();
    expect(violations.some((v) => v.directive.startsWith('script-src'))).toBe(true);
  });

  test('a full visit leaves nothing in browser storage', async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#root')).not.toBeEmpty();
      await page.waitForLoadState('networkidle');
    }
    // Use the site the way a visitor does: switch the theme, pick a role, run a demo.
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /switch to (dark|light) mode/i }).first().click();
    await page.getByText('Forward Deployed (FDE)').first().click();
    await page.goto('/labs/search', { waitUntil: 'networkidle' });
    await page.getByText('Tamil · ₹35k Laptop').click();
    await expect(page.getByText('lang: ta')).toBeVisible({ timeout: 8000 });

    const kept = await page.evaluate(async () => ({
      localStorageKeys: window.localStorage.length,
      sessionStorageKeys: window.sessionStorage.length,
      cookies: document.cookie,
      databases: (await window.indexedDB.databases()).map((db) => db.name),
      caches: await window.caches.keys(),
    }));
    expect(kept).toEqual({
      localStorageKeys: 0,
      sessionStorageKeys: 0,
      cookies: '',
      databases: [],
      caches: [],
    });
  });
});

test.describe('Pages and addresses', () => {
  test('an unknown address shows "page not found", is marked noindex, and offers a way back', async ({ page }) => {
    await page.goto('/no/such/page', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1, name: 'This page does not exist' })).toBeVisible();
    await expect(page).toHaveTitle('Page not found · Srinath Manivannan');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await page.getByRole('link', { name: 'Home' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  });

  test('every public page has one main heading, its own title and its own canonical address', async ({ page }) => {
    const seenTitles = new Set<string>();
    for (const route of ROUTES.filter((path) => !path.startsWith('/admin'))) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toHaveCount(1);
      seenTitles.add(await page.title());
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical, route).toBe(`https://srinath-portfolio-jet.vercel.app${route === '/' ? '/' : route}`);
    }
    expect(seenTitles.size).toBe(ROUTES.filter((path) => !path.startsWith('/admin')).length);
  });
});

test.describe('Security page', () => {
  test('the live header check agrees with the repository list', async ({ page }) => {
    await page.goto('/security', { waitUntil: 'networkidle' });
    const total = Object.keys(sharedHeaders).length;
    await expect(page.getByTestId('live-headers-result')).toHaveText(`${total} of ${total} match`);
    const headerCard = page.locator('section[aria-labelledby="live-headers"]');
    for (const name of Object.keys(sharedHeaders)) {
      await expect(headerCard.getByText(name, { exact: true })).toBeVisible();
    }
    await expect(headerCard.getByText('matches', { exact: true })).toHaveCount(total);
    const storageCard = page.locator('section[aria-labelledby="live-storage"]');
    await expect(storageCard.getByText('localStorage keys')).toBeVisible();
    await expect(storageCard.locator('dd')).toHaveText(['0', '0', '0']);
  });

  test('a visitor sends three bad requests and the API refuses each one', async ({ page }) => {
    await page.goto('/security', { waitUntil: 'networkidle' });
    await expect(page.getByText('answering', { exact: true })).toBeVisible({ timeout: 10_000 });

    await page.getByTestId('probe-unknown-field').click();
    await expect(page.getByTestId('probe-result-unknown-field')).toContainText(
      'HTTP 422 · VALIDATION_ERROR. Refused, as it should be.',
    );
    await page.getByTestId('probe-too-large').click();
    await expect(page.getByTestId('probe-result-too-large')).toContainText(
      'HTTP 413 · PAYLOAD_TOO_LARGE. Refused, as it should be.',
    );
    await page.getByTestId('probe-no-session').click();
    await expect(page.getByTestId('probe-result-no-session')).toContainText(
      'HTTP 401 · UNAUTHORIZED. Refused, as it should be.',
    );
  });

  test('every rule in the list links to its rule file and its test file', async ({ page }) => {
    await page.goto('/security', { waitUntil: 'networkidle' });
    const rows = page.locator('[data-testid^="check-"]');
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(25);
    await expect(page.getByRole('heading', { name: `${count} rules, each with its test` })).toBeVisible();
    const links = await rows.locator('a').evaluateAll((anchors) =>
      anchors.map((a) => ({ href: a.getAttribute('href') ?? '', rel: a.getAttribute('rel') ?? '' })),
    );
    expect(links).toHaveLength(count * 2);
    for (const link of links) {
      expect(link.href).toMatch(/^https:\/\/github\.com\/srinath-manivannan\/Portfolio\/blob\/[0-9a-z]+\//);
      expect(link.rel).toContain('noopener');
    }
  });
});
