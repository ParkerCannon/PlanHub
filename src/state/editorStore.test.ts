import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canvasElements,
  createDocument,
  createSticky,
} from "@/core/doc";
import { useEditorStore } from "@/state/editorStore";

function freshDoc(): void {
  useEditorStore.getState().openDoc(createDocument("Topics"));
}

describe("editor store topics", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it("creates a topic that stays off the canvas", () => {
    freshDoc();
    useEditorStore.getState().createTopic(null);

    const doc = useEditorStore.getState().doc!;
    const topics = Object.values(doc.elements);
    expect(topics).toHaveLength(1);
    expect(topics[0].scope).toBe("topic");
    expect(topics[0].hierarchy).toMatchObject({ parentId: null, order: 0 });
    expect(canvasElements(doc)).toEqual([]);
  });

  it("respects the requested topic shape", () => {
    freshDoc();
    useEditorStore.getState().createTopic(null, "text");

    const topic = Object.values(useEditorStore.getState().doc!.elements)[0];
    expect(topic.type).toBe("text");
    expect(topic.scope).toBe("topic");
  });

  it("links child topics to their parent", () => {
    freshDoc();
    useEditorStore.getState().createTopic(null);
    const root = Object.values(useEditorStore.getState().doc!.elements)[0];
    useEditorStore.getState().createTopic(root.id, "diamond");

    const elements = Object.values(useEditorStore.getState().doc!.elements);
    const child = elements.find((element) => element.id !== root.id)!;
    expect(child.hierarchy?.parentId).toBe(root.id);
  });

  it("deletes topic-only elements when removed from the outline", () => {
    freshDoc();
    useEditorStore.getState().createTopic(null);
    const topic = Object.values(useEditorStore.getState().doc!.elements)[0];

    useEditorStore.getState().removeHierarchy(topic.id);

    expect(useEditorStore.getState().doc!.elements[topic.id]).toBeUndefined();
  });

  it("keeps canvas elements when removed from the outline", () => {
    freshDoc();
    const sticky = createSticky(20, 20);
    useEditorStore.getState().addElement(sticky);
    useEditorStore.getState().setHierarchy(sticky.id, null);

    useEditorStore.getState().removeHierarchy(sticky.id);

    const element = useEditorStore.getState().doc!.elements[sticky.id];
    expect(element).toBeDefined();
    expect(element.hierarchy).toBeUndefined();
  });

  it("clears the selection when switching workspace views", () => {
    freshDoc();
    useEditorStore.getState().createTopic(null);
    const topic = Object.values(useEditorStore.getState().doc!.elements)[0];
    useEditorStore.getState().setSelection([topic.id]);

    useEditorStore.getState().setActiveView("mindmap");

    expect(useEditorStore.getState().selectedElements).toEqual([]);
    expect(useEditorStore.getState().selectedEdges).toEqual([]);
  });
});
