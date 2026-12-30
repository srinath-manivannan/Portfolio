import fs from 'node:fs';
import { defineConfig } from '@playwright/test';

const localChrome =
  '/home/admin-123/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell';
const resolvedExecutable =
  process.env.CHROME_PATH || (fs.existsSync(localChrome) ? localChrome : undefined);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:4173',
    headless: true,
    screenshot: 'only-on-failure',
    launchOptions: {
      ...(resolvedExecutable ? { executablePath: resolvedExecutable } : {}),
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-crash-reporter',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
      ],
    },
  },
});
