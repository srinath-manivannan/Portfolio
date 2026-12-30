import { useSyncExternalStore } from 'react';

const neverChanges = (): (() => void) => () => undefined;

/**
 * False while a component is drawn at build time (to HTML) and during the first pass in the
 * browser that attaches React to that HTML; true in every other render.
 *
 * The home page is drawn to HTML when the site is built. The browser's first pass over that
 * HTML must produce exactly the same markup, so anything that depends on the device (screen,
 * motion setting, graphics support) waits for this to turn true. On a page that was not
 * prerendered it is true from the very first render, so nothing is delayed there.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
}
