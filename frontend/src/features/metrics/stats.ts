/**
 * Small-sample statistics used on the Metrics page.
 *
 * The Wilson score interval gives an honest range for a pass rate measured on a
 * small test set (for example 38 correct out of 40), and behaves well near 0% and 100%.
 */

export interface RateInterval {
  rate: number;
  low: number;
  high: number;
}

const Z_95 = 1.959963984540054;

export function wilsonInterval(successes: number, total: number, z: number = Z_95): RateInterval {
  if (!Number.isFinite(successes) || !Number.isFinite(total) || total <= 0) {
    return { rate: 0, low: 0, high: 0 };
  }
  const k = Math.min(Math.max(successes, 0), total);
  const p = k / total;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const centre = (p + z2 / (2 * total)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total))) / denom;
  return {
    rate: p,
    low: Math.max(0, centre - half),
    high: Math.min(1, centre + half),
  };
}

export function formatPercent(rate: number, digits = 0): string {
  return `${(rate * 100).toFixed(digits)}%`;
}
