import { describe, expect, it } from "vitest";
import {
  canvasElements,
  createDocument,
  createShape,
  createSticky,
  isCanvasVisible,
} from "@/core/doc";

describe("canvas visibility", () => {
  it("treats elements without a scope as canvas content", () => {
    const sticky = createSticky(0, 0);
    expect(sticky.scope).toBeUndefined();
    expect(isCanvasVisible(sticky)).toBe(true);
  });

  it("hides topic-scoped elements from the canvas", () => {
    const topic = createShape("rect", 0, 0);
    topic.scope = "topic";
    expect(isCanvasVisible(topic)).toBe(false);
  });

  it("collects only canvas-visible elements", () => {
    const doc = createDocument();
    const canvasSticky = createSticky(10, 10);
    const topicShape = createShape("ellipse", 0, 0);
    topicShape.scope = "topic";
    doc.elements[canvasSticky.id] = canvasSticky;
    doc.elements[topicShape.id] = topicShape;

    expect(canvasElements(doc).map((element) => element.id)).toEqual([
      canvasSticky.id,
    ]);
  });
});
