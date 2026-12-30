import { expect, test, type Page } from '@playwright/test';

/**
 * Phone layout: nothing may be wider than the screen, and the parts that were cut off on a
 * phone before (architecture diagrams, metrics tables, footer links) must stay readable.
 */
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
];

/** Elements that stick out to the right of the screen, not counting strips that scroll sideways by design. */
async function stickingOut(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const screenWidth = document.documentElement.clientWidth;
    // True for content inside a strip that scrolls sideways, and for content kept in the page
    // for screen readers only (clipped to a 1 px box, so it is never seen).
    const insideScroller = (element: Element): boolean => {
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (/(auto|scroll)/.test(style.overflowX)) return true;
        if (style.overflowX === 'hidden' && parent.getBoundingClientRect().width <= 1) return true;
      }
      return false;
    };
    const found: string[] = [];
    for (const element of document.querySelectorAll('body *')) {
      const box = element.getBoundingClientRect();
      if (box.width > 0 && box.right > screenWidth + 0.5 && box.left < screenWidth && !insideScroller(element)) {
        found.push(`${element.tagName.toLowerCase()} "${(element.textContent ?? '').trim().slice(0, 40)}" right=${Math.round(box.right)}`);
      }
    }
    return found.slice(0, 5);
  });
}

for (const width of [360, 390]) {
  test(`no page is wider than a ${width} px phone screen`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: 800 });
    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: 'networkidle' });
      await page.waitForTimeout(300);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra, `${route} scrolls sideways by ${extra} px`).toBeLessThanOrEqual(1);
      expect(await stickingOut(page), `${route} has parts wider than the screen`).toEqual([]);
    }
  });
}

test.describe('Phone layout of the parts that used to be cut off', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('architecture diagrams run top to bottom, fit the screen and keep readable text', async ({ page }) => {
    await page.goto('/systems', { waitUntil: 'networkidle' });
    const diagrams = page.locator('svg[role="img"][data-layout]');
    const count = await diagrams.count();
    expect(count).toBeGreaterThanOrEqual(6);
    for (let index = 0; index < count; index += 1) {
      const diagram = diagrams.nth(index);
      await expect(diagram).toHaveAttribute('data-layout', 'vertical');
      const shown = await diagram.evaluate((svg: SVGSVGElement) => {
        const box = svg.getBoundingClientRect();
        return { right: box.right, left: box.left, scale: box.width / svg.viewBox.baseVal.width };
      });
      expect(shown.left).toBeGreaterThanOrEqual(0);
      expect(shown.right).toBeLessThanOrEqual(390);
      // Box titles are drawn at 13 units and sub-labels at 11: both stay at 9 px or more.
      expect(13 * shown.scale).toBeGreaterThanOrEqual(11);
      expect(11 * shown.scale).toBeGreaterThanOrEqual(9);
    }
  });

  test('on a laptop the same diagrams run left to right', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/systems', { waitUntil: 'networkidle' });
    await expect(page.locator('svg[role="img"][data-layout]').first()).toHaveAttribute('data-layout', 'horizontal');
  });

  test('every metrics figure is a stacked block whose explanation is fully on screen', async ({ page }) => {
    await page.goto('/metrics', { waitUntil: 'networkidle' });
    const table = page.getByRole('table', { name: 'Figures for AI Product Search' });
    await expect(table).toBeVisible();
    const cells = table.getByRole('cell');
    const total = await cells.count();
    expect(total).toBeGreaterThan(5);
    for (let index = 0; index < total; index += 1) {
      const box = await cells.nth(index).boundingBox();
      if (!box) throw new Error(`cell ${index} is not shown`);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    }
    // The header row is hidden from sight but still there for screen readers.
    await expect(table.getByRole('columnheader')).toHaveCount(4);
    // The column names appear above the values instead.
    await expect(table.locator('span[aria-hidden="true"]', { hasText: 'Result' }).first()).toBeVisible();
  });

  test('on a laptop the metrics figures are an ordinary table without the phone labels', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/metrics', { waitUntil: 'networkidle' });
    const table = page.getByRole('table', { name: 'Figures for AI Product Search' });
    await expect(table.getByRole('columnheader', { name: 'What it means' })).toBeVisible();
    await expect(table.locator('span[aria-hidden="true"]', { hasText: 'Result' }).first()).toBeHidden();
  });

  test('each footer link stays on one line', async ({ page }) => {
    await page.goto('/contact', { waitUntil: 'networkidle' });
    const links = page.getByRole('contentinfo').getByRole('navigation', { name: 'Footer' }).getByRole('link');
    await expect(links).toHaveCount(5);
    for (let index = 0; index < 5; index += 1) {
      const box = await links.nth(index).boundingBox();
      if (!box) throw new Error('a footer link is not shown');
      expect(box.height).toBeLessThan(34);
    }
  });

  test('the navigation menu opens, marks the current page and closes with Escape', async ({ page }) => {
    await page.goto('/experience', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Navigation menu' });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Experience' })).toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });

  test('the warehouse plan can be scrolled sideways and says so', async ({ page }) => {
    await page.goto('/labs/warehouse', { waitUntil: 'networkidle' });
    await expect(page.getByText('On a small screen, swipe the plan sideways to see every rack.')).toBeVisible();
    const region = page.getByRole('region', { name: /Warehouse floor plan/ });
    const sizes = await region.evaluate((element) => ({ shown: element.clientWidth, full: element.scrollWidth }));
    expect(sizes.full).toBeGreaterThan(sizes.shown);
  });
});
