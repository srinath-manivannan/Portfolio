import { describe, expect, it } from 'vitest';
import { clipEdgeToBoxes } from '@/features/systems/archGeometry';

describe('clipEdgeToBoxes', () => {
  it('starts and ends on the box borders for a horizontal link', () => {
    const seg = clipEdgeToBoxes({ x: 100, y: 50 }, { x: 290, y: 50 }, 152, 58, 4);
    expect(seg).toEqual({ x1: 180, y1: 50, x2: 210, y2: 50 });
  });

  it('uses the top and bottom borders for a vertical link', () => {
    const seg = clipEdgeToBoxes({ x: 100, y: 50 }, { x: 100, y: 142 }, 152, 58, 4);
    expect(seg.x1).toBe(100);
    expect(seg.y1).toBeCloseTo(83, 6);
    expect(seg.y2).toBeCloseTo(109, 6);
  });

  it('keeps the direction for a diagonal link and stays outside both boxes', () => {
    const from = { x: 100, y: 50 };
    const to = { x: 290, y: 142 };
    const seg = clipEdgeToBoxes(from, to, 152, 58, 4);
    const slope = (to.y - from.y) / (to.x - from.x);
    expect((seg.y2 - seg.y1) / (seg.x2 - seg.x1)).toBeCloseTo(slope, 6);
    expect(Math.abs(seg.y1 - from.y)).toBeGreaterThanOrEqual(29);
    expect(Math.abs(seg.y2 - to.y)).toBeGreaterThanOrEqual(29);
  });

  it('falls back to the full line when the boxes are too close', () => {
    const seg = clipEdgeToBoxes({ x: 0, y: 0 }, { x: 40, y: 0 }, 152, 58);
    expect(seg).toEqual({ x1: 0, y1: 0, x2: 40, y2: 0 });
  });
});
