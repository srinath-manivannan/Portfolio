import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SHOT_DIR =
  process.env.E2E_STATIC_SHOT_DIR || path.join(os.tmpdir(), 'srinath-portfolio-static-audit');

test.beforeAll(() => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
});

test('Static Vercel simulation: all 12 routes, zero crashes, zero 405, dark & light themes', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  // Simulate Vercel static hosting where GET returns 200 OK HTML and writes return 405
  await page.route(/\/(api\/|healthz$|readyz$)/, async (route) => {
    const method = route.request().method();
    if (method === 'GET' || method === 'HEAD') {
      await route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: '<!doctype html><html><body>SPA catch-all</body></html>',
      });
    } else {
      await route.fulfill({
        status: 405,
        contentType: 'text/plain; charset=utf-8',
        body: 'Method Not Allowed',
      });
    }
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (
        txt.includes('favicon') ||
        txt.includes('ERR_INTERNET_DISCONNECTED') ||
        txt.includes('fonts.googleapis.com') ||
        txt.includes('fonts.gstatic.com')
      ) {
        return;
      }
      consoleErrors.push(txt);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));

  const assertHealthyPage = async () => {
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain('Lab module failed to render');
    expect(bodyText).not.toContain('Portfolio shell encountered an error');
    expect(bodyText).not.toContain('status code 405');
  };

  // 1. Hero Dark Mode + 3D Action Avatar Stage
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByText('EDGE DEMO').first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(900);
  await assertHealthyPage();
  await page.screenshot({ path: path.join(SHOT_DIR, '01-hero-dark.png'), fullPage: false });

  // Switch poses & trigger 360° spin
  await page.getByRole('button', { name: 'Coding' }).click();
  await page.waitForTimeout(700);
  await expect(page.getByAltText(/Coding pose/i)).toBeVisible();
  await page.screenshot({ path: path.join(SHOT_DIR, '02-hero-coding-dark.png'), fullPage: false });
  await page.getByRole('button', { name: 'Architect' }).click();
  await page.getByRole('button', { name: /Spin 3D avatar/i }).click();
  await page.waitForTimeout(500);
  await expect(page.getByAltText(/Architect pose/i)).toBeVisible();

  // Switch to Light Mode and verify hero contrast
  await page.getByRole('button', { name: /Switch to light mode/i }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOT_DIR, '03-hero-light.png'), fullPage: false });

  // Switch back to Dark Mode for lab audits
  await page.getByRole('button', { name: /Switch to dark mode/i }).click();

  // 2. /labs/search
  await page.goto('/labs/search', { waitUntil: 'networkidle' });
  await assertHealthyPage();
  await page.getByText('Tamil · ₹35k Laptop').click();
  await expect(page.getByText('lang: ta')).toBeVisible({ timeout: 8000 });

  // 3. /labs/rag
  await page.goto('/labs/rag', { waitUntil: 'networkidle' });
  await assertHealthyPage();
  await page.getByLabel('Simulate OpenAI Outage').check();
  await page.getByRole('button', { name: 'Ask RAG' }).click();
  await expect(page.getByText(/gemini-failover/i).first()).toBeVisible({ timeout: 8000 });

  // 4. /labs/voice
  await page.goto('/labs/voice', { waitUntil: 'networkidle' });
  await assertHealthyPage();
  await page.getByText('Tanglish · 20k Phone').click();
  await expect(page.getByText(/search_retail_catalog/i)).toBeVisible({ timeout: 8000 });

  // 5. /labs/warehouse (regression test for Vercel crash!)
  await page.goto('/labs/warehouse', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Chennai Central Electronics Hub/i)).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Compute Optimal Rack' }).click();
  await expect(page.getByText(/Best fit:/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(SHOT_DIR, '04-warehouse-static.png'), fullPage: false });

  // 6. /labs/extract
  await page.goto('/labs/extract', { waitUntil: 'networkidle' });
  await expect(page.getByText('HX-2026-88412').first()).toBeVisible({ timeout: 8000 });
  await expect(page.getByText(/Tier-1 Deterministic Fast Path/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();
  await page.screenshot({ path: path.join(SHOT_DIR, '05-extract-static.png'), fullPage: false });

  // 7. /systems
  await page.goto('/systems', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Curated Engineering Repositories \(12\)/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();

  // 8. /experience
  await page.goto('/experience', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Experience, Skills & Credentials/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();

  // 9. /security
  await page.goto('/security', { waitUntil: 'networkidle' });
  await expect(page.getByText(/217-Rule Compliance Posture/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();

  // 10. /contact (submit in static mode — zero 405!)
  await page.goto('/contact', { waitUntil: 'networkidle' });
  await assertHealthyPage();
  await page.getByLabel(/Your Name/i).fill('Recruiter Test');
  await page.getByLabel(/Work Email/i).fill('recruiter@example.com');
  await page.getByLabel(/Message/i).fill('Interested in discussing an AI Architect role.');
  await page.getByRole('button', { name: 'Send Inquiry' }).click();
  await expect(page.getByText(/Draft saved locally on screen/i)).toBeVisible({ timeout: 8000 });

  // 11. /admin/dashboard guard redirects to /admin/login with disabled button & zero 405
  await page.goto('/admin/dashboard', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByRole('button', { name: /Backend Required/i })).toBeDisabled();
  await assertHealthyPage();
  await page.screenshot({ path: path.join(SHOT_DIR, '06-admin-login-dark.png'), fullPage: false });

  // Light Mode Admin Login check (matches user screenshot!)
  await page.getByRole('button', { name: /Switch to light mode/i }).click();
  await page.waitForTimeout(300);
  await assertHealthyPage();
  await page.screenshot({ path: path.join(SHOT_DIR, '07-admin-login-light.png'), fullPage: false });

  // 12. Mobile Viewport Check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await assertHealthyPage();
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(mobileOverflow).toBe(false);
  await page.screenshot({ path: path.join(SHOT_DIR, '08-hero-mobile.png'), fullPage: false });

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
