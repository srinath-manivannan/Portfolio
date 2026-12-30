import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installFakeSpeech, startHeroStage } from './helpers';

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

  // Hero character: still picture first, then the 3D stage and its poses
  await expect(page.getByAltText(/shown as a 3D character/i)).toBeVisible();
  await expect(page.getByRole('link', { name: /Download resume/i })).toHaveAttribute(
    'href',
    '/Srinath-Manivannan-Resume.pdf',
  );
  await startHeroStage(page);
  await page.getByRole('button', { name: 'Coding' }).click();
  await expect(page.getByRole('button', { name: 'Coding' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Architect' }).click();
  await expect(page.getByRole('button', { name: 'Architect' })).toHaveAttribute('aria-pressed', 'true');

  // Role view: switching writes ?role= to the address, and a link with ?role= opens that view
  await page.getByText('Forward Deployed (FDE)').first().click();
  await expect(page.getByText(/ambiguous enterprise workflows/i)).toBeVisible();
  await expect(page).toHaveURL(/[?&]role=fde/);
  await page.goto('/?role=mern', { waitUntil: 'networkidle' });
  await expect(page.getByText(/Clean layered backends/i)).toBeVisible();
  await page.getByText('All roles').first().click();
  await expect(page).not.toHaveURL(/role=/);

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
  // Honest label: the server's rule engine answered, no AI model
  await expect(page.getByText('Live API · no AI model').first()).toBeVisible();
  await expect(page.getByText(/NO AI MODEL/).first()).toBeVisible();

  // Voice Lab. With nothing being spoken, the interrupt button records no time.
  await installFakeSpeech(page);
  await page.goto('/labs/voice', { waitUntil: 'networkidle' });
  await expect(page.getByRole('region', { name: 'How one turn works' })).toBeVisible();
  await page.getByRole('button', { name: 'Barge-In Interrupt' }).click();
  await expect(page.getByText(/Nothing is being spoken right now/)).toBeVisible();
  await expect(page.getByText(/stopped in .* measured in this browser/i)).toHaveCount(0);
  // A turn is read out; interrupting it stops the voice and shows the measured stop time.
  await page.getByText('Tanglish · 20k Phone').click();
  await expect(page.getByText(/search_retail_catalog/i)).toBeVisible({ timeout: 8000 });
  await expect(page.getByText('Agent speaking…')).toBeVisible();
  await page.getByRole('button', { name: 'Barge-In Interrupt' }).click();
  await expect(page.getByText(/Speech stopped in .* measured in this browser/i)).toBeVisible();
  await expect(page.getByText('Idle · Ready')).toBeVisible();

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

  // Metrics and methods: every figure with its test size
  await page.goto('/metrics', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: /Every number on this site/i })).toBeVisible();
  await expect(page).toHaveTitle(/Metrics and methods/);
  await expect(page.getByText('95% (38 of 40)')).toBeVisible();

  // Security page: the header check runs live against the repository list, and the API
  // reports its own settings
  await page.goto('/security', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: /What this site enforces/i })).toBeVisible({
    timeout: 8000,
  });
  await expect(page.getByTestId('live-headers-result')).toHaveText(/^(\d+) of \1 match$/);
  await expect(page.getByText('answering', { exact: true })).toBeVisible();
  await expect(page.getByText('Largest request body')).toBeVisible();
  await expect(page.getByText('256 KB')).toBeVisible();

  // Contact form on a live backend that has no email key: no false "delivered", no failed
  // request in the console, and a ready email draft instead.
  await page.goto('/contact', { waitUntil: 'networkidle' });
  await page.getByLabel(/Your Name/i).fill('Recruiter Test');
  await page.getByLabel(/Work Email/i).fill('recruiter@example.com');
  await page.getByLabel(/Message/i).fill('Interested in discussing an AI engineer role.');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText(/This site does not send email itself/i)).toBeVisible({ timeout: 8000 });
  await expect(page.getByRole('link', { name: 'Open email draft' })).toHaveAttribute('href', /^mailto:/);
  await expect(page.getByText(/in Srinath's inbox/i)).toHaveCount(0);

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
