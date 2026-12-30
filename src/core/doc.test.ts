import { describe, expect, it } from "vitest";
import {
  canvasElements,
  createDocument,
  createShape,
  createSticky,
  isCanvasVisible,
  isWhiteboardElement,
  whiteboardElements,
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

  it("hides whiteboard annotations from the canvas", () => {
    const stroke = createSticky(0, 0);
    stroke.id = "wb_1";
    stroke.scope = "whiteboard";
    expect(isCanvasVisible(stroke)).toBe(false);
    expect(isWhiteboardElement(stroke)).toBe(true);
  });

  it("collects whiteboard elements in z order", () => {
    const doc = createDocument();
    const back = createSticky(0, 0);
    back.id = "wb_back";
    back.scope = "whiteboard";
    back.z = 1;
    const front = createSticky(0, 0);
    front.id = "wb_front";
    front.scope = "whiteboard";
    front.z = 5;
    const canvas = createSticky(0, 0);
    canvas.id = "canvas";
    doc.elements[back.id] = back;
    doc.elements[front.id] = front;
    doc.elements[canvas.id] = canvas;

    expect(whiteboardElements(doc).map((element) => element.id)).toEqual([
      back.id,
      front.id,
    ]);
  });
});
