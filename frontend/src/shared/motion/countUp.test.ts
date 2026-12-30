import { describe, expect, it } from 'vitest';
import { formatCount, splitCountValue } from '@/shared/motion/countUp';

describe('splitCountValue', () => {
  it('keeps the text around the number', () => {
    expect(splitCountValue('~420 ms')).toEqual({ prefix: '~', target: 420, decimals: 0, suffix: ' ms' });
    expect(splitCountValue('97.5%')).toEqual({ prefix: '', target: 97.5, decimals: 1, suffix: '%' });
    expect(splitCountValue('<300 ms')).toEqual({ prefix: '<', target: 300, decimals: 0, suffix: ' ms' });
    expect(splitCountValue('-55%')).toEqual({ prefix: '-', target: 55, decimals: 0, suffix: '%' });
    expect(splitCountValue('15+ states')).toEqual({ prefix: '', target: 15, decimals: 0, suffix: '+ states' });
    expect(splitCountValue('1,892')?.target).toBe(1892);
  });

  it('returns null when there is nothing to count', () => {
    expect(splitCountValue('Live')).toBeNull();
    expect(splitCountValue('')).toBeNull();
  });
});

describe('formatCount', () => {
  it('ends on exactly the original value', () => {
    ['~420 ms', '97.5%', '<300 ms', '-55%', '992', '15+ states'].forEach((value) => {
      const parts = splitCountValue(value);
      expect(parts).not.toBeNull();
      if (parts) expect(formatCount(parts, 1)).toBe(value);
    });
  });

  it('starts at zero and never overshoots', () => {
    const parts = splitCountValue('97.5%');
    if (!parts) throw new Error('expected parts');
    expect(formatCount(parts, 0)).toBe('0.0%');
    expect(formatCount(parts, 0.5)).toBe('85.3%');
    expect(formatCount(parts, 7)).toBe('97.5%');
  });
});
