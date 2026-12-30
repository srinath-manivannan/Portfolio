import { expect, type Page } from '@playwright/test';

/**
 * Console lines that describe this test browser, not the site. The test browser draws 3D in
 * software, and its graphics driver then logs speed notes ("GPU stall due to ReadPixels")
 * each time the browser copies the 3D picture into the page. A real graphics card does not.
 */
const TEST_BROWSER_NOISE = [/GL Driver Message/];

/**
 * Collects everything the page reports as wrong while a test runs: uncaught errors, and
 * console errors and warnings. Returns the list, which fills as the test goes on.
 */
export function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') return;
    const text = message.text();
    if (TEST_BROWSER_NOISE.some((noise) => noise.test(text))) return;
    problems.push(`${message.type()}: ${text}`);
  });
  return problems;
}

/**
 * Waits until the app is running in the page.
 *
 * The home page arrives already drawn, so its buttons are on screen before the app's code
 * has loaded. A press at that moment does nothing. The app marks <html> when it has taken
 * over; a test calls this before its first press on a freshly opened home page.
 */
export async function appReady(page: Page): Promise<void> {
  await page.locator('html[data-app-ready]').waitFor({ state: 'attached', timeout: 20_000 });
}

/** Switches the site to dark mode and makes sure it really happened. */
export async function switchToDarkMode(page: Page): Promise<void> {
  await appReady(page);
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
}

/**
 * The hero paints a still picture first. A typical device starts the 3D stage by itself; a
 * weak one shows a "View in 3D" button. This brings the stage up either way and waits until
 * the character itself is on screen (the still picture is then hidden).
 */
export async function startHeroStage(page: Page): Promise<void> {
  const startButton = page.getByRole('button', { name: 'View in 3D' });
  const scene = page.locator('canvas').first();
  await expect(scene.or(startButton).first()).toBeVisible({ timeout: 20_000 });
  if (await startButton.isVisible()) {
    await startButton.click();
  }
  await expect(page.getByAltText('Srinath Manivannan, shown as a 3D character')).toHaveAttribute('data-hidden', 'true', {
    timeout: 40_000,
  });
}

/**
 * Gives the page a stand-in speech voice.
 *
 * The headless test browser has no speech voices, so a reply is never read out and there is
 * nothing to interrupt. This stand-in behaves like the operating system's voice: it starts
 * "speaking" when asked and stops when cancelled. The page's own barge-in code runs unchanged.
 * Call it before the page is opened.
 */
export async function installFakeSpeech(page: Page): Promise<void> {
  await page.addInitScript(() => {
    interface FakeUtterance {
      onstart?: () => void;
      onend?: () => void;
    }
    let current: FakeUtterance | null = null;
    const voice = {
      speaking: false,
      pending: false,
      paused: false,
      getVoices: () => [],
      speak(utterance: FakeUtterance): void {
        current = utterance;
        voice.speaking = true;
        setTimeout(() => utterance.onstart?.(), 0);
      },
      cancel(): void {
        voice.speaking = false;
        current = null;
      },
      pause(): void {},
      resume(): void {},
      addEventListener(): void {},
      removeEventListener(): void {},
      /** Lets a test finish the sentence, as the real voice does when it reaches the end. */
      finish(): void {
        voice.speaking = false;
        current?.onend?.();
        current = null;
      },
    };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: voice });
  });
}
