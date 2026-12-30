import { describe, expect, it } from 'vitest';
import { formatMs } from './formatMs';

describe('formatMs', () => {
  it.each([
    [0, '< 0.1 ms'],
    [0.04, '< 0.1 ms'],
    [0.1, '0.1 ms'],
    [1.26, '1.3 ms'],
    [9.94, '9.9 ms'],
    [10, '10 ms'],
    [212.4, '212 ms'],
    [-1, 'n/a'],
    [Number.NaN, 'n/a'],
  ])('formats %s as %s', (ms, text) => {
    expect(formatMs(ms)).toBe(text);
  });
});
