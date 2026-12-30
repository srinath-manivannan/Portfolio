/**
 * Number helpers that give the same results as Python's `round()` and `sum()`, so the browser
 * engines and the backend engines print the same scores.
 */

/**
 * Python's `round(value, digits)`: round half to even, decided on the exact value of the
 * double. `Number.prototype.toFixed` also works on the exact value but breaks exact ties
 * upward, so only exact ties need special care.
 */
export function pyRound(value: number, digits = 0): number {
  if (!Number.isFinite(value)) return value;
  const magnitude = Math.abs(value);
  const exact = magnitude.toFixed(Math.min(100, digits + 30));
  const point = exact.indexOf('.');
  const tail = exact.slice(point + 1 + digits);
  if (!/^50*$/.test(tail)) {
    return Number(value.toFixed(digits));
  }
  // Exact tie, e.g. round(0.125, 2): take the neighbour whose last digit is even.
  let scaled = BigInt(exact.slice(0, point + 1 + digits).replace('.', ''));
  if (scaled % 2n === 1n) scaled += 1n;
  const rounded = Number(scaled) / 10 ** digits;
  return value < 0 ? -rounded : rounded;
}

/**
 * Python 3.12+ `sum()` over floats (Neumaier compensated summation). Used where the Python
 * engine calls `sum()`, so both sides add in the same way.
 */
export function pySum(values: Iterable<number>): number {
  let total = 0;
  let compensation = 0;
  for (const x of values) {
    const t = total + x;
    if (Math.abs(total) >= Math.abs(x)) {
      compensation += total - t + x;
    } else {
      compensation += x - t + total;
    }
    total = t;
  }
  return compensation !== 0 && Number.isFinite(compensation) ? total + compensation : total;
}

/** Python's `f"{n:,}"` for a whole number: 1234567 -> "1,234,567" (not the Indian grouping). */
export function withThousands(value: number): string {
  return Math.trunc(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Milliseconds since `started` (a `performance.now()` value), two decimals. Measured, never estimated. */
export function msSince(started: number): number {
  return Number((performance.now() - started).toFixed(2));
}
