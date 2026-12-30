import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

// One list of security headers for every way the built site is served: `vite preview` (used by the
// browser tests), the Docker static server (server.mjs) and Vercel (vercel.json, kept equal by a test).
const securityHeaders = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, './security-headers.json'), 'utf8'),
) as Record<string, string>;

// The commit this build was made from, so the Security page can link to the exact files it
// describes. Vercel and GitHub Actions both provide it; a local build has none.
const buildCommit = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA ?? '';

/**
 * `vite preview` answers every unknown page address with index.html. In this site index.html
 * is the home page already drawn, so every other page address gets app.html (the empty page)
 * instead, the same as the Docker server and Vercel do.
 */
function shellForOtherPages(): Plugin {
  const shell = path.resolve(import.meta.dirname, './dist/app.html');
  return {
    name: 'portfolio-shell-for-other-pages',
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const address = (req.url ?? '/').split(/[?#]/)[0] ?? '/';
        const isPage =
          (req.method === 'GET' || req.method === 'HEAD') &&
          address !== '/' &&
          !path.posix.basename(address).includes('.') &&
          !address.startsWith('/api/') &&
          address !== '/healthz' &&
          address !== '/readyz';
        if (isPage && fs.existsSync(shell)) {
          req.url = '/app.html';
        }
        next();
      });
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), shellForOtherPages()],
  define: {
    'import.meta.env.VITE_BUILD_COMMIT': JSON.stringify(buildCommit),
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 8080,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/healthz': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    headers: securityHeaders,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/healthz': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  // The second build (`vite build --ssr`, see scripts/prerender.mjs) makes one Node file that
  // draws the home page to HTML. Every package is bundled into it, so it runs without
  // depending on how Node resolves each package's module format.
  ssr: {
    noExternal: true,
  },
  build: {
    sourcemap: false,
    // The Node file that draws the home page needs no copy of the public folder.
    copyPublicDir: !isSsrBuild,
    chunkSizeWarningLimit: isSsrBuild ? 5000 : 900,
    rolldownOptions: isSsrBuild
      ? {}
      : {
      output: {
        codeSplitting: {
          // Long-lived vendor chunks: they change only when a package is upgraded, so a returning
          // visitor keeps them in the browser cache when only the app code changes.
          // The `$initial` tag keeps each vendor chunk to the code the first screen needs; parts
          // that only a later page uses (tabs, progress bars) load with that page.
          // three.js is NOT listed here on purpose: a group would pull helpers it shares with the
          // app shell into it and make every page download the 3D library up front.
          // Left alone, it is split into chunks that load only when a 3D scene is opened.
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](?:react|react-dom|react-router|scheduler)[\\/]/,
              priority: 30,
              tags: ['$initial'],
            },
            {
              name: 'vendor-mui',
              test: /node_modules[\\/](?:@mui|@emotion)[\\/]/,
              priority: 20,
              tags: ['$initial'],
            },
            {
              name: 'vendor-redux',
              test: /node_modules[\\/](?:@reduxjs|react-redux|redux|redux-thunk|reselect|immer)[\\/]/,
              priority: 10,
              tags: ['$initial'],
            },
            {
              // Every icon the site uses, in one small file. Without this group each icon that two
              // pages share becomes its own 1 KB file, and the home page asks for ten of them.
              name: 'icons',
              test: /node_modules[\\/]lucide-react[\\/]/,
              priority: 5,
            },
          ],
        },
      },
    },
  },
}));
