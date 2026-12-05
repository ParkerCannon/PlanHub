import type { CanvasElement, Doc, Edge, Rect, Vec } from "@/core/types";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function elementRect(el: CanvasElement): Rect {
  return { x: el.x, y: el.y, width: el.width, height: el.height };
}

export function elementCenter(el: CanvasElement): Vec {
  return { x: el.x + el.width / 2, y: el.y + el.height / 2 };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/**
 * Finds the point on the border of `rect` that lies on the ray from the
 * rectangle center toward `towards`. Used to trim connectors to shape edges.
 */
export function borderPoint(rect: Rect, towards: Vec): Vec {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const dx = towards.x - cx;
  const dy = towards.y - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const angle = Math.atan2(dy, dx);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hw = rect.width / 2;
  const hh = rect.height / 2;
  const tx = Math.abs(cos) < 1e-6 ? Number.POSITIVE_INFINITY : hw / Math.abs(cos);
  const ty = Math.abs(sin) < 1e-6 ? Number.POSITIVE_INFINITY : hh / Math.abs(sin);
  const t = Math.min(tx, ty);
  return { x: cx + cos * t, y: cy + sin * t };
}

export function edgeGeometry(doc: Doc, edge: Edge): { from: Vec; to: Vec } | null {
  const fromEl = doc.elements[edge.from];
  const toEl = doc.elements[edge.to];
  if (!fromEl || !toEl) return null;
  const fromCenter = elementCenter(fromEl);
  const toCenter = elementCenter(toEl);
  return {
    from: borderPoint(elementRect(fromEl), toCenter),
    to: borderPoint(elementRect(toEl), fromCenter),
  };
}

export function normalizeRect(a: Vec, b: Vec): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}
