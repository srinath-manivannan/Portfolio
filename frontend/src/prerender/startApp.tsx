import { StrictMode } from 'react';
import { createRoot, hydrateRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { App } from '@/App';
import type { AppStore } from '@/app/store';
import { CLIENT_DRAWS_ATTR, shouldHydrate } from '@/prerender/shouldHydrate';
import { roleFromAddress } from '@/shared/state/roleFromAddress';
import { setRoleLens } from '@/shared/state/uiSlice';

export interface StartedApp {
  /** `attached`: React took over the ready-made home page. `drawn`: it drew the page itself. */
  mode: 'attached' | 'drawn';
  root: Root;
}

/**
 * Starts the app in the page, in one of two ways.
 *
 * - The home page arrived already drawn (see scripts/prerender.mjs): React attaches to it.
 *   While it attaches, every component reads the state the page was drawn from
 *   (`serverState`), not the live store. The page is attached in parts, and the store may
 *   change between two parts (a role taken from the address, fresh data from the server);
 *   without that fixed snapshot the later parts would no longer match the HTML. React
 *   applies the newer state right after.
 * - Anything else (another page, a role link, the developer switch): the root is cleared and
 *   the app draws the page. A role named in the address is set before the first render, so
 *   the page opens in that view at once.
 */
export function startApp(
  rootEl: HTMLElement,
  store: AppStore,
  location: Pick<Location, 'pathname' | 'search'> = window.location,
  page: Pick<Element, 'hasAttribute' | 'removeAttribute'> = document.documentElement,
): StartedApp {
  if (shouldHydrate(rootEl, location, page)) {
    const drawnFrom = store.getState();
    const root = hydrateRoot(
      rootEl,
      <StrictMode>
        <Provider store={store} serverState={drawnFrom}>
          <App />
        </Provider>
      </StrictMode>,
    );
    return { mode: 'attached', root };
  }

  const role = roleFromAddress(location);
  if (role) store.dispatch(setRoleLens(role));
  // Whatever is in the root belongs to another address or another role view.
  rootEl.replaceChildren();
  // Show the root again, in case the gate had hidden it.
  page.removeAttribute(CLIENT_DRAWS_ATTR);
  const root = createRoot(rootEl);
  root.render(
    <StrictMode>
      <Provider store={store}>
        <App />
      </Provider>
    </StrictMode>,
  );
  return { mode: 'drawn', root };
}
