import { act } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_READY_ATTR } from '@/App';
import { makeStore } from '@/app/store';
import { renderHomePage } from '@/prerender/renderHomePage';
import { CLIENT_DRAWS_ATTR } from '@/prerender/shouldHydrate';
import { startApp, type StartedApp } from '@/prerender/startApp';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { FALLBACK_PROFILE } from '@/shared/api/fallbackData';
import { setRoleLens, toggleColorMode } from '@/shared/state/uiSlice';
import { viewport } from '@/test/viewport';

// The markup is made once, before any console spy is set: in this simulated browser the style
// engine prints a server-rendering hint for every styled element, which is not what is tested.
const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
const HOME_HTML = renderHomePage().html;
quiet.mockRestore();

const headline = (id: string): string => {
  const lens = FALLBACK_PROFILE.roleLenses.find((candidate) => candidate.id === id);
  if (!lens) throw new Error(`no role view "${id}"`);
  return lens.heroTitle;
};
const shownHeadline = (host: HTMLElement): string => (host.querySelector('h1')?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('starting the app in the page', () => {
  let problems: string[] = [];
  let host: HTMLDivElement;
  let root: Root | undefined;
  // Errors React recovers from by itself (it redraws that part) are reported on the window.
  const onReported = (event: ErrorEvent): void => {
    problems.push(`reported: ${event.message}`.slice(0, 240));
    event.preventDefault();
  };

  beforeEach(() => {
    setBackendAvailable(false);
    problems = [];
    // React reports every difference between the prerendered markup and its own first render
    // through console.error: text, structure and, in this development build, attributes too.
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      problems.push(args.map(String).join(' ').slice(0, 240));
    });
    window.addEventListener('error', onReported);
    host = document.createElement('div');
    document.body.appendChild(host);
    host.innerHTML = HOME_HTML;
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    act(() => root?.unmount());
    root = undefined;
    vi.restoreAllMocks();
    window.removeEventListener('error', onReported);
    host.remove();
    document.documentElement.removeAttribute(CLIENT_DRAWS_ATTR);
    window.history.replaceState({}, '', '/');
  });

  async function start(store = makeStore()): Promise<StartedApp> {
    let started: StartedApp | undefined;
    await act(async () => {
      started = startApp(host, store);
      await Promise.resolve();
    });
    if (!started) throw new Error('the app did not start');
    root = started.root;
    return started;
  }

  describe('on the ready-made home page', () => {
    it.each([
      ['a laptop', () => undefined],
      ['a phone', () => { viewport.width = 390; viewport.coarsePointer = true; }],
      ['a visitor who asked for less motion', () => { viewport.reducedMotion = true; }],
    ])('attaches on %s: the markup matches exactly, nothing is redrawn and nothing is reported', async (_device, setDevice) => {
      setDevice();
      const painted = host.querySelector('h1');
      expect(painted).not.toBeNull();

      expect(document.documentElement.hasAttribute(APP_READY_ATTR)).toBe(false);
      const started = await start();
      expect(started.mode).toBe('attached');
      expect(problems.slice(0, 3)).toEqual([]);
      // The heading that was painted first is still the same element: React attached to it.
      expect(host.querySelector('h1')).toBe(painted);
      // The page now says that its buttons work.
      expect(document.documentElement.hasAttribute(APP_READY_ATTR)).toBe(true);
    });

    it('takes the "app is running" mark away again when the app is removed', async () => {
      await start();
      expect(document.documentElement.hasAttribute(APP_READY_ATTR)).toBe(true);
      act(() => root?.unmount());
      root = undefined;
      expect(document.documentElement.hasAttribute(APP_READY_ATTR)).toBe(false);
    });

    it('after attaching, the page reacts to the device: the 3D button appears where 3D can run', async () => {
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        writable: true,
        value: (kind: string) => (kind.startsWith('webgl') ? {} : null),
      });
      Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 2 });
      expect(host.textContent).not.toContain('View in 3D');
      await start();
      expect(host.textContent).toContain('View in 3D');
      expect(problems.slice(0, 3)).toEqual([]);
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, writable: true, value: () => null });
    });

    it('attaches cleanly even when the store has already moved on, then shows the newer state', async () => {
      // The page is attached in parts. Here the store changes before any part is attached:
      // every part must still be read from the state the HTML was drawn from.
      const store = makeStore();
      const painted = host.querySelector('h1');
      let started: StartedApp | undefined;
      await act(async () => {
        started = startApp(host, store);
        store.dispatch(setRoleLens('fde'));
        await Promise.resolve();
      });
      root = started?.root;

      expect(problems.slice(0, 3)).toEqual([]);
      // Same element, new text: attached to the HTML first, then updated.
      expect(host.querySelector('h1')).toBe(painted);
      expect(shownHeadline(host)).toBe(headline('fde'));
    });

    it('a colour change that lands before the page body is attached still ends in the right state', async () => {
      // The theme reaches the page body from outside it. React cannot attach a part whose
      // surroundings changed first, so it draws that part anew. The visitor gets the right page.
      const store = makeStore();
      let started: StartedApp | undefined;
      await act(async () => {
        started = startApp(host, store);
        store.dispatch(toggleColorMode());
        await Promise.resolve();
      });
      root = started?.root;

      expect(host.querySelectorAll('h1')).toHaveLength(1);
      expect(shownHeadline(host)).toBe(headline('all'));
      expect(host.querySelector('[aria-label="Switch to light mode"]')).not.toBeNull();
      // Nothing worse than React's own "redrew this part" notice.
      expect(problems.filter((problem) => !/switch to client rendering|received an update before it finished hydrating/i.test(problem))).toEqual([]);
    });

    it('a role link whose gate did not run is attached too, and the role is applied right after', async () => {
      window.history.replaceState({}, '', '/?role=mern');
      const painted = host.querySelector('h1');
      const store = makeStore();
      const started = await start(store);

      expect(started.mode).toBe('attached');
      expect(problems.slice(0, 3)).toEqual([]);
      expect(host.querySelector('h1')).toBe(painted);
      expect(store.getState().ui.activeRoleLens).toBe('mern');
      expect(shownHeadline(host)).toBe(headline('mern'));
    });
  });

  describe('when the page must be drawn anew', () => {
    it('a role link hidden by the gate opens straight in that role and is shown again', async () => {
      window.history.replaceState({}, '', '/?role=fde');
      document.documentElement.setAttribute(CLIENT_DRAWS_ATTR, '');
      const painted = host.querySelector('h1');
      const headlines: string[] = [];
      const watcher = new MutationObserver(() => {
        const text = shownHeadline(host);
        if (text && headlines[headlines.length - 1] !== text) headlines.push(text);
      });
      watcher.observe(host, { childList: true, subtree: true, characterData: true });

      const store = makeStore();
      const started = await start(store);
      watcher.disconnect();

      expect(started.mode).toBe('drawn');
      expect(document.documentElement.hasAttribute(CLIENT_DRAWS_ATTR)).toBe(false);
      // A new heading, and the general headline was never put into the page.
      expect(host.querySelector('h1')).not.toBe(painted);
      expect(headlines).toEqual([headline('fde')]);
      expect(store.getState().ui.activeRoleLens).toBe('fde');
      expect(problems.slice(0, 3)).toEqual([]);
    });

    it('another page gets its own content, not the ready-made home page', async () => {
      window.history.replaceState({}, '', '/a-page-that-does-not-exist');
      const started = await start();
      expect(started.mode).toBe('drawn');
      expect(host.textContent).not.toContain(headline('all'));
    });

    it('an empty root is simply drawn into (every page except the home page arrives empty)', async () => {
      host.innerHTML = '';
      const started = await start();
      expect(started.mode).toBe('drawn');
      expect(shownHeadline(host)).toBe(headline('all'));
      expect(problems.slice(0, 3)).toEqual([]);
    });

    it('the owner area ignores a role in the address', async () => {
      window.history.replaceState({}, '', '/admin/login?role=fde');
      const store = makeStore();
      await start(store);
      expect(store.getState().ui.activeRoleLens).toBe('all');
    });
  });
});
