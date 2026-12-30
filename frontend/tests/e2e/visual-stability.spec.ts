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

  test('a part that is already on screen does not move when the rest of the page arrives', async ({ page }) => {
    // A browser paints a page while it is still arriving. Scripts are kept away here, and
    // later parts of the HTML are taken out again to stand for "not received yet". Whatever
    // is left must be exactly where it is in the complete page.
    await page.route(/\/assets\/.*\.js$/, (route) => route.abort());
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => document.fonts.ready);

    const HERO = '.light-aurora-bg';
    const PICTURE = 'img[alt="Srinath Manivannan, shown as a 3D character"]';
    const watched: Record<string, string> = {
      headline: 'h1',
      eyebrow: `${HERO} .MuiGrid2-container > :first-child .MuiChip-root`,
      picture: PICTURE,
      glow: `${HERO} > [aria-hidden="true"]`,
    };
    /** Where each watched part is now; a part that has been taken out is left out. */
    const places = (): Promise<Record<string, string>> =>
      page.evaluate((selectors) => {
        const found: Record<string, string> = {};
        for (const [name, selector] of Object.entries(selectors)) {
          const box = document.querySelector(selector)?.getBoundingClientRect();
          if (box) found[name] = `${Math.round(box.left)},${Math.round(box.top)}`;
        }
        return found;
      }, watched);

    const complete = await places();
    expect(Object.keys(complete).sort()).toEqual(['eyebrow', 'glow', 'headline', 'picture']);

    // 1. The speech bubble and the pose buttons under the picture have not arrived yet.
    await page.evaluate((picture) => {
      const stage = document.querySelector(picture)?.parentElement?.parentElement;
      while (stage?.lastElementChild && !stage.lastElementChild.querySelector(picture)) stage.lastElementChild.remove();
    }, PICTURE);
    expect(await places(), 'without the parts under the picture').toEqual(complete);

    // 2. The whole character column has not arrived yet.
    await page.evaluate((hero) => document.querySelector(`${hero} .MuiGrid2-container`)?.children[1]?.remove(), HERO);
    const leftSide = { eyebrow: complete.eyebrow, glow: complete.glow, headline: complete.headline };
    expect(await places(), 'without the character column').toEqual(leftSide);

    // 3. Of the text column, only the eyebrow and the headline have arrived.
    await page.evaluate(() => {
      const column = document.querySelector('h1')?.parentElement;
      while (column?.lastElementChild && column.lastElementChild.tagName !== 'H1') column.lastElementChild.remove();
    });
    expect(await places(), 'with only the eyebrow and the headline').toEqual(leftSide);

    // 4. Nothing after the hero section has arrived yet.
    await page.evaluate((hero) => {
      const section = document.querySelector(hero);
      while (section?.nextElementSibling) section.nextElementSibling.remove();
    }, HERO);
    expect(await places(), 'with nothing after the hero').toEqual(leftSide);
  });
});

// The real fonts arrive a moment after the page. Until then a font of the device stands in,
// resized to the real font's widths (end of src/fonts.css), so lines break at the same places.
test.describe('Fonts that arrive late', () => {
  test.use({ deviceClass: 'weak' });

  for (const [name, options] of [
    ['a laptop', LAPTOP],
    ['a phone', PHONE],
  ] as const) {
    test.describe(`on ${name}`, () => {
      test.use(options);

      test('the page does not move when the real fonts come in two seconds after the page', async ({ page }) => {
        const shifts = await recordShifts(page);
        let held = 0;
        await page.route(/\.woff2$/, async (route) => {
          held += 1;
          await new Promise((resolve) => setTimeout(resolve, 2_000));
          await route.continue();
        });
        // Asked for plain letters: the fonts come in several files, and only the Latin one is ever fetched.
        const realFontsReady = (): Promise<boolean> =>
          page.evaluate(
            () =>
              document.fonts.check('700 40px "Space Grotesk Variable"', 'architect') &&
              document.fonts.check('400 16px "Inter Variable"', 'architect'),
          );
        const measure = (): Promise<{ headline: number; lead: number; pageHeight: number }> =>
          page.evaluate(() => ({
            headline: Math.round(document.querySelector('h1')?.getBoundingClientRect().height ?? 0),
            lead: Math.round(document.querySelector('h1 + *')?.getBoundingClientRect().height ?? 0),
            pageHeight: document.documentElement.scrollHeight,
          }));

        await page.goto('/', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('h1')).toBeVisible();
        expect(await realFontsReady()).toBe(false);
        const withStandIns = await measure();

        await expect.poll(realFontsReady, { timeout: 15_000 }).toBe(true);
        await page.waitForTimeout(600);
        expect(held).toBeGreaterThan(0);
        // Same number of lines in the headline and in the paragraph under it, same page length.
        expect(await measure()).toEqual(withStandIns);
        const seen = await shifts();
        expect(total(seen), `layout shifts: ${biggest(seen)}`).toBeLessThan(0.02);
      });
    });
  }

  test('each stand-in sets text as wide as the real font, within 3 percent', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const widths = await page.evaluate(() => {
      const sample = 'I architect production AI systems that survive real traffic, with measurable evals and security rigor.';
      const width = (family: string, weight: number): number => {
        const span = document.createElement('span');
        span.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${weight} 40px ${family}`;
        span.textContent = sample;
        document.body.appendChild(span);
        const measured = span.getBoundingClientRect().width;
        span.remove();
        return measured;
      };
      return {
        headline: width('"Space Grotesk Fallback Roboto", "Space Grotesk Fallback"', 700) / width('"Space Grotesk Variable"', 700),
        text: width('"Inter Fallback Roboto", "Inter Fallback"', 400) / width('"Inter Variable"', 400),
        boldText: width('"Inter Fallback Roboto", "Inter Fallback"', 600) / width('"Inter Variable"', 600),
        // For comparison: the same device font without the resizing.
        plainHeadline: width('"Liberation Sans", Arial, Roboto', 700) / width('"Space Grotesk Variable"', 700),
        plainText: width('"Liberation Sans", Arial, Roboto', 400) / width('"Inter Variable"', 400),
      };
    });
    for (const key of ['headline', 'text', 'boldText'] as const) {
      expect(Math.abs(widths[key] - 1), `${key}: ${widths[key].toFixed(3)} of the real width`).toBeLessThan(0.03);
    }
    // The resizing is what closes the gap for running text: unresized, it is clearly narrower.
    expect(widths.plainText).toBeLessThan(0.96);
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
