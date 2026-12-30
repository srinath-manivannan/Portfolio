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
