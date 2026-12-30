import { newId } from "@/core/ids";
import {
  defaultFrameColor,
  defaultShapeColor,
  defaultStickyColor,
  defaultTextColor,
} from "@/core/palette";
import type {
  CanvasElement,
  Doc,
  DocPreferences,
  FrameElement,
  ShapeElement,
  ShapeKind,
  StickyElement,
  TextElement,
  Viewport,
  WorkspaceView,
} from "@/core/types";

export const SCHEMA_VERSION = 3;

export const DEFAULT_VIEWPORT = { x: 0, y: 0, zoom: 1 };
export const MIN_CANVAS_ZOOM = 0.1;
export const MAX_CANVAS_ZOOM = 4;
export const MIN_WHITEBOARD_ZOOM = 0.05;
export const MAX_WHITEBOARD_ZOOM = 8;

export const DEFAULT_PREFERENCES: DocPreferences = {
  activeView: "canvas",
  mindmapRootId: null,
  whiteboardViewport: { ...DEFAULT_VIEWPORT },
};

/** The camera used by the currently active spatial view. */
export function activeViewport(doc: Doc): Viewport {
  return doc.preferences.activeView === "whiteboard"
    ? (doc.preferences.whiteboardViewport ?? DEFAULT_VIEWPORT)
    : doc.viewport;
}

export function createDocument(title = "Untitled board"): Doc {
  const now = Date.now();
  return {
    id: newId("doc"),
    title,
    schemaVersion: SCHEMA_VERSION,
    elements: {},
    edges: {},
    collections: {},
    records: {},
    viewport: { ...DEFAULT_VIEWPORT },
    preferences: { ...DEFAULT_PREFERENCES },
    createdAt: now,
    updatedAt: now,
  };
}

export function nextZ(doc: Doc): number {
  let max = 0;
  for (const el of Object.values(doc.elements)) {
    if (el.z > max) max = el.z;
  }
  return max + 1;
}

export function createShape(kind: ShapeKind, x: number, y: number): ShapeElement {
  const sizes: Record<ShapeKind, { width: number; height: number }> = {
    rect: { width: 170, height: 96 },
    ellipse: { width: 170, height: 110 },
    diamond: { width: 150, height: 110 },
  };
  const { width, height } = sizes[kind];
  return {
    id: newId("shape"),
    type: "shape",
    shape: kind,
    x,
    y,
    width,
    height,
    rotation: 0,
    z: 0,
    fill: defaultShapeColor.fill,
    stroke: defaultShapeColor.stroke,
    strokeWidth: 1.5,
    text: "",
    textColor: defaultShapeColor.text,
    fontSize: 15,
  };
}

export function createSticky(x: number, y: number): StickyElement {
  return {
    id: newId("sticky"),
    type: "sticky",
    x,
    y,
    width: 180,
    height: 180,
    rotation: 0,
    z: 0,
    fill: defaultStickyColor.fill,
    text: "",
    textColor: defaultStickyColor.text,
    fontSize: 15,
  };
}

export function createText(x: number, y: number): TextElement {
  return {
    id: newId("text"),
    type: "text",
    x,
    y,
    width: 260,
    height: 44,
    rotation: 0,
    z: 0,
    text: "",
    color: defaultTextColor.fill,
    fontSize: 20,
  };
}

export function createFrame(x: number, y: number): FrameElement {
  return {
    id: newId("frame"),
    type: "frame",
    x,
    y,
    width: 640,
    height: 420,
    rotation: 0,
    z: 0,
    title: "Frame",
    fill: defaultFrameColor.fill,
    stroke: defaultFrameColor.stroke,
    titleColor: defaultFrameColor.text,
  };
}

export function elementText(el: CanvasElement): string {
  if (el.type === "frame") return el.title;
  if (el.type === "stroke") return "";
  return el.text;
}

/** True when the element should be drawn on the canvas projection. */
export function isCanvasVisible(el: CanvasElement): boolean {
  return el.scope === undefined;
}

/** True when the element is an annotation on the infinite whiteboard. */
export function isWhiteboardElement(el: CanvasElement): boolean {
  return el.scope === "whiteboard";
}

/** Every element that belongs to the canvas, in no particular order. */
export function canvasElements(doc: Doc): CanvasElement[] {
  return Object.values(doc.elements).filter(isCanvasVisible);
}

/** Every whiteboard annotation, ordered back to front. */
export function whiteboardElements(doc: Doc): CanvasElement[] {
  return Object.values(doc.elements)
    .filter(isWhiteboardElement)
    .sort((a, b) => a.z - b.z);
}

export function isEditableText(el: CanvasElement): boolean {
  return el.type !== "frame" && el.type !== "stroke";
}

export function defaultTitleForView(view: WorkspaceView): string {
  if (view === "outline") return "Outline";
  if (view === "mindmap") return "Mind map";
  if (view === "whiteboard") return "Whiteboard";
  return "Canvas";
}
