import {
  applyPatches,
  enablePatches,
  produce,
  produceWithPatches,
  type Draft,
  type Patch,
} from "immer";
import { create } from "zustand";
import { errorMessage } from "@/core/errors";
import {
  activeViewport,
  createFrame,
  createShape,
  createSticky,
  createText,
  DEFAULT_PREFERENCES,
  MAX_CANVAS_ZOOM,
  MAX_WHITEBOARD_ZOOM,
  MIN_CANVAS_ZOOM,
  MIN_WHITEBOARD_ZOOM,
  nextZ,
} from "@/core/doc";
import { clamp } from "@/core/geometry";
import {
  createsCycle,
  demoteTarget,
  nextOrder,
  promoteTarget,
  reorderSiblings,
} from "@/core/hierarchy";
import { newId } from "@/core/ids";
import type {
  CanvasElement,
  Doc,
  Edge,
  Tool,
  TopicShape,
  Vec,
  Viewport,
  WorkspaceView,
} from "@/core/types";
import {
  DEFAULT_HIGHLIGHTER_COLOR,
  DEFAULT_HIGHLIGHTER_WIDTH,
  DEFAULT_PEN_COLOR,
  DEFAULT_PEN_WIDTH,
  HIGHLIGHTER_OPACITY,
  type StrokeVariant,
} from "@/whiteboard/strokes";
import { saveDocument } from "@/data/repository";
import { commitActiveTextEdit } from "@/state/textEditing";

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

export interface StrokeStyle {
  color: string;
  strokeWidth: number;
  opacity: number;
}

export interface EditorState {
  doc: Doc | null;
  tool: Tool;
  whiteboardStyle: Record<StrokeVariant, StrokeStyle>;
  selectedElements: string[];
  selectedEdges: string[];
  editingId: string | null;
  editingEdgeId: string | null;
  outlineOpen: boolean;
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
  setWhiteboardStyle: (
    variant: StrokeVariant,
    patch: Partial<StrokeStyle>,
  ) => void;
  setSelection: (elements: string[], edges?: string[]) => void;
  clearSelection: () => void;
  setEditingId: (id: string | null) => void;
  setEditingEdgeId: (id: string | null) => void;
  setOutlineOpen: (open: boolean) => void;
  toggleOutline: () => void;
  setPendingConnector: (id: string | null) => void;
  setStageSize: (size: { width: number; height: number }) => void;
  setViewport: (viewport: Viewport) => void;
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
  setDocTitle: (title: string) => void;
  setActiveView: (view: WorkspaceView) => void;
  setMindmapRoot: (id: string | null) => void;
  addElement: (
    element: CanvasElement,
    options?: { select?: boolean; edit?: boolean },
  ) => void;
  addElements: (
    elements: CanvasElement[],
    options?: { select?: boolean },
  ) => void;
  patchElements: (patches: Record<string, Record<string, unknown>>) => void;
  updateElement: (id: string, patch: Record<string, unknown>) => void;
  commitElementText: (id: string, text: string, height?: number) => void;
  deleteSelection: () => void;
  duplicateSelection: () => void;
  nudgeSelection: (dx: number, dy: number) => void;
  bringSelectionToFront: () => void;
  sendSelectionToBack: () => void;
  addEdge: (from: string, to: string) => void;
  updateEdge: (id: string, patch: Partial<Omit<Edge, "id">>) => void;
  setHierarchy: (id: string, parentId: string | null) => void;
  removeHierarchy: (id: string) => void;
  toggleCollapsed: (id: string) => void;
  setTags: (id: string, tags: string[]) => void;
  setNote: (id: string, note: string) => void;
  setNoteDraft: (id: string, note: string) => void;
  setTextDraft: (id: string, text: string) => void;
  reorderElement: (id: string, direction: "up" | "down") => void;
  promoteElement: (id: string) => void;
  demoteElement: (id: string) => void;
  createTopic: (parentId: string | null, shape?: TopicShape) => void;
  captureNotes: (texts: string[], origin?: Vec) => void;
  createFrameFromSelection: () => void;
  groupSelection: () => void;
  ungroupSelection: () => void;
  beginGesture: () => void;
  updateElementLive: (id: string, patch: Record<string, unknown>) => void;
  removeElementsLive: (ids: string[]) => void;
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
      saveError: errorMessage(error, "Could not save this board."),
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
    whiteboardStyle: {
      pen: {
        color: DEFAULT_PEN_COLOR,
        strokeWidth: DEFAULT_PEN_WIDTH,
        opacity: 1,
      },
      highlighter: {
        color: DEFAULT_HIGHLIGHTER_COLOR,
        strokeWidth: DEFAULT_HIGHLIGHTER_WIDTH,
        opacity: HIGHLIGHTER_OPACITY,
      },
    },
    selectedElements: [],
    selectedEdges: [],
    editingId: null,
    editingEdgeId: null,
    outlineOpen: false,
    pendingConnector: null,
    stageSize: { width: 1200, height: 800 },
    saving: false,
    dirty: false,
    savedAt: null,
    saveError: null,
    canUndo: false,
    canRedo: false,

    openDoc: (doc) => {
      commitActiveTextEdit();
      undoStack = [];
      redoStack = [];
      gestureBase = null;
      set({
        doc: {
          ...doc,
          preferences: doc.preferences ?? { ...DEFAULT_PREFERENCES },
        },
        tool: "select",
        selectedElements: [],
        selectedEdges: [],
        editingId: null,
        editingEdgeId: null,
        outlineOpen: false,
        pendingConnector: null,
        dirty: false,
        saveError: null,
        canUndo: false,
        canRedo: false,
      });
    },

    closeDoc: () => {
      commitActiveTextEdit();
      flushSave();
      undoStack = [];
      redoStack = [];
      gestureBase = null;
      set({
        doc: null,
        selectedElements: [],
        selectedEdges: [],
        editingId: null,
        editingEdgeId: null,
        outlineOpen: false,
        pendingConnector: null,
        canUndo: false,
        canRedo: false,
      });
    },

    setTool: (tool) => {
      if (tool !== get().tool) commitActiveTextEdit();
      set({
        tool,
        editingId: null,
        editingEdgeId: null,
        pendingConnector: tool === "connector" ? get().pendingConnector : null,
      });
    },

    setWhiteboardStyle: (variant, patch) => {
      const current = get().whiteboardStyle[variant];
      set({
        whiteboardStyle: {
          ...get().whiteboardStyle,
          [variant]: { ...current, ...patch },
        },
      });
    },

    setSelection: (elements, edges = []) => {
      commitActiveTextEdit();
      set({
        selectedElements: elements,
        selectedEdges: edges,
        editingId: null,
        editingEdgeId: null,
      });
    },

    clearSelection: () => {
      commitActiveTextEdit();
      set({
        selectedElements: [],
        selectedEdges: [],
        editingId: null,
        editingEdgeId: null,
      });
    },

    setEditingId: (id) => {
      if (id !== get().editingId) commitActiveTextEdit();
      set({ editingId: id, ...(id ? { editingEdgeId: null } : {}) });
    },

    setEditingEdgeId: (id) => {
      if (id !== get().editingEdgeId) commitActiveTextEdit();
      set({ editingEdgeId: id, ...(id ? { editingId: null } : {}) });
    },

    setOutlineOpen: (open) => set({ outlineOpen: open }),

    toggleOutline: () => set({ outlineOpen: !get().outlineOpen }),

    setPendingConnector: (id) => set({ pendingConnector: id }),

    setStageSize: (size) => set({ stageSize: size }),

    setViewport: (viewport) => {
      const doc = get().doc;
      if (!doc) return;
      if (doc.preferences.activeView === "whiteboard") {
        set({
          doc: {
            ...doc,
            preferences: { ...doc.preferences, whiteboardViewport: viewport },
          },
          dirty: true,
        });
      } else {
        set({ doc: { ...doc, viewport }, dirty: true });
      }
      scheduleSave();
    },

    zoomBy: (factor) => {
      const { doc, stageSize } = get();
      if (!doc) return;
      const viewport = activeViewport(doc);
      const isWhiteboard = doc.preferences.activeView === "whiteboard";
      const nextZoom = clamp(
        viewport.zoom * factor,
        isWhiteboard ? MIN_WHITEBOARD_ZOOM : MIN_CANVAS_ZOOM,
        isWhiteboard ? MAX_WHITEBOARD_ZOOM : MAX_CANVAS_ZOOM,
      );
      const cx = stageSize.width / 2;
      const cy = stageSize.height / 2;
      const wx = (cx - viewport.x) / viewport.zoom;
      const wy = (cy - viewport.y) / viewport.zoom;
      get().setViewport({
        x: cx - wx * nextZoom,
        y: cy - wy * nextZoom,
        zoom: nextZoom,
      });
    },

    resetZoom: () => {
      const { doc, stageSize } = get();
      if (!doc) return;
      const viewport = activeViewport(doc);
      const cx = stageSize.width / 2;
      const cy = stageSize.height / 2;
      const wx = (cx - viewport.x) / viewport.zoom;
      const wy = (cy - viewport.y) / viewport.zoom;
      get().setViewport({ x: cx - wx, y: cy - wy, zoom: 1 });
    },

    setDocTitle: (title) => {
      const trimmed = title.trim() || "Untitled board";
      commit((draft) => {
        draft.title = trimmed;
      });
    },

    setActiveView: (view) => {
      const doc = get().doc;
      if (!doc || doc.preferences.activeView === view) return;
      commitActiveTextEdit();
      set({
        doc: { ...doc, preferences: { ...doc.preferences, activeView: view } },
        dirty: true,
        tool: view === "whiteboard" ? "pen" : "select",
        editingId: null,
        editingEdgeId: null,
        pendingConnector: null,
        // Selection is per-workspace. Keeping a canvas selection alive while
        // the mind map or whiteboard is open makes the inspector edit invisible elements.
        selectedElements: [],
        selectedEdges: [],
      });
      scheduleSave();
    },

    setMindmapRoot: (id) => {
      const doc = get().doc;
      if (!doc) return;
      set({
        doc: { ...doc, preferences: { ...doc.preferences, mindmapRootId: id } },
        dirty: true,
      });
      scheduleSave();
    },

    addElement: (element, options) => {
      commitActiveTextEdit();
      commit((draft) => {
        Object.assign(draft.elements, { [element.id]: element });
      });
      set({
        selectedElements: options?.select === false ? get().selectedElements : [element.id],
        selectedEdges: [],
        editingId: options?.edit ? element.id : null,
        editingEdgeId: null,
        pendingConnector: null,
      });
    },

    addElements: (elements, options) => {
      if (!elements.length) return;
      commitActiveTextEdit();
      commit((draft) => {
        for (const element of elements) {
          Object.assign(draft.elements, { [element.id]: element });
        }
      });
      set({
        selectedElements:
          options?.select === false ? get().selectedElements : elements.map((el) => el.id),
        selectedEdges: [],
        editingId: null,
        editingEdgeId: null,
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

    updateElement: (id, patch) => {
      commit((draft) => {
        const el = draft.elements[id];
        if (el) Object.assign(el, patch);
      });
    },

    commitElementText: (id, text, height) => {
      commit((draft) => {
        const el = draft.elements[id];
        if (!el) return;
        if (el.type === "frame") {
          el.title = text || "Frame";
          return;
        }
        if (el.type === "stroke") return;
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
          const removed = draft.elements[id];
          const fallbackParent = removed?.hierarchy?.parentId ?? null;
          let order = nextOrder(draft, fallbackParent, id);
          for (const child of Object.values(draft.elements)) {
            if (child.hierarchy?.parentId === id) {
              child.hierarchy.parentId = fallbackParent;
              child.hierarchy.order = order++;
            }
          }
          if (draft.preferences.mindmapRootId === id) {
            draft.preferences.mindmapRootId = null;
          }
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
        editingEdgeId: null,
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
        delete copy.groupId;
        if (el.hierarchy) {
          copy.hierarchy = {
            parentId: el.hierarchy.parentId,
            order: nextOrder(doc, el.hierarchy.parentId),
            collapsed: el.hierarchy.collapsed,
          };
        }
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

    setHierarchy: (id, parentId) => {
      const doc = get().doc;
      if (!doc) return;
      const element = doc.elements[id];
      if (!element || element.type === "frame" || element.scope === "whiteboard") return;
      if (parentId !== null) {
        const parent = doc.elements[parentId];
        if (!parent || parent.type === "frame") return;
        if (createsCycle(doc, id, parentId)) return;
      }
      commit((draft) => {
        const el = draft.elements[id];
        if (!el || el.type === "frame") return;
        el.hierarchy = {
          parentId,
          order: nextOrder(draft, parentId, id),
          collapsed: el.hierarchy?.collapsed,
        };
      });
    },

    removeHierarchy: (id) => {
      const doc = get().doc;
      if (!doc) return;
      const element = doc.elements[id];
      if (!element?.hierarchy) return;
      commit((draft) => {
        const el = draft.elements[id];
        if (!el?.hierarchy) return;
        const fallbackParent = el.hierarchy.parentId;
        let order = nextOrder(draft, fallbackParent, id);
        for (const child of Object.values(draft.elements)) {
          if (child.hierarchy?.parentId === id) {
            child.hierarchy.parentId = fallbackParent;
            child.hierarchy.order = order++;
          }
        }
        if (draft.preferences.mindmapRootId === id) {
          draft.preferences.mindmapRootId = null;
        }
        if (el.scope === "topic") {
          // Topic-only elements have nowhere else to live, so removing them
          // from the tree removes the element itself.
          delete draft.elements[id];
          for (const [edgeId, edge] of Object.entries(draft.edges)) {
            if (edge.from === id || edge.to === id) delete draft.edges[edgeId];
          }
          return;
        }
        delete el.hierarchy;
      });
      if (get().selectedElements.includes(id)) {
        set({ selectedElements: [], selectedEdges: [] });
      }
    },

    toggleCollapsed: (id) => {
      commit((draft) => {
        const hierarchy = draft.elements[id]?.hierarchy;
        if (hierarchy) hierarchy.collapsed = !hierarchy.collapsed;
      });
    },

    setTags: (id, tags) => {
      const seen = new Set<string>();
      const normalized: string[] = [];
      for (const raw of tags) {
        const tag = raw.trim().replace(/^#/, "");
        if (!tag) continue;
        const key = tag.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        normalized.push(tag);
      }
      commit((draft) => {
        const el = draft.elements[id];
        if (!el) return;
        if (normalized.length) el.tags = normalized;
        else delete el.tags;
      });
    },

    setNote: (id, note) => {
      commit((draft) => {
        const el = draft.elements[id];
        if (!el) return;
        if (note.trim()) el.note = note;
        else delete el.note;
      });
    },

    setNoteDraft: (id, note) => {
      live((draft) => {
        const el = draft.elements[id];
        if (!el) return;
        if (note.trim()) el.note = note;
        else delete el.note;
      });
      scheduleSave();
    },

    setTextDraft: (id, text) => {
      live((draft) => {
        const el = draft.elements[id];
        if (!el || el.type === "frame" || el.type === "stroke") return;
        el.text = text;
      });
      scheduleSave();
    },

    reorderElement: (id, direction) => {
      commit((draft) => {
        const updates = reorderSiblings(draft, id, direction);
        if (!updates) return;
        for (const update of updates) {
          const hierarchy = draft.elements[update.id]?.hierarchy;
          if (hierarchy) hierarchy.order = update.order;
        }
      });
    },

    promoteElement: (id) => {
      const doc = get().doc;
      if (!doc) return;
      const target = promoteTarget(doc, id);
      if (!target) return;
      if (target.parentId !== null && createsCycle(doc, id, target.parentId)) {
        return;
      }
      commit((draft) => {
        const hierarchy = draft.elements[id]?.hierarchy;
        if (!hierarchy) return;
        hierarchy.parentId = target.parentId;
        hierarchy.order = target.order;
      });
    },

    demoteElement: (id) => {
      const doc = get().doc;
      if (!doc) return;
      const target = demoteTarget(doc, id);
      if (!target) return;
      if (createsCycle(doc, id, target.parentId)) return;
      commit((draft) => {
        const hierarchy = draft.elements[id]?.hierarchy;
        if (!hierarchy) return;
        hierarchy.parentId = target.parentId;
        hierarchy.order = target.order;
      });
    },

    createTopic: (parentId, shape = "sticky") => {
      const doc = get().doc;
      if (!doc) return;

      let element: CanvasElement;
      if (shape === "sticky") {
        element = createSticky(0, 0);
      } else if (shape === "text") {
        element = createText(0, 0);
        element.width = 260;
        element.height = 60;
        element.fontSize = 17;
      } else {
        element = createShape(shape, 0, 0);
      }

      const order = nextOrder(doc, parentId);
      let x = 120;
      let y = 120;
      if (parentId) {
        const parent = doc.elements[parentId];
        if (!parent) return;
        x = parent.x + parent.width + 80;
        let maxSiblingBottom = Number.NEGATIVE_INFINITY;
        for (const el of Object.values(doc.elements)) {
          if (el.hierarchy?.parentId !== parentId) continue;
          maxSiblingBottom = Math.max(maxSiblingBottom, el.y + el.height);
        }
        y = Number.isFinite(maxSiblingBottom)
          ? maxSiblingBottom + 24
          : parent.y;
      } else {
        let maxBottom = Number.NEGATIVE_INFINITY;
        for (const el of Object.values(doc.elements)) {
          if (el.scope !== undefined) continue;
          maxBottom = Math.max(maxBottom, el.y + el.height);
        }
        if (Number.isFinite(maxBottom)) y = maxBottom + 100;
      }

      element.x = x;
      element.y = y;
      element.z = nextZ(doc);
      element.scope = "topic";
      element.hierarchy = {
        parentId,
        order,
        collapsed: false,
      };

      commit((draft) => {
        if (parentId) {
          const parent = draft.elements[parentId];
          if (parent?.hierarchy) parent.hierarchy.collapsed = false;
        }
        Object.assign(draft.elements, { [element.id]: element });
      });
      set({
        selectedElements: [element.id],
        selectedEdges: [],
        editingId: null,
        editingEdgeId: null,
      });
    },

    captureNotes: (texts, origin) => {
      const cleaned = texts.map((text) => text.trim()).filter(Boolean);
      if (!cleaned.length) return;
      const doc = get().doc;
      if (!doc) return;

      const state = get();
      const zoom = doc.viewport.zoom;
      const resolvedOrigin =
        origin ??
        {
          x: (state.stageSize.width / 2 - doc.viewport.x) / zoom - 180,
          y: (state.stageSize.height / 2 - doc.viewport.y) / zoom - 120,
        };

      const columns = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(cleaned.length))));
      const gap = 24;
      const size = 180;
      const baseZ = nextZ(doc);
      const stickies = cleaned.map((text, index) => {
        const sticky = createSticky(
          resolvedOrigin.x + (index % columns) * (size + gap),
          resolvedOrigin.y + Math.floor(index / columns) * (size + gap),
        );
        sticky.text = text;
        sticky.z = baseZ + index;
        return sticky;
      });

      commit((draft) => {
        for (const sticky of stickies) {
          Object.assign(draft.elements, { [sticky.id]: sticky });
        }
      });
      set({
        selectedElements: stickies.map((sticky) => sticky.id),
        selectedEdges: [],
        editingId: null,
        editingEdgeId: null,
      });
    },

    createFrameFromSelection: () => {
      const { doc, selectedElements } = get();
      if (!doc) return;
      const selected = selectedElements
        .map((id) => doc.elements[id])
        .filter((element) => element !== undefined);
      if (!selected.length) return;

      let minX = Number.POSITIVE_INFINITY;
      let minY = Number.POSITIVE_INFINITY;
      let maxX = Number.NEGATIVE_INFINITY;
      let maxY = Number.NEGATIVE_INFINITY;
      let minZ = Number.POSITIVE_INFINITY;
      for (const element of selected) {
        minX = Math.min(minX, element.x);
        minY = Math.min(minY, element.y);
        maxX = Math.max(maxX, element.x + element.width);
        maxY = Math.max(maxY, element.y + element.height);
        minZ = Math.min(minZ, element.z);
      }

      const padding = 40;
      const frame = createFrame(minX - padding, minY - padding - 20);
      frame.width = maxX - minX + padding * 2;
      frame.height = maxY - minY + padding * 2 + 20;
      frame.z = minZ - 1;

      commit((draft) => {
        Object.assign(draft.elements, { [frame.id]: frame });
      });
      set({
        selectedElements: [frame.id],
        selectedEdges: [],
        editingId: null,
        editingEdgeId: null,
      });
    },

    groupSelection: () => {
      const { doc, selectedElements } = get();
      if (!doc || selectedElements.length < 2) return;
      const groupId = newId("group");
      commit((draft) => {
        for (const id of selectedElements) {
          const element = draft.elements[id];
          if (element) element.groupId = groupId;
        }
      });
    },

    ungroupSelection: () => {
      const { doc, selectedElements } = get();
      if (!doc || !selectedElements.length) return;
      commit((draft) => {
        for (const id of selectedElements) {
          const element = draft.elements[id];
          if (element) delete element.groupId;
        }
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

    removeElementsLive: (ids) => {
      const remove = new Set(ids);
      if (!remove.size) return;
      live((draft) => {
        for (const id of remove) delete draft.elements[id];
      });
      const selected = get().selectedElements;
      const remaining = selected.filter((id) => !remove.has(id));
      if (remaining.length !== selected.length) {
        set({ selectedElements: remaining });
      }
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
        editingEdgeId: null,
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
        editingEdgeId: null,
      });
      scheduleSave();
    },
  };
});
