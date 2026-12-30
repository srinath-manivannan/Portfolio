import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR =
  '/home/admin-123/.gemini/antigravity/brain/644b0f8b-7eea-48c2-8f3d-d7cbd308933a/screenshots';

test.beforeAll(() => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
});

test('Full-stack portfolio E2E, 3D Avatar, 5 AI Labs & visual screenshots', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      // Ignore expected WebGL font/shader info noise if any, capture everything else
      if (!txt.includes('favicon')) consoleErrors.push(txt);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByText('Srinath Manivannan').first()).toBeVisible();
  await expect(page.getByText('FASTAPI LIVE').first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(SHOT_DIR, '01-hero-desktop.png'), fullPage: false });

  // Switch 3D Avatar poses (Wave -> Coding -> Architect)
  await page.getByRole('button', { name: 'Coding' }).click();
  await page.waitForTimeout(450);
  await expect(page.getByAltText(/Coding pose/i)).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '02-avatar-coding.png'), fullPage: false });

  await page.getByRole('button', { name: 'Architect' }).click();
  await page.waitForTimeout(450);
  await expect(page.getByAltText(/Architect pose/i)).toBeVisible();

  // Test Role Lens Switcher
  await page.getByRole('button', { name: 'Forward Deployed (FDE)' }).click().catch(async () => {
    await page.getByText('Forward Deployed (FDE)').first().click();
  });
  await expect(page.getByText(/ambiguous enterprise workflows/i)).toBeVisible();

  // Full desktop page overflow check
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(desktopOverflow).toBe(false);

  // Navigate to AI Search Lab & run Tamil query
  await page.goto('/labs/search', { waitUntil: 'networkidle' });
  await page.getByText('Tamil · ₹35k Laptop').click();
  await expect(page.getByText('lang: ta')).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: path.join(SHOT_DIR, '03-lab-search.png'), fullPage: false });

  // Navigate to RAG Lab & toggle OpenAI outage failover
  await page.goto('/labs/rag', { waitUntil: 'networkidle' });
  await page.getByLabel('Simulate OpenAI Outage').check();
  await page.getByRole('button', { name: 'Ask RAG' }).click();
  await expect(page.getByText(/gemini-failover/i).first()).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: path.join(SHOT_DIR, '04-lab-rag-failover.png'), fullPage: false });

  // Voice Lab
  await page.goto('/labs/voice', { waitUntil: 'networkidle' });
  await page.getByText('Tanglish · 20k Phone').click();
  await expect(page.getByText(/search_retail_catalog/i)).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Barge-In Interrupt' }).click();
  await expect(page.getByText(/Last barge-in cutoff/i)).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '05-lab-voice.png'), fullPage: false });

  // 3D Warehouse Planner + Fit Check + QR Label
  await page.goto('/labs/warehouse', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Compute Optimal Rack' }).click();
  await expect(page.getByText(/Best fit:/i)).toBeVisible({ timeout: 8000 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(SHOT_DIR, '06-lab-warehouse-3d.png'), fullPage: false });

  // Extract & Ticket Classifier
  await page.goto('/labs/extract', { waitUntil: 'networkidle' });
  await expect(page.getByText('HX-2026-88412').first()).toBeVisible({ timeout: 8000 });
  await expect(page.getByText(/Tier-1 Deterministic Fast Path/i)).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: path.join(SHOT_DIR, '07-lab-extract.png'), fullPage: false });

  // Systems & 12 Curated GitHub Repos
  await page.goto('/systems', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Curated Engineering Repositories \(12\)/i)).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: path.join(SHOT_DIR, '08-systems-repos.png'), fullPage: false });

  // Security Posture Room
  await page.goto('/security', { waitUntil: 'networkidle' });
  await expect(page.getByText(/217-Rule Compliance Posture/i)).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: path.join(SHOT_DIR, '09-security.png'), fullPage: false });

  // Mobile Viewport Check (390x844)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(mobileOverflow).toBe(false);
  await page.screenshot({ path: path.join(SHOT_DIR, '10-hero-mobile.png'), fullPage: false });

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
