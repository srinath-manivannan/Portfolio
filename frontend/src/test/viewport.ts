/**
 * What the simulated page reports about the device. A test changes these to act as a phone,
 * a laptop, or a visitor who asked for less motion.
 */
export const viewport = {
  width: 1280,
  /** The visitor asked the system for less motion. Off by default, like most devices. */
  reducedMotion: false,
  /** Touch screen (true) or mouse / trackpad (false). */
  coarsePointer: false,
};

export function setViewportWidth(width: number): void {
  viewport.width = width;
}

export function resetViewport(): void {
  viewport.width = 1280;
  viewport.reducedMotion = false;
  viewport.coarsePointer = false;
}

/** Answers a CSS media query the way a browser with the settings above would. */
export function mediaMatches(query: string): boolean {
  if (query.includes('prefers-reduced-motion')) return viewport.reducedMotion;
  if (query.includes('prefers-color-scheme')) return false;
  if (query.includes('pointer: coarse')) return viewport.coarsePointer;
  if (query.includes('pointer: fine')) return !viewport.coarsePointer;
  const min = /\(min-width:\s*(\d+(?:\.\d+)?)px\)/.exec(query);
  const max = /\(max-width:\s*(\d+(?:\.\d+)?)px\)/.exec(query);
  return (!min || viewport.width >= Number(min[1])) && (!max || viewport.width <= Number(max[1]));
}
