import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startHeroStage } from './helpers';

const SHOT_DIR =
  process.env.E2E_STATIC_SHOT_DIR || path.join(os.tmpdir(), 'srinath-portfolio-light-audit');

test.beforeAll(() => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
});

test('Static Vercel simulation: Light-first premium UI, all 12 routes, zero crashes, zero 405', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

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

  // 1. Default LIGHT MODE Hero + Full-body 3D Cartoon Avatar
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByText('RUNS IN BROWSER').first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(900);
  await assertHealthyPage();
  await page.screenshot({ path: path.join(SHOT_DIR, '01-hero-wave-light.png'), fullPage: false });

  await startHeroStage(page);
  await page.getByRole('button', { name: 'Coding' }).click();
  await page.waitForTimeout(900);
  await expect(page.getByRole('button', { name: 'Coding' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: path.join(SHOT_DIR, '02-hero-coding-light.png'), fullPage: false });

  await page.getByRole('button', { name: 'At ease' }).click();
  await page.waitForTimeout(900);
  await expect(page.getByRole('button', { name: 'At ease' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: path.join(SHOT_DIR, '02b-hero-walk-light.png'), fullPage: false });

  await page.getByRole('button', { name: 'Architect' }).click();
  await page.getByRole('button', { name: '360° Spin' }).click();
  await page.waitForTimeout(700);
  await expect(page.getByRole('button', { name: 'Architect' })).toHaveAttribute('aria-pressed', 'true');

  // Dark Mode toggle check
  await page.getByRole('button', { name: /Switch to dark mode/i }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(SHOT_DIR, '03-hero-architect-dark.png'), fullPage: false });

  // Switch back to default Light Mode
  await page.getByRole('button', { name: /Switch to light mode/i }).click();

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
  // Honest label: with no server, the engine runs in the visitor's browser
  await expect(page.getByText('Runs in your browser').first()).toBeVisible();

  // 4. /labs/voice
  await page.goto('/labs/voice', { waitUntil: 'networkidle' });
  await assertHealthyPage();
  await page.getByText('Tanglish · 20k Phone').click();
  await expect(page.getByText(/search_retail_catalog/i)).toBeVisible({ timeout: 8000 });

  // 5. /labs/warehouse (Light Studio 3D & 2D Blueprint)
  await page.goto('/labs/warehouse', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Chennai Central Electronics Hub/i)).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Compute Optimal Rack' }).click();
  await expect(page.getByText(/Best fit:/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(SHOT_DIR, '04-warehouse-light.png'), fullPage: false });

  // 6. /labs/extract
  await page.goto('/labs/extract', { waitUntil: 'networkidle' });
  await expect(page.getByText('HX-2026-88412').first()).toBeVisible({ timeout: 8000 });
  await expect(page.getByText(/Tier-1 Deterministic Fast Path/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();

  // 7. /systems (Light Mode Architecture Diagram)
  await page.goto('/systems', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Curated Engineering Repositories \(12\)/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOT_DIR, '05-systems-light.png'), fullPage: false });

  // 8. /experience
  await page.goto('/experience', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Experience, Skills & Credentials/i)).toBeVisible({ timeout: 8000 });
  await assertHealthyPage();

  // 9. /security
  await page.goto('/security', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: /What this site enforces/i })).toBeVisible({
    timeout: 8000,
  });
  // No API on a static host: the page says so instead of showing settings it cannot know.
  await expect(page.getByText(/No Python API is answering/i)).toBeVisible();
  await expect(page.getByText('not answering', { exact: true })).toBeVisible();
  await expect(page.getByTestId('live-headers-result')).toHaveText(/^(\d+) of \1 match$/);
  await assertHealthyPage();

  // 10. /contact
  await page.goto('/contact', { waitUntil: 'networkidle' });
  await assertHealthyPage();
  await page.getByLabel(/Your Name/i).fill('Recruiter Test');
  await page.getByLabel(/Work Email/i).fill('recruiter@example.com');
  await page.getByLabel(/Message/i).fill('Interested in discussing an AI Architect role.');
  await page.getByRole('button', { name: 'Send message' }).click();
  // No backend on a static host: the site must not claim delivery. It hands over an email
  // draft that holds exactly what was typed.
  await expect(page.getByText(/send it from your email/i)).toBeVisible({ timeout: 8000 });
  await expect(page.getByText(/in Srinath's inbox/i)).toHaveCount(0);
  const draftHref = await page.getByRole('link', { name: 'Open email draft' }).getAttribute('href');
  expect(draftHref).toMatch(/^mailto:[^?]+@[^?]+\?subject=/);
  const draftBody = new URLSearchParams((draftHref ?? '').split('?')[1]).get('body') ?? '';
  expect(draftBody).toContain('Name: Recruiter Test');
  expect(draftBody).toContain('Email: recruiter@example.com');
  expect(draftBody).toContain('Interested in discussing an AI Architect role.');
  // The form keeps what was typed, so nothing is lost if the mail app does not open.
  await expect(page.getByLabel(/Message/i)).toHaveValue('Interested in discussing an AI Architect role.');

  // 11. /admin/dashboard guard redirects to /admin/login
  await page.goto('/admin/dashboard', { waitUntil: 'networkidle' });
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByRole('button', { name: 'Server needed to sign in' })).toBeDisabled();
  await assertHealthyPage();
  await page.screenshot({ path: path.join(SHOT_DIR, '06-admin-login-light.png'), fullPage: false });

  // 12. Mobile Light Mode Viewport Check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await assertHealthyPage();
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2,
  );
  expect(mobileOverflow).toBe(false);
  await page.screenshot({ path: path.join(SHOT_DIR, '08-hero-mobile-light.png'), fullPage: false });

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
