/**
 * Shows a measured duration. Rule engines often finish in a few hundredths of a
 * millisecond; "0 ms" would look like a missing value, so those read "< 0.1 ms".
 */
export function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return 'n/a';
  if (ms < 0.1) return '< 0.1 ms';
  if (ms < 10) return `${ms.toFixed(1)} ms`;
  return `${Math.round(ms)} ms`;
}
