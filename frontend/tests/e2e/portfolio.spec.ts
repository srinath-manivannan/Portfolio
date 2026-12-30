import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SHOT_DIR =
  process.env.E2E_SHOT_DIR || path.join(os.tmpdir(), 'srinath-portfolio-e2e-shots');

test.beforeAll(() => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
});

test('Full-stack portfolio E2E, 3D Avatar, 5 AI Labs & Owner Guard', async ({ page }) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (txt.includes('favicon') || txt.includes('ERR_INTERNET_DISCONNECTED')) return;
      consoleErrors.push(txt);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByText('Srinath Manivannan').first()).toBeVisible();
  await expect(page.getByText('FASTAPI LIVE').first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOT_DIR, '01-hero-desktop.png'), fullPage: false });

  // Switch 3D Avatar poses
  await page.getByRole('button', { name: 'Coding' }).click();
  await expect(page.getByAltText(/Coding pose/i)).toBeVisible();
  await page.getByRole('button', { name: 'Architect' }).click();
  await expect(page.getByAltText(/Architect pose/i)).toBeVisible();

  // Role Lens Switcher
  await page.getByText('Forward Deployed (FDE)').first().click();
  await expect(page.getByText(/ambiguous enterprise workflows/i)).toBeVisible();

  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(desktopOverflow).toBe(false);

  // AI Search Lab
  await page.goto('/labs/search', { waitUntil: 'networkidle' });
  await page.getByText('Tamil · ₹35k Laptop').click();
  await expect(page.getByText('lang: ta')).toBeVisible({ timeout: 8000 });

  // RAG Failover Lab
  await page.goto('/labs/rag', { waitUntil: 'networkidle' });
  await page.getByLabel('Simulate OpenAI Outage').check();
  await page.getByRole('button', { name: 'Ask RAG' }).click();
  await expect(page.getByText(/gemini-failover/i).first()).toBeVisible({ timeout: 8000 });

  // Voice Lab
  await page.goto('/labs/voice', { waitUntil: 'networkidle' });
  await page.getByText('Tanglish · 20k Phone').click();
  await expect(page.getByText(/search_retail_catalog/i)).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Barge-In Interrupt' }).click();
  await expect(page.getByText(/Last barge-in cutoff/i)).toBeVisible();

  // 3D Warehouse Planner
  await page.goto('/labs/warehouse', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Compute Optimal Rack' }).click();
  await expect(page.getByText(/Best fit:/i)).toBeVisible({ timeout: 8000 });

  // Extract & Classifier Lab
  await page.goto('/labs/extract', { waitUntil: 'networkidle' });
  await expect(page.getByText('HX-2026-88412').first()).toBeVisible({ timeout: 8000 });
  await expect(page.getByText(/Tier-1 Deterministic Fast Path/i)).toBeVisible({ timeout: 8000 });

  // Systems & 12 Curated GitHub Repos
  await page.goto('/systems', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Curated Engineering Repositories \(12\)/i)).toBeVisible({ timeout: 8000 });

  // Security Posture Room
  await page.goto('/security', { waitUntil: 'networkidle' });
  await expect(page.getByText(/217-Rule Compliance Posture/i)).toBeVisible({ timeout: 8000 });

  // Owner-Only Admin Route Guard redirects unauthenticated visitors to /admin/login
  await page.goto('/admin/dashboard', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByText('Owner Studio Login')).toBeVisible();

  // Mobile Viewport Check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(mobileOverflow).toBe(false);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
