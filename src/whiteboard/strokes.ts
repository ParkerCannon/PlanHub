import { elementRect, rectsIntersect } from "@/core/geometry";
import { newId } from "@/core/ids";
import { TEXT_COLORS } from "@/core/palette";
import type { CanvasElement, Rect as WorldRect, StrokeElement, Vec } from "@/core/types";

export type StrokeVariant = StrokeElement["variant"];

export const PEN_WIDTHS = [2, 4, 8, 14];
export const HIGHLIGHTER_WIDTHS = [14, 22, 34, 48];
export const DEFAULT_PEN_WIDTH = 4;
export const DEFAULT_HIGHLIGHTER_WIDTH = 22;
export const HIGHLIGHTER_OPACITY = 0.34;

export const WHITEBOARD_COLORS = TEXT_COLORS;
export const DEFAULT_PEN_COLOR = "#e6eaf2";
export const DEFAULT_HIGHLIGHTER_COLOR = "#fbbf24";

const MIN_POINT_DISTANCE = 1.5;
const BOUNDS_PADDING = 2;

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Thin dense pointer samples so strokes stay smooth without huge JSON. */
export function thinPoints(
  points: Vec[],
  minDistance = MIN_POINT_DISTANCE,
): Vec[] {
  const result: Vec[] = [];
  for (const point of points) {
    const last = result[result.length - 1];
    if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= minDistance) {
      result.push(point);
    }
  }
  // Always keep the release point so the stroke ends where the pen lifted.
  const end = points[points.length - 1];
  const last = result[result.length - 1];
  if (end && (!last || end.x !== last.x || end.y !== last.y)) {
    result.push(end);
  }
  return result;
}

function pointSegmentDistanceSq(p: Vec, a: Vec, b: Vec): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-9) {
    const dx = p.x - a.x;
    const dy = p.y - a.y;
    return dx * dx + dy * dy;
  }
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq),
  );
  const dx = p.x - (a.x + abx * t);
  const dy = p.y - (a.y + aby * t);
  return dx * dx + dy * dy;
}

/** Build a whiteboard-scoped stroke with local coordinates and tight bounds. */
export function createStroke(
  points: Vec[],
  options: {
    variant: StrokeVariant;
    color: string;
    strokeWidth: number;
    opacity?: number;
    z: number;
  },
): StrokeElement {
  const samples = thinPoints(points);
  const first = samples[0] ?? { x: 0, y: 0 };
  // A single tap still becomes a visible round dot.
  const usable =
    samples.length > 1
      ? samples
      : [first, { x: first.x + 0.01, y: first.y + 0.01 }];

  const pad = options.strokeWidth / 2 + BOUNDS_PADDING;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const point of usable) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  const x = round(minX - pad);
  const y = round(minY - pad);
  const flat: number[] = [];
  for (const point of usable) {
    flat.push(round(point.x - x), round(point.y - y));
  }

  return {
    id: newId("stroke"),
    type: "stroke",
    x,
    y,
    width: round(maxX - minX + pad * 2),
    height: round(maxY - minY + pad * 2),
    rotation: 0,
    z: options.z,
    scope: "whiteboard",
    points: flat,
    color: options.color,
    strokeWidth: options.strokeWidth,
    opacity:
      options.opacity ??
      (options.variant === "highlighter" ? HIGHLIGHTER_OPACITY : 1),
    variant: options.variant,
  };
}

/** Expand a stroke's flat local points back into world coordinates. */
export function strokePoints(el: StrokeElement): Vec[] {
  const result: Vec[] = [];
  for (let i = 0; i + 1 < el.points.length; i += 2) {
    result.push({ x: el.x + el.points[i], y: el.y + el.points[i + 1] });
  }
  return result;
}

/** True when a world-space point lies within `tolerance` of the stroke's ink. */
export function strokeHitsPoint(
  el: StrokeElement,
  point: Vec,
  tolerance = 0,
): boolean {
  const pad = el.strokeWidth / 2 + tolerance;
  if (
    point.x < el.x - tolerance ||
    point.x > el.x + el.width + tolerance ||
    point.y < el.y - tolerance ||
    point.y > el.y + el.height + tolerance
  ) {
    return false;
  }

  const limitSq = pad * pad;
  const pts = el.points;
  if (pts.length < 4) {
    const a: Vec = { x: el.x + (pts[0] ?? 0), y: el.y + (pts[1] ?? 0) };
    return pointSegmentDistanceSq(point, a, a) <= limitSq;
  }

  let a: Vec = { x: el.x + pts[0], y: el.y + pts[1] };
  for (let i = 2; i + 1 < pts.length; i += 2) {
    const b: Vec = { x: el.x + pts[i], y: el.y + pts[i + 1] };
    if (pointSegmentDistanceSq(point, a, b) <= limitSq) return true;
    a = b;
  }
  return false;
}

export function strokeHitsRect(el: StrokeElement, rect: WorldRect): boolean {
  return rectsIntersect(elementRect(el), rect);
}

/** Union bounds of whiteboard annotations, or null when there are none. */
export function whiteboardContentBounds(
  elements: CanvasElement[],
  padding = 0,
): WorldRect | null {
  if (!elements.length) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const el of elements) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.width);
    maxY = Math.max(maxY, el.y + el.height);
  }
  return {
    x: minX - padding,
    y: minY - padding,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
  };
}
