import { describe, expect, it } from "vitest";
import { createDocument, createFrame, createSticky, SCHEMA_VERSION } from "@/core/doc";
import { migrateDoc, parseDoc, readSchemaVersion, safeParseDoc } from "@/core/schema";

function legacyDoc(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const doc = createDocument("Legacy board");
  const legacy: Record<string, unknown> = {
    ...doc,
    ...extra,
    schemaVersion: 1,
  };
  delete legacy.preferences;
  return legacy;
}

describe("document schema", () => {
  it("creates documents at the current schema version", () => {
    const doc = createDocument();
    expect(doc.schemaVersion).toBe(SCHEMA_VERSION);
    expect(doc.schemaVersion).toBe(3);
    expect(doc.preferences).toEqual({
      activeView: "canvas",
      mindmapRootId: null,
      whiteboardViewport: { x: 0, y: 0, zoom: 1 },
    });
  });

  it("migrates a v1 canvas document to v3", () => {
    const legacy = legacyDoc();
    expect(readSchemaVersion(legacy)).toBe(1);

    const migrated = migrateDoc(legacy) as Record<string, unknown>;
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.preferences).toEqual({
      activeView: "canvas",
      mindmapRootId: null,
      whiteboardViewport: { x: 0, y: 0, zoom: 1 },
    });

    const doc = parseDoc(legacy);
    expect(doc.schemaVersion).toBe(3);
    expect(doc.preferences.activeView).toBe("canvas");
  });

  it("migrates a v2 document and adds a whiteboard viewport", () => {
    const v2 = {
      ...createDocument(),
      schemaVersion: 2,
      preferences: { activeView: "mindmap", mindmapRootId: "topic_1" },
    };

    const doc = parseDoc(v2);
    expect(doc.schemaVersion).toBe(3);
    expect(doc.preferences).toEqual({
      activeView: "mindmap",
      mindmapRootId: "topic_1",
      whiteboardViewport: { x: 0, y: 0, zoom: 1 },
    });
  });

  it("keeps legacy elements while migrating", () => {
    const sticky = createSticky(24, 32);
    sticky.id = "sticky_legacy";
    sticky.text = "Keep me";
    const legacy = legacyDoc({ elements: { [sticky.id]: sticky } });

    const doc = parseDoc(legacy);
    expect(doc.elements.sticky_legacy).toMatchObject({
      id: "sticky_legacy",
      type: "sticky",
      text: "Keep me",
      x: 24,
      y: 32,
    });
  });

  it("preserves the three hierarchy states", () => {
    const root = createSticky(0, 0);
    root.id = "root";
    root.hierarchy = { parentId: null, order: 0 };
    const child = createSticky(0, 0);
    child.id = "child";
    child.hierarchy = { parentId: "root", order: 0 };
    const canvasOnly = createSticky(0, 0);
    canvasOnly.id = "canvas_only";

    const doc = parseDoc(
      createDocumentWith({ root, child, canvas_only: canvasOnly }),
    );
    expect(doc.elements.root.hierarchy).toEqual({ parentId: null, order: 0 });
    expect(doc.elements.child.hierarchy).toEqual({ parentId: "root", order: 0 });
    expect(doc.elements.canvas_only.hierarchy).toBeUndefined();
  });

  it("round-trips topic-scoped elements", () => {
    const topic = createSticky(0, 0);
    topic.id = "topic";
    topic.scope = "topic";
    const doc = parseDoc(createDocumentWith({ topic }));
    expect(doc.elements.topic.scope).toBe("topic");
  });

  it("round-trips whiteboard strokes and the whiteboard view", () => {
    const stroke = {
      id: "stroke_1",
      type: "stroke",
      x: 10,
      y: 20,
      width: 100,
      height: 50,
      rotation: 0,
      z: 3,
      scope: "whiteboard",
      variant: "highlighter",
      points: [0, 0, 50, 25, 100, 50],
      color: "#fbbf24",
      strokeWidth: 22,
      opacity: 0.34,
    };
    const raw = {
      ...createDocument(),
      preferences: {
        activeView: "whiteboard",
        mindmapRootId: null,
        whiteboardViewport: { x: -400, y: 250, zoom: 0.5 },
      },
      elements: { [stroke.id]: stroke },
    };

    const doc = parseDoc(raw);
    expect(doc.preferences.activeView).toBe("whiteboard");
    expect(doc.preferences.whiteboardViewport).toEqual({
      x: -400,
      y: 250,
      zoom: 0.5,
    });
    expect(doc.elements.stroke_1).toEqual(stroke);
  });

  it("parses frames, tags and notes", () => {
    const frame = createFrame(0, 0);
    frame.id = "frame";
    frame.tags = ["area"];
    frame.note = "Spatial only";
    const doc = parseDoc(createDocumentWith({ frame }));
    const parsed = doc.elements.frame;
    expect(parsed.type).toBe("frame");
    if (parsed.type !== "frame") throw new Error("unreachable");
    expect(parsed.title).toBe("Frame");
    expect(parsed.tags).toEqual(["area"]);
    expect(parsed.note).toBe("Spatial only");
  });

  it("rejects documents from a newer schema", () => {
    const future = { ...createDocument(), schemaVersion: SCHEMA_VERSION + 1 };
    const result = safeParseDoc(future);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain("supports up to");
    }
  });

  it("reports invalid input without throwing", () => {
    const result = safeParseDoc({ id: "x" });
    expect(result.success).toBe(false);
  });
});

function createDocumentWith(
  elements: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...createDocument(),
    elements,
  };
}
