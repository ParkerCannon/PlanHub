import { describe, expect, it } from "vitest";
import { buildForest } from "@/core/hierarchy";
import { createDocument } from "@/core/doc";
import {
  createStroke,
  strokeHitsPoint,
  strokePoints,
  thinPoints,
  whiteboardContentBounds,
} from "@/whiteboard/strokes";

describe("whiteboard strokes", () => {
  it("thins dense pointer samples while keeping stroke shape", () => {
    const points = Array.from({ length: 50 }, (_, i) => ({ x: i * 0.2, y: 0 }));
    const thinned = thinPoints(points);
    expect(thinned.length).toBeLessThan(points.length);
    expect(thinned[0]).toEqual({ x: 0, y: 0 });
    expect(thinned[thinned.length - 1]).toEqual({ x: 9.8, y: 0 });
  });

  it("stores local points with padded bounds and whiteboard scope", () => {
    const stroke = createStroke(
      [
        { x: 100, y: 200 },
        { x: 200, y: 240 },
      ],
      { variant: "pen", color: "#e6eaf2", strokeWidth: 4, z: 7 },
    );

    expect(stroke.scope).toBe("whiteboard");
    expect(stroke.type).toBe("stroke");
    expect(stroke.z).toBe(7);
    expect(stroke.opacity).toBe(1);
    expect(stroke.points.length).toBe(4);
    expect(stroke.x).toBeLessThan(100);
    expect(stroke.y).toBeLessThan(200);
    expect(stroke.width).toBeCloseTo(100 + stroke.strokeWidth + 4, 1);
    expect(stroke.height).toBeCloseTo(40 + stroke.strokeWidth + 4, 1);
    expect(strokePoints(stroke)).toEqual([
      { x: 100, y: 200 },
      { x: 200, y: 240 },
    ]);
  });

  it("defaults highlighters to a translucent opacity", () => {
    const stroke = createStroke([{ x: 0, y: 0 }, { x: 40, y: 10 }], {
      variant: "highlighter",
      color: "#fbbf24",
      strokeWidth: 22,
      z: 1,
    });
    expect(stroke.opacity).toBeCloseTo(0.34, 2);
  });

  it("hits only points near the stroke ink", () => {
    const stroke = createStroke(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      { variant: "pen", color: "#e6eaf2", strokeWidth: 4, z: 1 },
    );

    expect(strokeHitsPoint(stroke, { x: 50, y: 0 }, 0)).toBe(true);
    expect(strokeHitsPoint(stroke, { x: 50, y: 1.5 }, 0)).toBe(true);
    expect(strokeHitsPoint(stroke, { x: 50, y: 3 }, 0)).toBe(false);
    expect(strokeHitsPoint(stroke, { x: 50, y: 9 }, 0)).toBe(false);
    expect(strokeHitsPoint(stroke, { x: 50, y: 9 }, 8)).toBe(true);
    expect(strokeHitsPoint(stroke, { x: 500, y: 0 }, 8)).toBe(false);
  });

  it("computes union bounds for all strokes", () => {
    const a = createStroke([{ x: 0, y: 0 }, { x: 10, y: 0 }], {
      variant: "pen",
      color: "#fff",
      strokeWidth: 4,
      z: 1,
    });
    const b = createStroke([{ x: 200, y: 100 }, { x: 210, y: 100 }], {
      variant: "pen",
      color: "#fff",
      strokeWidth: 4,
      z: 2,
    });
    const bounds = whiteboardContentBounds([a, b], 10);
    expect(bounds).not.toBeNull();
    expect(bounds!.width).toBeGreaterThan(200);
    expect(bounds!.height).toBeGreaterThan(100);
  });

  it("keeps annotations out of the outline forest", () => {
    const doc = createDocument();
    const stroke = createStroke([{ x: 0, y: 0 }, { x: 10, y: 0 }], {
      variant: "pen",
      color: "#fff",
      strokeWidth: 4,
      z: 1,
    });
    doc.elements[stroke.id] = stroke;
    expect(buildForest(doc)).toEqual([]);
  });
});
