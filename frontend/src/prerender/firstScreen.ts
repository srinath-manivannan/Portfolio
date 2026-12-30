/**
 * The id of an empty mark that stands right after the home page's first section.
 *
 * The ready-made home page names this id in its head (WAIT_FOR_FIRST_SCREEN in
 * scripts/prerender-lib.mjs): the browser draws nothing until the element with this id is
 * in the page. The mark comes after the first section, so by then everything on the first
 * screen has arrived and the first picture has the headline in it. Naming the section
 * itself would not do: the browser counts an element as there from its opening tag on.
 * A unit test keeps the two names equal, and the build stops when the drawn page has no
 * such mark.
 */
export const FIRST_SCREEN_END_ID = 'first-screen-end';
