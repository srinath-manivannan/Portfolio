/**
 * Draws the home page to HTML at build time, so the first screen is in the file the browser
 * downloads and can be shown before any script has loaded.
 *
 * It renders the same components as the running site, with the same store and theme. The
 * styles those components need are collected and returned as <style> tags; the browser's
 * style engine recognises them and does not add them a second time.
 *
 * Runs in Node only (see scripts/prerender.mjs). It is never part of the site's own bundle.
 */
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import createEmotionServer from '@emotion/server/create-instance';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { renderToString } from 'react-dom/server';
import { Provider } from 'react-redux';
import { StaticRouter } from 'react-router';
import { AppRoutes } from '@/App';
import { makeStore } from '@/app/store';
import { buildAppTheme } from '@/shared/theme/theme';

export interface PrerenderedPage {
  /** Markup that goes inside <div id="root">. */
  html: string;
  /** <style> tags with exactly the styles that markup uses. */
  styleTags: string;
}

/** The address this module draws. Only the home page is prerendered. */
export const PRERENDERED_PATH = '/';

export function renderHomePage(): PrerenderedPage {
  // The same key ("css") as the style engine uses in the browser, so the class names match.
  const cache = createCache({ key: 'css' });
  const { extractCriticalToChunks, constructStyleTagsFromChunks } = createEmotionServer(cache);

  const html = renderToString(
    <CacheProvider value={cache}>
      <Provider store={makeStore()}>
        <ThemeProvider theme={buildAppTheme('light')}>
          <CssBaseline />
          <StaticRouter location={PRERENDERED_PATH}>
            <AppRoutes />
          </StaticRouter>
        </ThemeProvider>
      </Provider>
    </CacheProvider>,
  );

  return { html, styleTags: constructStyleTagsFromChunks(extractCriticalToChunks(html)) };
}
