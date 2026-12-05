import {
  applyPatches,
  enablePatches,
  produce,
  produceWithPatches,
  type Draft,
  type Patch,
} from "immer";
import { create } from "zustand";
import { nextZ } from "@/core/doc";
import { clamp } from "@/core/geometry";
import { newId } from "@/core/ids";
import type {
  CanvasElement,
  Doc,
  Edge,
  Tool,
  Vec,
  Viewport,
} from "@/core/types";
import { saveDocument } from "@/data/repository";

// Immer's structural-sharing plugins are opt-in. Without this, every
// patch-based edit (and therefore undo/redo) throws at runtime.
enablePatches();

interface HistoryEntry {
  undo: Patch[];
  redo: Patch[];
}

let undoStack: HistoryEntry[] = [];
let redoStack: HistoryEntry[] = [];
let gestureBase: Doc | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const HISTORY_LIMIT = 200;

export interface EditorState {
  doc: Doc | null;
  tool: Tool;
  selectedElements: string[];
  selectedEdges: string[];
  editingId: string | null;
  pendingConnector: string | null;
  stageSize: { width: number; height: number };
  saving: boolean;
  dirty: boolean;
  savedAt: number | null;
  saveError: string | null;
  canUndo: boolean;
  canRedo: boolean;
  openDoc: (doc: Doc) => void;
  closeDoc: () => void;
  setTool: (tool: Tool) => void;
  setSelection: (elements: string[], edges?: string[]) => void;
  clearSelection: () => void;
  setEditingId: (id: string | null) => void;
  setPendingConnector: (id: string | null) => void;
  setStageSize: (size: { width: number; height: number }) => void;
  setViewport: (viewport: Viewport) => void;
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
  setDocTitle: (title: string) => void;
  addElement: (
    element: CanvasElement,
    options?: { select?: boolean; edit?: boolean },
  ) => void;
  patchElements: (patches: Record<string, Record<string, unknown>>) => void;
  commitElementText: (id: string, text: string, height?: number) => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  nudgeSelection: (dx: number, dy: number) => void;
  bringSelectionToFront: () => void;
  sendSelectionToBack: () => void;
  addEdge: (from: string, to: string) => void;
  updateEdge: (id: string, patch: Partial<Omit<Edge, "id">>) => void;
  beginGesture: () => void;
  updateElementLive: (id: string, patch: Record<string, unknown>) => void;
  moveElementsLive: (origins: Record<string, Vec>, dx: number, dy: number) => void;
  endGesture: () => void;
  undo: () => void;
  redo: () => void;
}

function pushHistory(entry: HistoryEntry): void {
  undoStack.push(entry);
  if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
  redoStack = [];
}

function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void persistNow();
  }, 600);
}

async function persistNow(): Promise<void> {
  const snapshot = useEditorStore.getState().doc;
  if (!snapshot) return;
  useEditorStore.setState({ saving: true });
  try {
    await saveDocument(snapshot);
    const current = useEditorStore.getState();
    useEditorStore.setState({
      saving: false,
      saveError: null,
      savedAt: Date.now(),
      ...(current.doc === snapshot ? { dirty: false } : {}),
    });
  } catch (error) {
    useEditorStore.setState({
      saving: false,
      saveError: error instanceof Error ? error.message : String(error),
    });
  }
}

export function flushSave(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  void persistNow();
}

export const useEditorStore = create<EditorState>((set, get) => {
  const commit = (recipe: (draft: Draft<Doc>) => void): void => {
    const doc = get().doc;
    if (!doc) return;
    const [next, patches, inverse] = produceWithPatches(doc, (draft) => {
      recipe(draft);
      draft.updatedAt = Date.now();
    });
    if (patches.length === 0) return;
    pushHistory({ undo: inverse, redo: patches });
    set({
      doc: next,
      dirty: true,
      canUndo: true,
      canRedo: false,
    });
    scheduleSave();
  };

  const live = (recipe: (draft: Draft<Doc>) => void): void => {
    const doc = get().doc;
    if (!doc) return;
    const next = produce(doc, (draft) => {
      recipe(draft);
      draft.updatedAt = Date.now();
    });
    set({ doc: next, dirty: true });
  };

  return {
    doc: null,
    tool: "select",
    selectedElements: [],
    selectedEdges: [],
    editingId: null,
    pendingConnector: null,
    stageSize: { width: 1200, height: 800 },
    saving: false,
    dirty: false,
    savedAt: null,
    saveError: null,
    canUndo: false,
    canRedo: false,

    openDoc: (doc) => {
      undoStack = [];
      redoStack = [];
      gestureBase = null;
      set({
        doc,
        tool: "select",
        selectedElements: [],
        selectedEdges: [],
        editingId: null,
        pendingConnector: null,
        dirty: false,
        saveError: null,
        canUndo: false,
        canRedo: false,
      });
    },

    closeDoc: () => {
      flushSave();
      undoStack = [];
      redoStack = [];
      gestureBase = null;
      set({
        doc: null,
        selectedElements: [],
        selectedEdges: [],
        editingId: null,
        pendingConnector: null,
        canUndo: false,
        canRedo: false,
      });
    },

    setTool: (tool) => {
      set({
        tool,
        editingId: null,
        pendingConnector: tool === "connector" ? get().pendingConnector : null,
      });
    },

    setSelection: (elements, edges = []) =>
      set({ selectedElements: elements, selectedEdges: edges, editingId: null }),

    clearSelection: () =>
      set({ selectedElements: [], selectedEdges: [], editingId: null }),

    setEditingId: (id) => set({ editingId: id }),

    setPendingConnector: (id) => set({ pendingConnector: id }),

    setStageSize: (size) => set({ stageSize: size }),

    setViewport: (viewport) => {
      const doc = get().doc;
      if (!doc) return;
      set({ doc: { ...doc, viewport }, dirty: true });
      scheduleSave();
    },

    zoomBy: (factor) => {
      const { doc, stageSize } = get();
      if (!doc) return;
      const nextZoom = clamp(doc.viewport.zoom * factor, 0.1, 4);
      const cx = stageSize.width / 2;
      const cy = stageSize.height / 2;
      const wx = (cx - doc.viewport.x) / doc.viewport.zoom;
      const wy = (cy - doc.viewport.y) / doc.viewport.zoom;
      get().setViewport({
        x: cx - wx * nextZoom,
        y: cy - wy * nextZoom,
        zoom: nextZoom,
      });
    },

    resetZoom: () => {
      const { doc, stageSize } = get();
      if (!doc) return;
      const cx = stageSize.width / 2;
      const cy = stageSize.height / 2;
      const wx = (cx - doc.viewport.x) / doc.viewport.zoom;
      const wy = (cy - doc.viewport.y) / doc.viewport.zoom;
      get().setViewport({ x: cx - wx, y: cy - wy, zoom: 1 });
    },

    setDocTitle: (title) => {
      const trimmed = title.trim() || "Untitled board";
      commit((draft) => {
        draft.title = trimmed;
      });
    },

    addElement: (element, options) => {
      commit((draft) => {
        Object.assign(draft.elements, { [element.id]: element });
      });
      set({
        selectedElements: options?.select === false ? get().selectedElements : [element.id],
        selectedEdges: [],
        editingId: options?.edit ? element.id : null,
        pendingConnector: null,
      });
    },

    patchElements: (patches) => {
      commit((draft) => {
        for (const [id, patch] of Object.entries(patches)) {
          const el = draft.elements[id];
          if (el) Object.assign(el, patch);
        }
      });
    },

    commitElementText: (id, text, height) => {
      commit((draft) => {
        const el = draft.elements[id];
        if (!el) return;
        el.text = text;
        if (height !== undefined && el.type === "text") {
          el.height = Math.max(24, height);
        }
      });
    },

    deleteSelection: () => {
      const { selectedElements, selectedEdges } = get();
      if (!selectedElements.length && !selectedEdges.length) return;
      commit((draft) => {
        for (const id of selectedElements) {
          delete draft.elements[id];
          for (const [edgeId, edge] of Object.entries(draft.edges)) {
            if (edge.from === id || edge.to === id) delete draft.edges[edgeId];
          }
        }
        for (const id of selectedEdges) delete draft.edges[id];
      });
      set({
        selectedElements: [],
        selectedEdges: [],
        editingId: null,
      });
    },

    duplicateSelection: () => {
      const { doc, selectedElements } = get();
      if (!doc || !selectedElements.length) return;
      let z = nextZ(doc);
      const copies: CanvasElement[] = [];
      for (const id of selectedElements) {
        const el = doc.elements[id];
        if (!el) continue;
        const copy = structuredClone(el);
        copy.id = newId(el.type);
        copy.x += 28;
        copy.y += 28;
        copy.z = z++;
        copies.push(copy);
      }
      if (!copies.length) return;
      commit((draft) => {
        for (const copy of copies) {
          Object.assign(draft.elements, { [copy.id]: copy });
        }
      });
      set({
        selectedElements: copies.map((copy) => copy.id),
        selectedEdges: [],
      });
    },

    nudgeSelection: (dx, dy) => {
      const ids = get().selectedElements;
      if (!ids.length) return;
      commit((draft) => {
        for (const id of ids) {
          const el = draft.elements[id];
          if (el) {
            el.x += dx;
            el.y += dy;
          }
        }
      });
    },

    bringSelectionToFront: () => {
      const { doc, selectedElements } = get();
      if (!doc || !selectedElements.length) return;
      let z = nextZ(doc);
      commit((draft) => {
        for (const id of selectedElements) {
          const el = draft.elements[id];
          if (el) el.z = z++;
        }
      });
    },

    sendSelectionToBack: () => {
      const { doc, selectedElements } = get();
      if (!doc || !selectedElements.length) return;
      let minZ = 0;
      for (const el of Object.values(doc.elements)) minZ = Math.min(minZ, el.z);
      let z = minZ - selectedElements.length;
      commit((draft) => {
        for (const id of selectedElements) {
          const el = draft.elements[id];
          if (el) el.z = z++;
        }
      });
    },

    addEdge: (from, to) => {
      if (from === to) return;
      const doc = get().doc;
      if (!doc) return;
      const exists = Object.values(doc.edges).some(
        (edge) => edge.from === from && edge.to === to,
      );
      if (exists) return;
      const edge: Edge = {
        id: newId("edge"),
        from,
        to,
        color: "#8b9bb4",
        width: 2,
        label: "",
      };
      commit((draft) => {
        Object.assign(draft.edges, { [edge.id]: edge });
      });
    },

    updateEdge: (id, patch) => {
      commit((draft) => {
        const edge = draft.edges[id];
        if (edge) Object.assign(edge, patch);
      });
    },

    beginGesture: () => {
      gestureBase = get().doc;
    },

    updateElementLive: (id, patch) => {
      live((draft) => {
        const el = draft.elements[id];
        if (el) Object.assign(el, patch);
      });
    },

    moveElementsLive: (origins, dx, dy) => {
      live((draft) => {
        for (const [id, origin] of Object.entries(origins)) {
          const el = draft.elements[id];
          if (el) {
            el.x = origin.x + dx;
            el.y = origin.y + dy;
          }
        }
      });
    },

    endGesture: () => {
      const base = gestureBase;
      gestureBase = null;
      const current = get().doc;
      if (!base || !current || base === current) return;
      const [, patches, inverse] = produceWithPatches(base, () => current);
      if (!patches.length) return;
      pushHistory({ undo: inverse, redo: patches });
      set({ canUndo: true, canRedo: false });
      scheduleSave();
    },

    undo: () => {
      const doc = get().doc;
      if (!doc) return;
      const entry = undoStack.pop();
      if (!entry) return;
      redoStack.push(entry);
      set({
        doc: applyPatches(doc, entry.undo),
        dirty: true,
        canUndo: undoStack.length > 0,
        canRedo: true,
        editingId: null,
      });
      scheduleSave();
    },

    redo: () => {
      const doc = get().doc;
      if (!doc) return;
      const entry = redoStack.pop();
      if (!entry) return;
      undoStack.push(entry);
      set({
        doc: applyPatches(doc, entry.redo),
        dirty: true,
        canUndo: true,
        canRedo: redoStack.length > 0,
        editingId: null,
      });
      scheduleSave();
    },
  };
});
