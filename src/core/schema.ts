import { z } from "zod";
import type { Doc } from "@/core/types";

const viewportSchema = z.object({
  x: z.number(),
  y: z.number(),
  zoom: z.number().positive(),
});

const shapeElementSchema = z.object({
  id: z.string(),
  type: z.literal("shape"),
  shape: z.enum(["rect", "ellipse", "diamond"]),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  rotation: z.number().default(0),
  z: z.number().default(0),
  locked: z.boolean().optional(),
  fill: z.string(),
  stroke: z.string(),
  strokeWidth: z.number().default(1.5),
  text: z.string().default(""),
  textColor: z.string(),
  fontSize: z.number().default(15),
});

const stickyElementSchema = z.object({
  id: z.string(),
  type: z.literal("sticky"),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  rotation: z.number().default(0),
  z: z.number().default(0),
  locked: z.boolean().optional(),
  fill: z.string(),
  text: z.string().default(""),
  textColor: z.string(),
  fontSize: z.number().default(15),
});

const textElementSchema = z.object({
  id: z.string(),
  type: z.literal("text"),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  rotation: z.number().default(0),
  z: z.number().default(0),
  locked: z.boolean().optional(),
  text: z.string().default(""),
  color: z.string(),
  fontSize: z.number().default(20),
  bold: z.boolean().optional(),
});

const canvasElementSchema = z.discriminatedUnion("type", [
  shapeElementSchema,
  stickyElementSchema,
  textElementSchema,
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

export const docSchema = z.object({
  id: z.string(),
  title: z.string(),
  schemaVersion: z.number().default(1),
  elements: z.record(z.string(), canvasElementSchema).default({}),
  edges: z.record(z.string(), edgeSchema).default({}),
  collections: z.record(z.string(), collectionSchema).default({}),
  records: z.record(z.string(), dataRecordSchema).default({}),
  viewport: viewportSchema.default({ x: 0, y: 0, zoom: 1 }),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export function parseDoc(input: unknown): Doc {
  return docSchema.parse(input) as Doc;
}

export function safeParseDoc(input: unknown):
  | { success: true; doc: Doc }
  | { success: false; error: string } {
  const result = docSchema.safeParse(input);
  if (!result.success) {
    return { success: false, error: result.error.message };
  }
  return { success: true, doc: result.data as Doc };
}
