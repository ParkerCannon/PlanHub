import { describe, expect, it } from "vitest";
import {
  createDocument,
  createShape,
  createSticky,
  createText,
} from "@/core/doc";
import { layoutMindmap, MINDMAP_CARD_HEIGHT } from "@/core/mindmap";
import type { CanvasElement, Doc, ElementHierarchy } from "@/core/types";

function topic(
  id: string,
  hierarchy: ElementHierarchy,
  text = id,
): CanvasElement {
  const sticky = createSticky(0, 0);
  return { ...sticky, id, text, hierarchy };
}

function docWith(elements: CanvasElement[]): Doc {
  const doc = createDocument();
  for (const element of elements) doc.elements[element.id] = element;
  return doc;
}

describe("mind-map layout", () => {
  it("lays out a root and children in columns", () => {
    const doc = docWith([
      topic("root", { parentId: null, order: 0 }, "Root"),
      topic("a", { parentId: "root", order: 0 }, "A"),
      topic("b", { parentId: "root", order: 1 }, "B"),
      topic("a1", { parentId: "a", order: 0 }, "A1"),
    ]);

    const layout = layoutMindmap(doc, "root");
    expect(layout).not.toBeNull();
    if (!layout) throw new Error("unreachable");

    const byId = new Map(layout.cards.map((card) => [card.id, card]));
    expect(byId.get("root")?.x).toBe(0);
    expect(byId.get("a")?.x).toBeGreaterThan(0);
    expect(byId.get("a1")?.x).toBeGreaterThan(byId.get("a")!.x);
    expect(layout.edges).toEqual(
      expect.arrayContaining([
        { from: "root", to: "a" },
        { from: "root", to: "b" },
        { from: "a", to: "a1" },
      ]),
    );
  });

  it("keeps sibling cards from overlapping", () => {
    const doc = docWith([
      topic("root", { parentId: null, order: 0 }),
      topic("a", { parentId: "root", order: 0 }),
      topic("b", { parentId: "root", order: 1 }),
    ]);
    const layout = layoutMindmap(doc, "root")!;
    const a = layout.cards.find((card) => card.id === "a")!;
    const b = layout.cards.find((card) => card.id === "b")!;
    expect(Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(MINDMAP_CARD_HEIGHT);
  });

  it("hides children of collapsed topics", () => {
    const collapsedRoot = topic("root", {
      parentId: null,
      order: 0,
      collapsed: true,
    });
    const doc = docWith([
      collapsedRoot,
      topic("child", { parentId: "root", order: 0 }),
    ]);
    const layout = layoutMindmap(doc, "root")!;
    expect(layout.cards.map((card) => card.id)).toEqual(["root"]);
    expect(layout.edges).toEqual([]);
  });

  it("reports the shape used by each topic", () => {
    const diamond = createShape("diamond", 0, 0);
    const text = createText(0, 0);
    const doc = docWith([
      topic("root", { parentId: null, order: 0 }, "Root"),
      {
        ...diamond,
        id: "diamond",
        text: "Decision",
        hierarchy: { parentId: "root", order: 0 },
      },
      {
        ...text,
        id: "text",
        text: "Label",
        hierarchy: { parentId: "root", order: 1 },
      },
    ]);
    const layout = layoutMindmap(doc, "root")!;
    const byId = new Map(layout.cards.map((card) => [card.id, card]));
    expect(byId.get("root")?.shape).toBe("sticky");
    expect(byId.get("diamond")?.shape).toBe("diamond");
    expect(byId.get("text")?.shape).toBe("text");
  });

  it("falls back to the first root and returns null without a tree", () => {
    const doc = docWith([
      topic("root", { parentId: null, order: 0 }),
      topic("canvas", undefined as unknown as ElementHierarchy),
    ]);
    // The canvas element above accidentally gets a hierarchy; build a clean one.
    delete doc.elements.canvas.hierarchy;
    expect(layoutMindmap(doc, "missing")?.rootId).toBe("root");

    const empty = createDocument();
    expect(layoutMindmap(empty, null)).toBeNull();
  });
});
