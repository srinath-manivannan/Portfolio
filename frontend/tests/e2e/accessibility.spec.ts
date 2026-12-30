import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './fixtures';
import { appReady, switchToDarkMode } from './helpers';

/**
 * Runs the axe-core rule set for WCAG 2.0, 2.1 and 2.2 levels A and AA on every page, in light
 * mode, dark mode and at phone width, and on the dialogs. A rule the engine can only partly
 * check (for example text on a gradient) is listed by axe as "incomplete", not as a failure;
 * the colour pairs of the theme are checked separately in src/shared/theme/themeContrast.test.ts.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const ROUTES = [
  '/',
  '/labs/search',
  '/labs/rag',
  '/labs/voice',
  '/labs/warehouse',
  '/labs/extract',
  '/systems',
  '/experience',
  '/metrics',
  '/security',
  '/contact',
  '/admin/login',
  '/this-page-does-not-exist',
];

/** Scrolls through the page so content that fades in on scroll is fully shown, then goes back up. */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.8);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 90));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(700);
}

interface Finding {
  rule: string;
  impact: string | null | undefined;
  nodes: string[];
}

async function violations(page: Page): Promise<Finding[]> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  return results.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.slice(0, 4).map((node) => `${node.target.join(' ')} :: ${node.failureSummary ?? ''}`.slice(0, 260)),
  }));
}

for (const mode of ['light', 'dark'] as const) {
  test.describe(`Accessibility, laptop, ${mode} mode`, () => {
    for (const route of ROUTES) {
      test(`${route} has no WCAG A or AA violation`, async ({ page }) => {
        await page.goto(route);
        if (mode === 'dark') await switchToDarkMode(page);
        await settle(page);
        expect(await violations(page)).toEqual([]);
      });
    }
  });
}

test.describe('Accessibility, phone width', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  for (const route of ROUTES) {
    test(`${route} has no WCAG A or AA violation`, async ({ page }) => {
      await page.goto(route);
      await settle(page);
      expect(await violations(page)).toEqual([]);
    });
  }

  test('the open navigation menu has no violation', async ({ page }) => {
    await page.goto('/metrics');
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Navigation menu' })).toBeVisible();
    await page.waitForTimeout(400);
    expect(await violations(page)).toEqual([]);
  });
});

// The two pages with 3D look different on a weak device: a still picture or the 2D plan, and
// a button to start 3D. Every other page is the same on every device.
test.describe('Accessibility on a weak device, where a still picture stands in for 3D', () => {
  test.use({ deviceClass: 'weak' });
  const PAGES_WITH_3D = ['/', '/labs/warehouse'];

  for (const route of PAGES_WITH_3D) {
    test(`${route} has no WCAG A or AA violation on a laptop`, async ({ page }) => {
      await page.goto(route);
      await appReady(page);
      await settle(page);
      await expect(page.locator('canvas')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'View in 3D' })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });

    test(`${route} has no WCAG A or AA violation on a laptop in dark mode`, async ({ page }) => {
      await page.goto(route);
      await switchToDarkMode(page);
      await settle(page);
      expect(await violations(page)).toEqual([]);
    });
  }

  test.describe('at phone width', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    for (const route of PAGES_WITH_3D) {
      test(`${route} has no WCAG A or AA violation`, async ({ page }) => {
        await page.goto(route);
        await appReady(page);
        await settle(page);
        await expect(page.locator('canvas')).toHaveCount(0);
        expect(await violations(page)).toEqual([]);
      });
    }
  });
});

test.describe('Accessibility, dialogs and results', () => {
  test('the site search dialog has no violation', async ({ page }) => {
    await page.goto('/');
    await appReady(page);
    await page.getByRole('button', { name: /Open the site search/ }).click();
    await expect(page.getByRole('dialog', { name: 'Search this site' })).toBeVisible();
    await page.waitForTimeout(400);
    expect(await violations(page)).toEqual([]);
  });

  test('the QR label dialog and a fit-check result have no violation', async ({ page }) => {
    await page.goto('/labs/warehouse');
    await page.getByRole('button', { name: 'Compute Optimal Rack' }).click();
    await expect(page.getByText(/^Best fit: /)).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.getByRole('button', { name: 'Generate QR Bin Label' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(400);
    expect(await violations(page)).toEqual([]);
  });

  test('a voice turn with its tool-call trace has no violation', async ({ page }) => {
    await page.goto('/labs/voice');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Tool-call trace')).toBeVisible({ timeout: 15_000 });
    expect(await violations(page)).toEqual([]);
  });

  test('the extract and ticket results have no violation', async ({ page }) => {
    await page.goto('/labs/extract');
    await page.getByRole('button', { name: 'Extract Structured Fields' }).click();
    await page.getByRole('button', { name: 'Classify & Route Ticket' }).click();
    await expect(page.getByText(/KEYWORDS THE RULES MATCHED/)).toBeVisible({ timeout: 15_000 });
    await settle(page);
    expect(await violations(page)).toEqual([]);
  });

  test('the three refusal results on the Security page have no violation', async ({ page }) => {
    await page.goto('/security');
    await expect(page.getByText('answering', { exact: true })).toBeVisible({ timeout: 10_000 });
    for (const id of ['unknown-field', 'too-large', 'no-session']) {
      await page.getByTestId(`probe-${id}`).click();
      await expect(page.getByTestId(`probe-result-${id}`)).toContainText('Refused, as it should be.', { timeout: 15_000 });
    }
    await settle(page);
    expect(await violations(page)).toEqual([]);
  });
});
