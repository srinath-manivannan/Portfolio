import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

/**
 * Two kinds of tests, each in the environment it needs:
 *  - logic:      plain TypeScript (engines, rules, services). Runs in Node, no browser objects.
 *  - components: React components rendered into a simulated page (jsdom).
 *
 * `npm run test` runs both. `npm run test:coverage` also writes coverage/index.html and fails
 * when coverage drops below the floors set here.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    globals: true,
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: ['text-summary', 'html', 'json-summary'],
      // Floors, set a little under what the tests reach today. A change that drops coverage
      // below them fails `npm run test:coverage`, and so fails CI.
      thresholds: { statements: 94, branches: 85, functions: 91, lines: 95 },
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/**/*.d.ts',
        'src/**/*.types.ts',
        'src/main.tsx',
        'src/test/**',
        // Scene files that draw with WebGL. The simulated page has no graphics context, so these
        // are loaded and driven by the browser tests (Playwright) instead. Everything around
        // them (rig maths, pose logic, device tiers, the picture-to-3D handover) is tested here.
        'src/three/avatar/RiggedAvatar.tsx',
        'src/features/portfolio/HeroAvatar3DStage.tsx',
        'src/features/portfolio/AvatarStageProps.tsx',
        'src/features/portfolio/AvatarStudioStandee.tsx',
        'src/features/warehouse/WarehouseCanvas3D.tsx',
        'src/features/warehouse/WarehouseFacility3D.tsx',
        'src/features/warehouse/WarehouseRack3D.tsx',
      ],
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'logic',
          environment: 'node',
          include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'components',
          environment: 'jsdom',
          // Component tests type and click through whole forms. A CI machine can be several
          // times slower than a laptop, so the limit is far above the slowest test (under 2 s on a laptop).
          testTimeout: 20_000,
          include: ['src/**/*.test.tsx'],
          setupFiles: ['./src/test/setup.ts'],
        },
      },
    ],
  },
});
