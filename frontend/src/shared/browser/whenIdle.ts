/**
 * Runs `task` once the browser has drawn the page and has nothing urgent to do.
 * Returns a function that cancels the task if it has not run yet.
 *
 * Used for work the first screen does not need, so it does not compete with drawing it.
 * Browsers without an idle signal (Safari) get a short fixed delay instead.
 */
export function whenIdle(task: () => void, latestMs = 2000): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(task, { timeout: latestMs });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(task, 200);
  return () => window.clearTimeout(id);
}
