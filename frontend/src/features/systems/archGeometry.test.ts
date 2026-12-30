import { describe, expect, it } from 'vitest';
import { clipEdgeToBoxes, describeFlow, layoutDiagram } from '@/features/systems/archGeometry';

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


const GRID = [
  { id: 'a', col: 0, row: 0 },
  { id: 'b', col: 1, row: 0 },
  { id: 'c', col: 2, row: 0 },
  { id: 'd', col: 1, row: 1 },
];

describe('layoutDiagram', () => {
  it('on a wide screen the flow runs left to right', () => {
    const layout = layoutDiagram(GRID, false);
    const a = layout.boxes.get('a');
    const b = layout.boxes.get('b');
    const d = layout.boxes.get('d');
    expect(a && b && b.x > a.x && b.y === a.y).toBe(true);
    expect(b && d && d.x === b.x && d.y > b.y).toBe(true);
    expect(layout.width).toBe(24 * 2 + 2 * 190 + 152);
    expect(layout.height).toBe(20 * 2 + 1 * 92 + 58);
  });

  it('on a phone the same grid is turned so the flow runs top to bottom', () => {
    const layout = layoutDiagram(GRID, true);
    const a = layout.boxes.get('a');
    const b = layout.boxes.get('b');
    const d = layout.boxes.get('d');
    expect(a && b && b.y > a.y && b.x === a.x).toBe(true);
    expect(b && d && d.y === b.y && d.x > b.x).toBe(true);
  });

  it('a turned diagram with two rows is 312 units wide, close to full size on a phone', () => {
    const layout = layoutDiagram(GRID, true);
    expect(layout.width).toBe(8 * 2 + 1 * 160 + 136);
    // A 360 px phone leaves about 268 px for the drawing: the 13 px labels stay above 11 px.
    expect((268 / layout.width) * 13).toBeGreaterThan(11);
  });

  it('a turned diagram leaves room for an arrow between two boxes side by side', () => {
    const layout = layoutDiagram(GRID, true);
    const b = layout.boxes.get('b');
    const d = layout.boxes.get('d');
    if (!b || !d) throw new Error('missing box');
    expect(d.x - (b.x + layout.boxW)).toBeGreaterThanOrEqual(24);
  });

  it('no two boxes overlap in either direction', () => {
    for (const vertical of [false, true]) {
      const layout = layoutDiagram(GRID, vertical);
      const boxes = [...layout.boxes.values()];
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const first = boxes[i];
          const second = boxes[j];
          if (!first || !second) throw new Error('missing box');
          const apartX = Math.abs(first.x - second.x) >= layout.boxW;
          const apartY = Math.abs(first.y - second.y) >= layout.boxH;
          expect(apartX || apartY).toBe(true);
        }
      }
    }
  });

  it('every box stays inside the drawing', () => {
    for (const vertical of [false, true]) {
      const layout = layoutDiagram(GRID, vertical);
      for (const box of layout.boxes.values()) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + layout.boxW).toBeLessThanOrEqual(layout.width);
        expect(box.y + layout.boxH).toBeLessThanOrEqual(layout.height);
      }
    }
  });

  it('an empty diagram still has a size', () => {
    const layout = layoutDiagram([], true);
    expect(layout.boxes.size).toBe(0);
    expect(layout.width).toBeGreaterThan(0);
    expect(layout.height).toBeGreaterThan(0);
  });
});

describe('describeFlow', () => {
  it('reads the links out as sentences', () => {
    const nodes = [
      { id: 'q', label: 'User Query' },
      { id: 'w', label: 'CF Worker' },
      { id: 'e', label: 'Eval Gate' },
    ];
    const edges = [
      { from: 'q', to: 'w' },
      { from: 'w', to: 'e' },
    ];
    expect(describeFlow(nodes, edges)).toBe('User Query to CF Worker. CF Worker to Eval Gate.');
  });

  it('leaves out a link whose box does not exist', () => {
    expect(describeFlow([{ id: 'q', label: 'User Query' }], [{ from: 'q', to: 'missing' }])).toBe('');
  });
});
