import { test as base, expect } from '@playwright/test';

/**
 * Every browser test runs as a stated kind of device, not as "whatever this machine is".
 *
 * The site decides from the processor count and memory whether 3D starts by itself. A test
 * machine with 2 cores would only ever see the still pictures, and one with 4 only the 3D
 * scenes; the same test would check different pages on a laptop and on CI. So each test
 * pins what the browser reports:
 *
 *  - `typical` (default): 4 cores, 4 GB. 3D starts by itself. This is what most visitors get.
 *  - `weak`: 2 cores, 2 GB. Still pictures, with a button to start 3D.
 *
 * A test or a group picks the other kind with `test.use({ deviceClass: 'weak' })`.
 */
export type DeviceClass = 'typical' | 'weak';

const HARDWARE: Record<DeviceClass, { cores: number; memoryGb: number }> = {
  typical: { cores: 4, memoryGb: 4 },
  weak: { cores: 2, memoryGb: 2 },
};

export const test = base.extend<{ deviceClass: DeviceClass }>({
  deviceClass: ['typical', { option: true }],
  // The second argument hands the prepared context to the test (Playwright calls it `use`;
  // named differently here because the lint rule for React hooks reserves that word).
  context: async ({ context, deviceClass }, provide) => {
    await context.addInitScript((hardware) => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => hardware.cores });
      Object.defineProperty(navigator, 'deviceMemory', { configurable: true, get: () => hardware.memoryGb });
    }, HARDWARE[deviceClass]);
    await provide(context);
  },
});

export { expect };
export type { Page } from '@playwright/test';
