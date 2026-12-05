import { describe, expect, it } from "vitest";
import { createDocument, createFrame, createSticky } from "@/core/doc";
import {
  buildForest,
  canReparent,
  childrenOf,
  createsCycle,
  demoteTarget,
  firstRootId,
  flattenForest,
  nextOrder,
  promoteTarget,
  reorderSiblings,
  resolveMindmapRoot,
} from "@/core/hierarchy";
import type { CanvasElement, Doc, ElementHierarchy } from "@/core/types";

function topic(
  id: string,
  hierarchy: ElementHierarchy | undefined,
  extra: Partial<CanvasElement> = {},
): CanvasElement {
  const sticky = createSticky(0, 0);
  return {
    ...sticky,
    id,
    z: hierarchy?.order ?? 0,
    ...(hierarchy ? { hierarchy } : {}),
    ...extra,
  } as CanvasElement;
}

function makeDoc(elements: CanvasElement[]): Doc {
  const doc = createDocument();
  for (const element of elements) doc.elements[element.id] = element;
  return doc;
}

describe("hierarchy forest", () => {
  it("treats absent, null and parented hierarchy states differently", () => {
    const doc = makeDoc([
      topic("canvas", undefined),
      topic("root", { parentId: null, order: 0 }),
      topic("child", { parentId: "root", order: 0 }),
    ]);

    const forest = buildForest(doc);
    expect(forest.map((node) => node.id)).toEqual(["root"]);
    expect(forest[0].children.map((node) => node.id)).toEqual(["child"]);
    expect(flattenForest(forest).map((node) => node.id)).toEqual([
      "root",
      "child",
    ]);
  });

  it("sorts siblings by order and then z", () => {
    const doc = makeDoc([
      topic("root", { parentId: null, order: 0 }),
      topic("b", { parentId: "root", order: 2 }),
      topic("a", { parentId: "root", order: 1 }),
      topic("c", { parentId: "root", order: 2 }, { z: 9 }),
    ]);

    const forest = buildForest(doc);
    expect(forest[0].children.map((node) => node.id)).toEqual(["a", "b", "c"]);
    expect(childrenOf(doc, "root").map((el) => el.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("promotes unreachable cycle members to roots instead of dropping them", () => {
    const doc = makeDoc([
      topic("a", { parentId: "b", order: 0 }),
      topic("b", { parentId: "a", order: 0 }),
    ]);

    const forest = buildForest(doc);
    const ids = flattenForest(forest).map((node) => node.id);
    expect(ids.sort()).toEqual(["a", "b"]);
    expect(forest.length).toBeGreaterThan(0);
  });

  it("computes the next sibling order", () => {
    const doc = makeDoc([
      topic("root", { parentId: null, order: 0 }),
      topic("a", { parentId: "root", order: 3 }),
      topic("b", { parentId: "root", order: 7 }),
    ]);
    expect(nextOrder(doc, "root")).toBe(8);
    expect(nextOrder(doc, "root", "b")).toBe(4);
  });
});

describe("cycle prevention", () => {
  const doc = makeDoc([
    topic("root", { parentId: null, order: 0 }),
    topic("child", { parentId: "root", order: 0 }),
    topic("grandchild", { parentId: "child", order: 0 }),
    topic("canvas", undefined),
  ]);

  it("rejects self-parenting and descendant parents", () => {
    expect(createsCycle(doc, "root", "root")).toBe(true);
    expect(createsCycle(doc, "root", "grandchild")).toBe(true);
    expect(createsCycle(doc, "grandchild", "root")).toBe(false);
    expect(createsCycle(doc, "new", "root")).toBe(false);
  });

  it("allows canvas-only elements to join the tree", () => {
    expect(canReparent(doc, "canvas", "root")).toBe(true);
    expect(canReparent(doc, "canvas", null)).toBe(true);
  });

  it("refuses frames and missing parents", () => {
    const frame = createFrame(0, 0);
    frame.id = "frame";
    const withFrame = makeDoc([...Object.values(doc.elements), frame]);
    expect(canReparent(withFrame, "root", "frame")).toBe(false);
    expect(canReparent(withFrame, "frame", "root")).toBe(false);
    expect(canReparent(withFrame, "root", "missing")).toBe(false);
  });
});

describe("outline moves", () => {
  const doc = makeDoc([
    topic("root", { parentId: null, order: 0 }),
    topic("a", { parentId: "root", order: 0 }),
    topic("b", { parentId: "root", order: 1 }),
    topic("a1", { parentId: "a", order: 0 }),
    topic("a2", { parentId: "a", order: 1 }),
  ]);

  it("promotes a node beside its parent", () => {
    expect(promoteTarget(doc, "a1")).toEqual({
      parentId: "root",
      order: 0.5,
    });
    expect(promoteTarget(doc, "root")).toBeNull();
  });

  it("demotes a node under its previous sibling", () => {
    expect(demoteTarget(doc, "b")).toEqual({ parentId: "a", order: 2 });
    expect(demoteTarget(doc, "a")).toBeNull();
  });

  it("reorders siblings", () => {
    expect(reorderSiblings(doc, "b", "up")).toEqual([
      { id: "b", order: 0 },
      { id: "a", order: 1 },
    ]);
    expect(reorderSiblings(doc, "a", "up")).toBeNull();
  });
});

describe("mind-map root", () => {
  const doc = makeDoc([
    topic("one", { parentId: null, order: 0 }),
    topic("two", { parentId: null, order: 1 }),
    topic("child", { parentId: "two", order: 0 }),
    topic("canvas", undefined),
  ]);

  it("uses a valid stored root", () => {
    expect(resolveMindmapRoot(doc, "two")).toBe("two");
  });

  it("falls back to the first root", () => {
    expect(firstRootId(doc)).toBe("one");
    expect(resolveMindmapRoot(doc, "missing")).toBe("one");
    expect(resolveMindmapRoot(doc, "canvas")).toBe("one");
  });
});
