export interface Point {
  x: number;
  y: number;
}

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Shortens the line between two box centres so it runs from the edge of one box
 * to the edge of the other (with a small gap), so arrowheads stay visible.
 */
export function clipEdgeToBoxes(from: Point, to: Point, boxW: number, boxH: number, gap = 4): Segment {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
  const ux = dx / length;
  const uy = dy / length;
  // Distance from a box centre to its border along the line direction.
  const reachX = Math.abs(ux) > 1e-9 ? boxW / 2 / Math.abs(ux) : Number.POSITIVE_INFINITY;
  const reachY = Math.abs(uy) > 1e-9 ? boxH / 2 / Math.abs(uy) : Number.POSITIVE_INFINITY;
  const inset = Math.min(reachX, reachY) + gap;
  if (inset * 2 >= length) return { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
  return {
    x1: from.x + ux * inset,
    y1: from.y + uy * inset,
    x2: to.x - ux * inset,
    y2: to.y - uy * inset,
  };
}

export interface GridNode {
  id: string;
  col: number;
  row: number;
}

export interface DiagramLayout {
  width: number;
  height: number;
  boxW: number;
  boxH: number;
  /** Top-left corner and centre of each node's box, by node id. */
  boxes: Map<string, { x: number; y: number; cx: number; cy: number }>;
}

interface DiagramMetrics {
  boxW: number;
  boxH: number;
  padX: number;
  padY: number;
  stepAcross: number;
  stepDown: number;
}

/** Wide screens: the flow runs left to right. */
const WIDE: DiagramMetrics = { boxW: 152, boxH: 58, padX: 24, padY: 20, stepAcross: 190, stepDown: 92 };

/**
 * Phones: the flow runs top to bottom. Two boxes side by side plus the gap for an arrow
 * come to 312 units, so the drawing is shown at close to full size on a 360 to 430 px screen.
 */
const NARROW: DiagramMetrics = { boxW: 136, boxH: 58, padX: 8, padY: 12, stepAcross: 160, stepDown: 92 };

/**
 * Places the nodes of an architecture diagram.
 *
 * On a wide screen the flow runs left to right (columns across, rows down). On a phone the
 * same grid is turned: the flow runs top to bottom, so the diagram is narrow enough to read
 * without shrinking the text or scrolling sideways.
 */
export function layoutDiagram(nodes: readonly GridNode[], vertical: boolean): DiagramLayout {
  const m = vertical ? NARROW : WIDE;
  const maxCol = Math.max(0, ...nodes.map((node) => node.col));
  const maxRow = Math.max(0, ...nodes.map((node) => node.row));
  const across = vertical ? maxRow : Math.max(2, maxCol);
  const down = vertical ? maxCol : Math.max(1, maxRow);
  const boxes = new Map<string, { x: number; y: number; cx: number; cy: number }>();
  for (const node of nodes) {
    const x = m.padX + (vertical ? node.row : node.col) * m.stepAcross;
    const y = m.padY + (vertical ? node.col : node.row) * m.stepDown;
    boxes.set(node.id, { x, y, cx: x + m.boxW / 2, cy: y + m.boxH / 2 });
  }
  return {
    width: m.padX * 2 + across * m.stepAcross + m.boxW,
    height: m.padY * 2 + down * m.stepDown + m.boxH,
    boxW: m.boxW,
    boxH: m.boxH,
    boxes,
  };
}

/** The diagram in words, for people who cannot see it: "A to B. B to C." */
export function describeFlow(
  nodes: readonly { id: string; label: string }[],
  edges: readonly { from: string; to: string }[],
): string {
  const label = new Map(nodes.map((node) => [node.id, node.label]));
  return edges
    .map((edge) => [label.get(edge.from), label.get(edge.to)])
    .filter((pair): pair is [string, string] => Boolean(pair[0] && pair[1]))
    .map(([from, to]) => `${from} to ${to}.`)
    .join(' ');
}
