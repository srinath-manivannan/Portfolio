import { expect, test } from '@playwright/test';

/**
 * Owner login, end to end, against the local test backend.
 *
 * The password is a throwaway value made for one test run: the script that starts the
 * backend creates it and passes the same value here through E2E_ADMIN_PASSWORD. It is
 * never written to the repository. Without it this test is skipped.
 */
const OWNER_EMAIL = process.env.E2E_ADMIN_EMAIL || 'srinathmpro2001@gmail.com';
const OWNER_PASSWORD = process.env.E2E_ADMIN_PASSWORD || '';

test.describe('Owner studio', () => {
  test.skip(OWNER_PASSWORD === '', 'E2E_ADMIN_PASSWORD is not set for this run');

  test('a wrong password is refused and the dashboard stays closed', async ({ page }) => {
    await page.goto('/admin/login', { waitUntil: 'networkidle' });
    await page.getByLabel('Owner Email').fill(OWNER_EMAIL);
    await page.getByLabel('Owner Password').fill(`${OWNER_PASSWORD}-wrong`);
    await page.getByRole('button', { name: 'Sign In as Owner' }).click();
    await expect(page.getByText('Invalid owner email or password.')).toBeVisible();
    await page.goto('/admin/dashboard', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('the owner signs in, edits the headline, sees it on the site, restores it and signs out', async ({
    page,
    context,
  }) => {
    await page.goto('/admin/login', { waitUntil: 'networkidle' });
    await page.getByLabel('Owner Email').fill(OWNER_EMAIL);
    await page.getByLabel('Owner Password').fill(OWNER_PASSWORD);
    await page.getByRole('button', { name: 'Sign In as Owner' }).click();
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(page.getByRole('heading', { name: 'Portfolio Live Editor' })).toBeVisible();

    // The session lives in an HttpOnly cookie that page scripts cannot read.
    const cookie = (await context.cookies()).find((c) => c.name === 'sm_owner_session');
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Strict');
    expect(await page.evaluate(() => document.cookie)).not.toContain('sm_owner_session');

    const headline = page.getByLabel('Headline');
    const original = await headline.inputValue();
    const edited = `${original} (owner test)`;
    try {
      await headline.fill(edited);
      await page.getByRole('button', { name: 'Save Profile Live' }).click();
      await expect(page.getByRole('alert').filter({ hasText: /saved|updated/i })).toBeVisible();

      const reply = await page.request.get('/api/v1/portfolio/profile');
      expect((await reply.json()).data.headline).toBe(edited);
    } finally {
      await headline.fill(original);
      await page.getByRole('button', { name: 'Save Profile Live' }).click();
      await expect
        .poll(async () => (await (await page.request.get('/api/v1/portfolio/profile')).json()).data.headline)
        .toBe(original);
    }

    await page.getByRole('button', { name: 'Sign Out' }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto('/admin/dashboard', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/admin\/login/);
    const after = await page.request.get('/api/v1/admin/audit-log');
    expect(after.status()).toBe(401);
  });
});
