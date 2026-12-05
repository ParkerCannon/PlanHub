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

export interface BaseElement {
  id: ElementId;
  x: number;
  y: number;
  rotation: number;
  z: number;
  locked?: boolean;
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

export type CanvasElement = ShapeElement | StickyElement | TextElement;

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

export interface Doc {
  id: string;
  title: string;
  schemaVersion: number;
  elements: Record<ElementId, CanvasElement>;
  edges: Record<EdgeId, Edge>;
  collections: Record<CollectionId, Collection>;
  records: Record<RecordId, DataRecord>;
  viewport: Viewport;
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
  | "sticky"
  | "text"
  | "connector";
