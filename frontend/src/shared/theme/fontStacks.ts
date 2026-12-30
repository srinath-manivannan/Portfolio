/**
 * The font lists of the site, in one place.
 *
 * Each list names the real font first, then its two stand-ins (see the end of fonts.css):
 * fonts the device already has, resized to the real font's widths, so text does not move
 * when the real font arrives. The same lists are written in index.css for plain CSS;
 * a test keeps the two in step.
 */
export const FONT_SANS =
  '"Inter Variable", "Inter", "Inter Fallback Roboto", "Inter Fallback", system-ui, -apple-system, sans-serif';

export const FONT_DISPLAY =
  '"Space Grotesk Variable", "Space Grotesk", "Space Grotesk Fallback Roboto", "Space Grotesk Fallback", system-ui, sans-serif';
