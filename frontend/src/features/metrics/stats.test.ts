import { describe, expect, it } from 'vitest';
import { formatPercent, wilsonInterval } from '@/features/metrics/stats';

describe('wilsonInterval', () => {
  it('matches the known 95% interval for 38 of 40', () => {
    const r = wilsonInterval(38, 40);
    expect(r.rate).toBeCloseTo(0.95, 6);
    expect(r.low).toBeCloseTo(0.835, 3);
    expect(r.high).toBeCloseTo(0.9862, 3);
  });

  it('matches the known 95% interval for 39 of 40', () => {
    const r = wilsonInterval(39, 40);
    expect(r.rate).toBeCloseTo(0.975, 6);
    expect(r.low).toBeCloseTo(0.8712, 3);
    expect(r.high).toBeCloseTo(0.9956, 3);
  });

  it('stays inside 0..1 at the edges and narrows as the sample grows', () => {
    const all = wilsonInterval(40, 40);
    expect(all.high).toBe(1);
    expect(all.low).toBeGreaterThan(0.9);
    const none = wilsonInterval(0, 40);
    expect(none.low).toBe(0);
    expect(none.high).toBeLessThan(0.1);
    const small = wilsonInterval(19, 20);
    const large = wilsonInterval(950, 1000);
    expect(large.high - large.low).toBeLessThan(small.high - small.low);
  });

  it('returns zeros for an empty or invalid sample', () => {
    expect(wilsonInterval(3, 0)).toEqual({ rate: 0, low: 0, high: 0 });
    expect(wilsonInterval(Number.NaN, 10)).toEqual({ rate: 0, low: 0, high: 0 });
  });

  it('clamps successes to the sample size', () => {
    expect(wilsonInterval(50, 40).rate).toBe(1);
    expect(wilsonInterval(-3, 40).rate).toBe(0);
  });
});

describe('formatPercent', () => {
  it('formats a rate as a percentage', () => {
    expect(formatPercent(0.975, 1)).toBe('97.5%');
    expect(formatPercent(0.835)).toBe('84%');
  });
});
