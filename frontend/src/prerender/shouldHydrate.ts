/**
 * Set on <html> by the one-line gate script in the prerendered page (scripts/prerender-lib.mjs,
 * `GATE_SCRIPT`) when the address asks for something other than the plain home page. While it
 * is set, the ready-made page stays hidden. Same name as `CLIENT_DRAWS_ATTR` there.
 */
export const CLIENT_DRAWS_ATTR = 'data-client-draws';

/**
 * True when React should attach to the HTML that came with the page instead of drawing it anew.
 *
 * That HTML is the home page drawn at build time, in its plain form. It is only reused when
 * the gate has not hidden it, the address is exactly the home page, and no developer switch
 * (`?studio`) changes what the first render shows. In every other case the app clears the
 * root and draws the page itself.
 *
 * A role link (`?role=fde`) is normally stopped by the gate. Should the gate not have run,
 * the ready-made page is reused and the role is applied right after, as a visitor's click would.
 */
export function shouldHydrate(
  root: Element,
  location: Pick<Location, 'pathname' | 'search'>,
  page: Pick<Element, 'hasAttribute'> = document.documentElement,
): boolean {
  return (
    root.hasChildNodes() &&
    !page.hasAttribute(CLIENT_DRAWS_ATTR) &&
    location.pathname === '/' &&
    !new URLSearchParams(location.search).has('studio')
  );
}
