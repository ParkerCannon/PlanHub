import { z } from "zod";
import { SCHEMA_VERSION } from "@/core/doc";
import type { Doc } from "@/core/types";

export const CURRENT_SCHEMA_VERSION = SCHEMA_VERSION;

const viewportSchema = z.object({
  x: z.number(),
  y: z.number(),
  zoom: z.number().positive(),
});

const hierarchySchema = z.object({
  parentId: z.string().nullable(),
  order: z.number().default(0),
  collapsed: z.boolean().optional(),
});

/**
 * Fields shared by every canvas element. Keeping this in one place makes it
 * impossible for a new element type to silently drop hierarchy, tags or notes.
 */
const elementBase = {
  id: z.string(),
  x: z.number(),
  y: z.number(),
  rotation: z.number().default(0),
  z: z.number().default(0),
  locked: z.boolean().optional(),
  hierarchy: hierarchySchema.optional(),
  tags: z.array(z.string()).optional(),
  groupId: z.string().optional(),
  note: z.string().optional(),
  scope: z.enum(["topic", "whiteboard"]).optional(),
};

const shapeElementSchema = z.object({
  ...elementBase,
  type: z.literal("shape"),
  shape: z.enum(["rect", "ellipse", "diamond"]),
  width: z.number(),
  height: z.number(),
  fill: z.string(),
  stroke: z.string(),
  strokeWidth: z.number().default(1.5),
  text: z.string().default(""),
  textColor: z.string(),
  fontSize: z.number().default(15),
});

const stickyElementSchema = z.object({
  ...elementBase,
  type: z.literal("sticky"),
  width: z.number(),
  height: z.number(),
  fill: z.string(),
  text: z.string().default(""),
  textColor: z.string(),
  fontSize: z.number().default(15),
});

const textElementSchema = z.object({
  ...elementBase,
  type: z.literal("text"),
  width: z.number(),
  height: z.number(),
  text: z.string().default(""),
  color: z.string(),
  fontSize: z.number().default(20),
  bold: z.boolean().optional(),
});

const frameElementSchema = z.object({
  ...elementBase,
  type: z.literal("frame"),
  width: z.number().positive(),
  height: z.number().positive(),
  title: z.string().default("Frame"),
  fill: z.string(),
  stroke: z.string(),
  titleColor: z.string(),
});

const strokeElementSchema = z.object({
  ...elementBase,
  type: z.literal("stroke"),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
  points: z.array(z.number().finite()),
  color: z.string(),
  strokeWidth: z.number().positive(),
  opacity: z.number().min(0).max(1).default(1),
  variant: z.enum(["pen", "highlighter"]),
});

const canvasElementSchema = z.discriminatedUnion("type", [
  shapeElementSchema,
  stickyElementSchema,
  textElementSchema,
  frameElementSchema,
  strokeElementSchema,
]);

const edgeSchema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  color: z.string().default("#8b9bb4"),
  width: z.number().default(2),
  label: z.string().default(""),
});

const collectionFieldSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["text", "longtext", "number", "select", "date", "checkbox"]),
  options: z.array(z.string()).optional(),
});

const collectionSchema = z.object({
  id: z.string(),
  name: z.string(),
  fields: z.array(collectionFieldSchema),
});

const dataRecordSchema = z.object({
  id: z.string(),
  collectionId: z.string(),
  fields: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
});

const preferencesSchema = z.object({
  activeView: z
    .enum(["canvas", "outline", "mindmap", "whiteboard"])
    .default("canvas"),
  mindmapRootId: z.string().nullable().default(null),
  whiteboardViewport: viewportSchema.default({ x: 0, y: 0, zoom: 1 }),
});

export const docSchema = z.object({
  id: z.string(),
  title: z.string(),
  schemaVersion: z.number().int().nonnegative().default(1),
  elements: z.record(z.string(), canvasElementSchema).default({}),
  edges: z.record(z.string(), edgeSchema).default({}),
  collections: z.record(z.string(), collectionSchema).default({}),
  records: z.record(z.string(), dataRecordSchema).default({}),
  viewport: viewportSchema.default({ x: 0, y: 0, zoom: 1 }),
  preferences: preferencesSchema.default({
    activeView: "canvas",
    mindmapRootId: null,
    whiteboardViewport: { x: 0, y: 0, zoom: 1 },
  }),
  createdAt: z.number(),
  updatedAt: z.number(),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readSchemaVersion(input: unknown): number {
  if (!isRecord(input)) return 1;
  const version = input.schemaVersion;
  return typeof version === "number" && Number.isFinite(version) ? version : 1;
}

/**
 * Upgrades an older serialized document to the current schema before it is
 * validated. Migrations are intentionally small and additive so that a v1
 * canvas document keeps opening forever.
 */
export function migrateDoc(input: unknown): unknown {
  if (!isRecord(input)) return input;

  let next: Record<string, unknown> = { ...input };
  const version = readSchemaVersion(input);

  if (version < 2) {
    const preferences = isRecord(next.preferences) ? next.preferences : {};
    next = {
      ...next,
      schemaVersion: 2,
      preferences: {
        activeView: "canvas",
        mindmapRootId: null,
        ...preferences,
      },
    };
  }

  if (version < 3) {
    const preferences = isRecord(next.preferences) ? next.preferences : {};
    next = {
      ...next,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      preferences: {
        whiteboardViewport: { x: 0, y: 0, zoom: 1 },
        ...preferences,
      },
    };
  }

  return next;
}

export function parseDoc(input: unknown): Doc {
  const version = readSchemaVersion(input);
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Document uses schema v${version}, but this build supports up to v${CURRENT_SCHEMA_VERSION}.`,
    );
  }
  return docSchema.parse(migrateDoc(input)) as Doc;
}

export function safeParseDoc(input: unknown):
  | { success: true; doc: Doc }
  | { success: false; error: string } {
  try {
    return { success: true, doc: parseDoc(input) };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
