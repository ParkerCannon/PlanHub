export type ElementId = string;
export type EdgeId = string;
export type CollectionId = string;
export type RecordId = string;

export interface Vec {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ShapeKind = "rect" | "ellipse" | "diamond";

/** Shapes available when creating a new outline or mind-map topic. */
export type TopicShape = ShapeKind | "sticky" | "text";

/** The projection currently shown in the editor. */
export type WorkspaceView = "canvas" | "outline" | "mindmap" | "whiteboard";

/**
 * Optional position of an element inside the document tree.
 *
 * - `hierarchy` absent → the element only exists on the canvas.
 * - `parentId: null` → a root topic.
 * - `parentId: "<id>"` → a child of that element.
 */
export interface ElementHierarchy {
  parentId: ElementId | null;
  order: number;
  collapsed?: boolean;
}

export interface BaseElement {
  id: ElementId;
  x: number;
  y: number;
  rotation: number;
  z: number;
  locked?: boolean;
  /** Present only for elements participating in the outline/mind-map tree. */
  hierarchy?: ElementHierarchy;
  tags?: string[];
  /** Elements sharing a group id move and select together on the canvas. */
  groupId?: string;
  /** Long-form personal notes, shown in the inspector. */
  note?: string;
  /**
   * Where the element lives. `"topic"` elements were created in the outline or
   * mind map and `"whiteboard"` elements are annotations drawn on the infinite
   * whiteboard; both are intentionally hidden from the canvas. Absent means the
   * element belongs to the canvas (and may also join the outline tree).
   */
  scope?: "topic" | "whiteboard";
}

export interface ShapeElement extends BaseElement {
  type: "shape";
  shape: ShapeKind;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  text: string;
  textColor: string;
  fontSize: number;
}

export interface StickyElement extends BaseElement {
  type: "sticky";
  width: number;
  height: number;
  fill: string;
  text: string;
  textColor: string;
  fontSize: number;
}

export interface TextElement extends BaseElement {
  type: "text";
  width: number;
  height: number;
  text: string;
  color: string;
  fontSize: number;
  bold?: boolean;
}

/**
 * A spatial container. Frames live only on the canvas and are intentionally
 * excluded from outline and mind-map projections.
 */
export interface FrameElement extends BaseElement {
  type: "frame";
  width: number;
  height: number;
  title: string;
  fill: string;
  stroke: string;
  titleColor: string;
}

/** A freehand pen or highlighter stroke on the whiteboard. */
export interface StrokeElement extends BaseElement {
  type: "stroke";
  width: number;
  height: number;
  /** Flat `[x0, y0, x1, y1, ...]` coordinates relative to `(x, y)`. */
  points: number[];
  color: string;
  strokeWidth: number;
  opacity: number;
  variant: "pen" | "highlighter";
}

export type CanvasElement =
  | ShapeElement
  | StickyElement
  | TextElement
  | FrameElement
  | StrokeElement;

export interface Edge {
  id: EdgeId;
  from: ElementId;
  to: ElementId;
  color: string;
  width: number;
  label: string;
}

export type FieldType = "text" | "longtext" | "number" | "select" | "date" | "checkbox";

export interface CollectionField {
  id: string;
  name: string;
  type: FieldType;
  options?: string[];
}

export interface Collection {
  id: CollectionId;
  name: string;
  fields: CollectionField[];
}

export interface DataRecord {
  id: RecordId;
  collectionId: CollectionId;
  fields: Record<string, string | number | boolean | null>;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface DocPreferences {
  activeView: WorkspaceView;
  /** Root used by the mind-map projection; null means the first root. */
  mindmapRootId: ElementId | null;
  /** Independent camera for the infinite whiteboard. */
  whiteboardViewport: Viewport;
}

export interface Doc {
  id: string;
  title: string;
  schemaVersion: number;
  elements: Record<ElementId, CanvasElement>;
  edges: Record<EdgeId, Edge>;
  collections: Record<CollectionId, Collection>;
  records: Record<RecordId, DataRecord>;
  viewport: Viewport;
  preferences: DocPreferences;
  createdAt: number;
  updatedAt: number;
}

export interface DocMeta {
  id: string;
  title: string;
  updatedAt: number;
}

export type Tool =
  | "select"
  | "hand"
  | "rect"
  | "ellipse"
  | "diamond"
  | "frame"
  | "sticky"
  | "text"
  | "connector"
  | "pen"
  | "highlighter"
  | "eraser";
