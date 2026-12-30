import zlib from 'node:zlib';
import { expect, test, type Page } from './fixtures';
import { startHeroStage } from './helpers';

/**
 * Nothing on the home page may jump after it has first been shown: not when the fonts
 * arrive, not when the app attaches, and not when the 3D character starts.
 */

interface Shift {
  value: number;
  what: string;
}

/** Collects the layout shifts the browser itself reports (the data behind the CLS score). */
async function recordShifts(page: Page): Promise<() => Promise<Shift[]>> {
  await page.addInitScript(() => {
    const shifts: { value: number; what: string }[] = [];
    (window as unknown as { __shifts: typeof shifts }).__shifts = shifts;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean; sources?: { node?: Node | null }[] }[]) {
        if (entry.hadRecentInput) continue;
        const node = entry.sources?.[0]?.node;
        const element = node instanceof Element ? node : node?.parentElement;
        shifts.push({
          value: entry.value,
          what: `${element?.tagName.toLowerCase() ?? '?'} "${(element?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 32)}"`,
        });
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  return () => page.evaluate(() => (window as unknown as { __shifts: Shift[] }).__shifts);
}

const total = (shifts: Shift[]): number => shifts.reduce((sum, shift) => sum + shift.value, 0);
const biggest = (shifts: Shift[]): string =>
  [...shifts]
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map((shift) => `${shift.value.toFixed(4)} ${shift.what}`)
    .join(' | ');

/** Height of the hero section and where the block after it starts. */
async function heroBox(page: Page): Promise<{ height: number; nextTop: number }> {
  return page.evaluate(() => {
    const hero = document.querySelector('.light-aurora-bg, .arch-grid-bg-dark');
    if (!hero) throw new Error('hero section not found');
    const next = hero.nextElementSibling;
    return {
      height: Math.round(hero.getBoundingClientRect().height),
      nextTop: Math.round((next?.getBoundingClientRect().top ?? 0) + window.scrollY),
    };
  });
}

const LAPTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

for (const [name, options, deviceClass] of [
  ['a typical laptop, where 3D starts by itself', LAPTOP, 'typical'],
  ['a typical phone, where 3D starts by itself', PHONE, 'typical'],
  ['a weak laptop, which keeps the still picture', LAPTOP, 'weak'],
] as const) {
  test.describe(`Home page on ${name}`, () => {
    test.use({ ...options, deviceClass });

    test('nothing jumps while the page loads, attaches and (where it does) starts 3D', async ({ page }) => {
      const shifts = await recordShifts(page);
      await page.goto('/', { waitUntil: 'networkidle' });
      if (deviceClass === 'typical') await startHeroStage(page);
      // Long enough for the greeting to be typed out and the first pose change.
      await page.waitForTimeout(6_000);

      const seen = await shifts();
      // Google's "good" limit is 0.1. The page stays far below it: what remains is text
      // changing inside boxes of fixed size (the status line and the speech bubble).
      expect(total(seen), `layout shifts: ${biggest(seen)}`).toBeLessThan(0.02);
    });
  });
}

test.describe('The hero keeps one height', () => {
  test.use(LAPTOP);

  test('on a typical device: the same before 3D, while it loads and after it has started', async ({ page }) => {
    // Hold the app back, so the first measurement is of the page exactly as the HTML draws it.
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/\/assets\/after-paint-.*\.js$/, async (route) => {
      await held;
      await route.continue();
    });
    // Not "until the document is ready": that moment waits for the script that is being held.
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('footer')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const fromHtml = await heroBox(page);

    release();
    await startHeroStage(page);
    const with3d = await heroBox(page);
    expect(with3d).toEqual(fromHtml);
  });

  test.describe('on a weak device', () => {
    test.use({ deviceClass: 'weak' });

    test('the same before and after "View in 3D" is pressed', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.getByRole('button', { name: 'View in 3D' })).toBeVisible({ timeout: 15_000 });
      const before = await heroBox(page);
      await startHeroStage(page);
      expect(await heroBox(page)).toEqual(before);
    });

    test('pressing a pose starts 3D in that pose', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.getByRole('button', { name: 'View in 3D' })).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('canvas')).toHaveCount(0);
      await page.getByRole('button', { name: 'Coding' }).click();
      await expect(page.getByRole('button', { name: 'Coding', pressed: true })).toBeVisible({ timeout: 40_000 });
      await expect(page.getByRole('button', { name: 'View in 3D' })).toHaveCount(0);
    });
  });
});

test.describe('The hero row on a wide screen', () => {
  for (const width of [1200, 1440, 1920]) {
    test(`at ${width} px the character column is exactly as tall as the row reserves for it`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/', { waitUntil: 'networkidle' });
      const sizes = await page.evaluate(() => {
        const row = document.querySelector('.light-aurora-bg .MuiGrid2-container, .arch-grid-bg-dark .MuiGrid2-container');
        if (!row) throw new Error('hero row not found');
        const column = row.children[1]?.firstElementChild;
        return {
          reserved: Math.round(parseFloat(getComputedStyle(row).minHeight)),
          row: Math.round(row.getBoundingClientRect().height),
          column: Math.round(column?.getBoundingClientRect().height ?? 0),
        };
      });
      // If the column grows or shrinks, the reserved height (HERO_STAGE_HEIGHT_WIDE) must follow.
      expect(Math.abs(sizes.column - sizes.reserved)).toBeLessThanOrEqual(1);
      expect(sizes.row).toBe(sizes.reserved);
    });
  }

  test('the headline sits at its final place even before the character column has arrived', async ({ page }) => {
    // Keep scripts away and take the character column out, as if that part of the HTML had
    // not been received yet. A browser may paint at exactly such a moment.
    await page.route(/\/assets\/.*\.js$/, (route) => route.abort());
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const headline = page.locator('h1');
    const complete = await headline.boundingBox();
    await page.evaluate(() => {
      document.querySelector('.light-aurora-bg .MuiGrid2-container')?.children[1]?.remove();
    });
    const withoutColumn = await headline.boundingBox();
    expect(withoutColumn?.y).toBe(complete?.y);
    // The decorative glow behind the text does not depend on the section's height either.
    const glow = page.locator('.light-aurora-bg > [aria-hidden="true"]').first();
    const glowBefore = await glow.boundingBox();
    await page.evaluate(() => {
      const hero = document.querySelector<HTMLElement>('.light-aurora-bg');
      if (hero) hero.style.paddingBottom = '400px';
    });
    expect((await glow.boundingBox())?.y).toBe(glowBefore?.y);
  });
});

// On a touch screen a drag must scroll the page, so the 3D scene has no drag-to-turn control
// there. That control used to be the only thing that aimed the camera: without it the camera
// looked at the floor and cut the character's head off on every phone and tablet.
test.describe('The 3D character is framed the same on every device', () => {
  for (const [name, options] of [
    ['a phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
    ['a small phone', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }],
    ['a tablet', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }],
    ['a laptop', LAPTOP],
  ] as const) {
    test.describe(`on ${name}`, () => {
      test.use(options);

      test('the whole head is inside the picture, with room above it', async ({ page }) => {
        await page.goto('/', { waitUntil: 'networkidle' });
        await startHeroStage(page);
        const scene = page.locator('canvas').first();
        // The scene only draws while it is on screen; it reports the framing once it has drawn.
        await scene.scrollIntoViewIfNeeded();
        await expect(scene).toHaveAttribute('data-head-top', /^-?\d/, { timeout: 20_000 });
        // 1 is the top edge of the picture, 0 its middle. Above 1 the head would be cut off.
        const headTop = Number(await scene.getAttribute('data-head-top'));
        expect(headTop).toBeGreaterThan(0.4);
        expect(headTop).toBeLessThan(0.8);

        // The same holds in every pose (the Coding pose turns the body, not the camera).
        for (const pose of ['Coding', 'Architect', 'Wave Hi', 'At ease']) {
          await page.getByRole('button', { name: pose }).click();
          await expect(page.getByRole('button', { name: pose, pressed: true })).toBeVisible();
          await page.waitForTimeout(400);
          const inPose = Number(await scene.getAttribute('data-head-top'));
          expect(inPose, pose).toBeGreaterThan(0.4);
          expect(inPose, pose).toBeLessThan(0.8);
        }
      });
    });
  }
});

test('the home page is small on the wire: under 26 KB compressed', async ({ request }) => {
  const html = await (await request.get('/')).text();
  const compressed = zlib.gzipSync(Buffer.from(html, 'utf8')).length;
  expect(compressed).toBeLessThan(26 * 1024);
  // And not accidentally empty: it holds the whole first page.
  expect(compressed).toBeGreaterThan(8 * 1024);
});
