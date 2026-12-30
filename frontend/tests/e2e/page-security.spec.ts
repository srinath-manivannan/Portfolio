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
        await page.getByRole('button', { name: 'Send Inquiry' }).click();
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
});
