import { expect, type Page } from '@playwright/test';

/**
 * The hero paints a still picture first. Capable devices start the 3D stage on
 * their own; weak devices (and CI runners with few cores) show a "View in 3D" button.
 * This brings the stage up either way and waits for the pose buttons.
 */
export async function startHeroStage(page: Page): Promise<void> {
  const poseButton = page.getByRole('button', { name: 'Wave Hi' });
  const startButton = page.getByRole('button', { name: 'View in 3D' });
  await expect(poseButton.or(startButton).first()).toBeVisible({ timeout: 20_000 });
  if (await startButton.isVisible()) {
    await startButton.click();
  }
  await expect(poseButton).toBeVisible({ timeout: 20_000 });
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
