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
