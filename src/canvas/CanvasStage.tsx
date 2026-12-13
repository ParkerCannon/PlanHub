import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Node as KonvaNode } from "konva/lib/Node";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import { Layer, Line, Rect, Stage } from "react-konva";
import { ConnectorNode } from "@/canvas/ConnectorNode";
import { EdgeTextEditorOverlay } from "@/canvas/EdgeTextEditorOverlay";
import { ElementNode } from "@/canvas/ElementNode";
import { registerCanvasStage } from "@/canvas/exportPng";
import { SelectionTransformer } from "@/canvas/SelectionTransformer";
import { TextEditorOverlay } from "@/canvas/TextEditorOverlay";
import {
  createFrame,
  createShape,
  createSticky,
  createText,
  isCanvasVisible,
  nextZ,
} from "@/core/doc";
import {
  borderPoint,
  clamp,
  edgeGeometry,
  elementRect,
  normalizeRect,
  rectsIntersect,
} from "@/core/geometry";
import type { CanvasElement, Doc, Rect as WorldRect, Tool, Vec, Viewport } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";

type Gesture =
  | { kind: "pan"; last: Vec; viewport: Viewport }
  | {
      kind: "move";
      start: Vec;
      origins: Record<string, Vec>;
      ids: string[];
      moved: boolean;
    }
  | { kind: "marquee"; start: Vec; additive: boolean }
  | { kind: "create"; tool: CreateTool; start: Vec };

type CreateTool = "rect" | "ellipse" | "diamond" | "frame" | "sticky" | "text";

const CREATE_TOOLS: readonly CreateTool[] = [
  "rect",
  "ellipse",
  "diamond",
  "frame",
  "sticky",
  "text",
];

function isCreateTool(tool: Tool): tool is CreateTool {
  return (CREATE_TOOLS as readonly string[]).includes(tool);
}

/** Drags shorter than this are treated as a click and use the default size. */
const MIN_DRAG_SIZE = 6;

/** Smallest size a dragged-out element can have. */
const MIN_ELEMENT_SIZE: Record<CreateTool, { width: number; height: number }> = {
  rect: { width: 40, height: 40 },
  ellipse: { width: 40, height: 40 },
  diamond: { width: 40, height: 40 },
  frame: { width: 160, height: 100 },
  sticky: { width: 80, height: 80 },
  text: { width: 80, height: 28 },
};

const GRID_SIZE = 28;

function isTransformerTarget(node: KonvaNode | null): boolean {
  let current = node;
  while (current) {
    if (current.getClassName() === "Transformer") return true;
    current = current.getParent();
  }
  return false;
}

function withGroupMembers(doc: Doc, ids: string[]): string[] {
  const groupIds = new Set<string>();
  for (const id of ids) {
    const groupId = doc.elements[id]?.groupId;
    if (groupId) groupIds.add(groupId);
  }
  if (!groupIds.size) return ids;
  const result = new Set(ids);
  for (const element of Object.values(doc.elements)) {
    if (element.groupId && groupIds.has(element.groupId)) result.add(element.id);
  }
  return Array.from(result);
}

export function CanvasStage() {
  const doc = useEditorStore((state) => state.doc);
  const tool = useEditorStore((state) => state.tool);
  const viewport = useEditorStore((state) => state.doc?.viewport);
  const stageSize = useEditorStore((state) => state.stageSize);
  const editingId = useEditorStore((state) => state.editingId);
  const editingEdgeId = useEditorStore((state) => state.editingEdgeId);
  const pendingConnector = useEditorStore((state) => state.pendingConnector);
  const setStageSize = useEditorStore((state) => state.setStageSize);

  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<KonvaStage>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const spaceRef = useRef(false);
  const [marquee, setMarquee] = useState<WorldRect | null>(null);
  const [placement, setPlacement] = useState<{ tool: CreateTool; rect: WorldRect } | null>(
    null,
  );
  const [cursorWorld, setCursorWorld] = useState<Vec | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setStageSize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [setStageSize]);

  useEffect(
    () => registerCanvasStage(() => stageRef.current),
    [],
  );

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      event.preventDefault();
      spaceRef.current = true;
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === "Space") spaceRef.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const worldPoint = useCallback((): Vec | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    return stage.getAbsoluteTransform().copy().invert().point(pointer);
  }, []);

  const hitId = useCallback((): string | null => {
    const stage = stageRef.current;
    const current = useEditorStore.getState().doc;
    if (!stage || !current) return null;
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    let node: KonvaNode | null = stage.getIntersection(pointer);
    while (node) {
      const id = node.id();
      if (id && (current.elements[id] || current.edges[id])) return id;
      node = node.getParent();
    }
    return null;
  }, []);

  const createAt = useCallback(
    (anchor: Vec, activeTool: CreateTool, dragRect?: WorldRect) => {
      const state = useEditorStore.getState();
      const current = state.doc;
      if (!current) return;
      const z = nextZ(current);
      const minimum = MIN_ELEMENT_SIZE[activeTool];
      const dragged =
        dragRect !== undefined &&
        (dragRect.width >= MIN_DRAG_SIZE || dragRect.height >= MIN_DRAG_SIZE);
      const bounds = dragged
        ? {
            x: dragRect.x,
            y: dragRect.y,
            width: Math.max(minimum.width, dragRect.width),
            height: Math.max(minimum.height, dragRect.height),
          }
        : null;
      let element: CanvasElement | null = null;
      let edit = false;

      if (activeTool === "sticky") {
        element = bounds
          ? createSticky(bounds.x, bounds.y)
          : createSticky(anchor.x - 90, anchor.y - 90);
        if (bounds) {
          element.width = bounds.width;
          element.height = bounds.height;
        }
        edit = true;
      } else if (activeTool === "text") {
        element = bounds
          ? createText(bounds.x, bounds.y)
          : createText(anchor.x, anchor.y - 22);
        if (bounds) {
          element.width = bounds.width;
          element.height = bounds.height;
        }
        edit = true;
      } else if (activeTool === "frame") {
        const frame = bounds
          ? createFrame(bounds.x, bounds.y)
          : createFrame(anchor.x - 80, anchor.y - 40);
        if (bounds) {
          frame.width = bounds.width;
          frame.height = bounds.height;
        }
        let minZ = 0;
        for (const item of Object.values(current.elements)) {
          minZ = Math.min(minZ, item.z);
        }
        frame.z = minZ - 1;
        element = frame;
        // Dragging a frame defines its area; only a plain click opens the title.
        edit = !dragged;
      } else {
        if (bounds) {
          element = createShape(activeTool, bounds.x, bounds.y);
          element.width = bounds.width;
          element.height = bounds.height;
        } else {
          const shape = createShape(activeTool, 0, 0);
          element = {
            ...shape,
            x: anchor.x - shape.width / 2,
            y: anchor.y - shape.height / 2,
          };
        }
      }

      if (!element) return;
      if (element.type !== "frame") element.z = z;
      state.setTool("select");
      state.addElement(element, { edit });
    },
    [],
  );

  const handleWheel = (event: KonvaEventObject<WheelEvent>) => {
    event.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const state = useEditorStore.getState();
    const current = state.doc;
    if (!current) return;
    if (event.evt.ctrlKey || event.evt.metaKey) {
      const factor = Math.exp(-event.evt.deltaY * 0.0015);
      const next = clamp(current.viewport.zoom * factor, 0.1, 4);
      const wx = (pointer.x - current.viewport.x) / current.viewport.zoom;
      const wy = (pointer.y - current.viewport.y) / current.viewport.zoom;
      state.setViewport({
        x: pointer.x - wx * next,
        y: pointer.y - wy * next,
        zoom: next,
      });
    } else {
      state.setViewport({
        x: current.viewport.x - event.evt.deltaX,
        y: current.viewport.y - event.evt.deltaY,
        zoom: current.viewport.zoom,
      });
    }
  };

  const handleMouseDown = (event: KonvaEventObject<MouseEvent>) => {
    if (isTransformerTarget(event.target)) return;
    const stage = stageRef.current;
    if (!stage) return;
    const state = useEditorStore.getState();
    const current = state.doc;
    if (!current) return;
    const pointer = stage.getPointerPosition();
    const world = worldPoint();
    if (!pointer || !world) return;

    if (state.tool === "hand" || spaceRef.current || event.evt.button === 1) {
      event.evt.preventDefault();
      gestureRef.current = {
        kind: "pan",
        last: pointer,
        viewport: current.viewport,
      };
      return;
    }
    if (event.evt.button !== 0) return;

    const id = hitId();

    if (state.tool !== "select") {
      if (state.tool === "connector") {
        if (!id || !current.elements[id]) {
          state.setPendingConnector(null);
          return;
        }
        if (state.pendingConnector && state.pendingConnector !== id) {
          state.addEdge(state.pendingConnector, id);
          state.setPendingConnector(null);
        } else if (!state.pendingConnector) {
          state.setPendingConnector(id);
        } else {
          state.setPendingConnector(null);
        }
        return;
      }
      if (isCreateTool(state.tool)) {
        gestureRef.current = { kind: "create", tool: state.tool, start: world };
        setPlacement({
          tool: state.tool,
          rect: { x: world.x, y: world.y, width: 0, height: 0 },
        });
        return;
      }
      return;
    }

    if (id) {
      if (current.edges[id]) {
        state.setSelection([], [id]);
        gestureRef.current = null;
        return;
      }
      const targetIds = withGroupMembers(current, [id]);
      if (event.evt.shiftKey) {
        const allSelected = targetIds.every((targetId) =>
          state.selectedElements.includes(targetId),
        );
        const next = allSelected
          ? state.selectedElements.filter(
              (item) => !targetIds.includes(item),
            )
          : Array.from(new Set([...state.selectedElements, ...targetIds]));
        state.setSelection(next, []);
        if (allSelected) {
          gestureRef.current = null;
          return;
        }
      } else if (
        !targetIds.every((targetId) =>
          state.selectedElements.includes(targetId),
        )
      ) {
        state.setSelection(targetIds, []);
      }
      const ids = useEditorStore.getState().selectedElements;
      const origins: Record<string, Vec> = {};
      for (const elementId of ids) {
        const el = current.elements[elementId];
        if (el) origins[elementId] = { x: el.x, y: el.y };
      }
      gestureRef.current = {
        kind: "move",
        start: world,
        origins,
        ids,
        moved: false,
      };
      return;
    }

    if (!event.evt.shiftKey) state.setSelection([], []);
    gestureRef.current = { kind: "marquee", start: world, additive: event.evt.shiftKey };
    setMarquee({ x: world.x, y: world.y, width: 0, height: 0 });
  };

  const handleMouseMove = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const state = useEditorStore.getState();
    const world = worldPoint();
    const gesture = gestureRef.current;

    if (!gesture && state.tool === "connector" && state.pendingConnector) {
      setCursorWorld(world);
    } else if (!gesture) {
      setCursorWorld(null);
    }

    if (!gesture) return;

    if (gesture.kind === "pan") {
      state.setViewport({
        x: gesture.viewport.x + (pointer.x - gesture.last.x),
        y: gesture.viewport.y + (pointer.y - gesture.last.y),
        zoom: gesture.viewport.zoom,
      });
      return;
    }
    if (!world) return;

    if (gesture.kind === "create") {
      setPlacement({
        tool: gesture.tool,
        rect: normalizeRect(gesture.start, world),
      });
      return;
    }

    if (gesture.kind === "move") {
      const dx = world.x - gesture.start.x;
      const dy = world.y - gesture.start.y;
      if (!gesture.moved && Math.abs(dx) + Math.abs(dy) < 2) return;
      if (!gesture.moved) {
        gesture.moved = true;
        state.beginGesture();
      }
      state.moveElementsLive(gesture.origins, dx, dy);
      return;
    }

    setMarquee(normalizeRect(gesture.start, world));
  };

  const handleMouseUp = useCallback(() => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (!gesture) return;
    const state = useEditorStore.getState();
    if (gesture.kind === "move" && gesture.moved) {
      state.endGesture();
    }
    if (gesture.kind === "create") {
      const world = worldPoint() ?? gesture.start;
      createAt(gesture.start, gesture.tool, normalizeRect(gesture.start, world));
      setPlacement(null);
    }
    if (gesture.kind === "marquee") {
      const world = worldPoint();
      if (world) {
        const rect = normalizeRect(gesture.start, world);
        if (rect.width > 2 || rect.height > 2) {
          const current = state.doc;
          if (current) {
            const hits = withGroupMembers(
              current,
              Object.values(current.elements)
                .filter(
                  (el) =>
                    isCanvasVisible(el) && rectsIntersect(elementRect(el), rect),
                )
                .map((el) => el.id),
            );
            const base = gesture.additive ? state.selectedElements : [];
            state.setSelection(Array.from(new Set([...base, ...hits])), []);
          }
        }
      }
    }
    setMarquee(null);
  }, [createAt, worldPoint]);

  useEffect(() => {
    const onUp = () => handleMouseUp();
    window.addEventListener("mouseup", onUp);
    return () => window.removeEventListener("mouseup", onUp);
  }, [handleMouseUp]);

  const handleDoubleClick = () => {
    const state = useEditorStore.getState();
    if (!state.doc) return;
    const id = hitId();
    if (id && state.doc.elements[id]) {
      state.setTool("select");
      state.setSelection([id]);
      state.setEditingId(id);
      return;
    }
    if (id && state.doc.edges[id]) {
      state.setTool("select");
      state.setSelection([], [id]);
      state.setEditingEdgeId(id);
      return;
    }
    if (!id) {
      const world = worldPoint();
      if (world) createAt(world, "text");
    }
  };

  const elements = useMemo(() => {
    if (!doc) return [];
    return Object.values(doc.elements)
      .filter(isCanvasVisible)
      .sort((a, b) => a.z - b.z);
  }, [doc]);

  const edgeNodes = useMemo(() => {
    if (!doc) return [];
    return Object.values(doc.edges).map((edge) => {
      const fromEl = doc.elements[edge.from];
      const toEl = doc.elements[edge.to];
      if (!fromEl || !toEl || !isCanvasVisible(fromEl) || !isCanvasVisible(toEl)) {
        return null;
      }
      const geometry = edgeGeometry(doc, edge);
      if (!geometry) return null;
      return (
        <ConnectorNode
          key={edge.id}
          edge={edge}
          from={geometry.from}
          to={geometry.to}
          hideLabel={editingEdgeId === edge.id}
        />
      );
    });
  }, [doc, editingEdgeId]);

  if (!doc || !viewport) return null;

  const editing = editingId ? doc.elements[editingId] : null;
  const editingEdge = editingEdgeId ? doc.edges[editingEdgeId] : null;
  const editingEdgeGeometry = editingEdge ? edgeGeometry(doc, editingEdge) : null;
  const pendingElement = pendingConnector ? doc.elements[pendingConnector] : null;
  const pendingPoint = pendingElement
    ? {
        x: pendingElement.x + pendingElement.width / 2,
        y: pendingElement.y + pendingElement.height / 2,
      }
    : null;
  const preview =
    pendingElement && pendingPoint && cursorWorld
      ? {
          from: borderPoint(elementRect(pendingElement), cursorWorld),
          to: cursorWorld,
        }
      : null;

  const cursor =
    tool === "hand" ? "grab" : tool === "select" ? "default" : "crosshair";

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none overflow-hidden"
      style={{ cursor, backgroundColor: "#0b0e14" }}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            viewport.zoom >= 0.3
              ? "radial-gradient(circle, rgba(148,163,184,0.20) 1px, transparent 1px)"
              : "none",
          backgroundSize: `${GRID_SIZE * viewport.zoom}px ${GRID_SIZE * viewport.zoom}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        }}
      />
      <Stage
        ref={stageRef}
        width={stageSize.width}
        height={stageSize.height}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.zoom}
        scaleY={viewport.zoom}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onDblClick={handleDoubleClick}
        onContextMenu={(event) => event.evt.preventDefault()}
      >
        <Layer>{edgeNodes}</Layer>
        <Layer>{elements.map((el) => (
          <ElementNode key={el.id} el={el} hideText={editingId === el.id} />
        ))}</Layer>
        <Layer listening={false}>
          {pendingElement ? (
            <Rect
              x={pendingElement.x}
              y={pendingElement.y}
              width={pendingElement.width}
              height={pendingElement.height}
              stroke="#5eead4"
              strokeWidth={1.5 / viewport.zoom}
              dash={[6 / viewport.zoom, 4 / viewport.zoom]}
              cornerRadius={8}
            />
          ) : null}
          {preview ? (
            <Line
              points={[preview.from.x, preview.from.y, preview.to.x, preview.to.y]}
              stroke="#5eead4"
              strokeWidth={2 / viewport.zoom}
              dash={[6 / viewport.zoom, 5 / viewport.zoom]}
            />
          ) : null}
          {marquee ? (
            <Rect
              x={marquee.x}
              y={marquee.y}
              width={marquee.width}
              height={marquee.height}
              fill="rgba(94,234,212,0.08)"
              stroke="#5eead4"
              strokeWidth={1.2 / viewport.zoom}
              dash={[5 / viewport.zoom, 4 / viewport.zoom]}
            />
          ) : null}
          {placement ? (
            <Rect
              x={placement.rect.x}
              y={placement.rect.y}
              width={placement.rect.width}
              height={placement.rect.height}
              fill="rgba(94,234,212,0.10)"
              stroke="#5eead4"
              strokeWidth={1.4 / viewport.zoom}
              dash={[6 / viewport.zoom, 4 / viewport.zoom]}
              cornerRadius={6}
            />
          ) : null}
        </Layer>
        <Layer>
          <SelectionTransformer stageRef={stageRef} zoom={viewport.zoom} />
        </Layer>
      </Stage>
      {editing ? (
        <TextEditorOverlay key={editing.id} el={editing} viewport={viewport} />
      ) : null}
      {editingEdge && editingEdgeGeometry ? (
        <EdgeTextEditorOverlay
          key={editingEdge.id}
          edge={editingEdge}
          from={editingEdgeGeometry.from}
          to={editingEdgeGeometry.to}
          viewport={viewport}
        />
      ) : null}
      {tool === "connector" ? (
        <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-[#2a3342] bg-[#11151d] px-4 py-2 text-xs text-[#9aa6b8] shadow-xl">
          {pendingConnector
            ? "Click another shape to connect · Esc to cancel"
            : "Click a shape to start a connection"}
        </div>
      ) : null}
    </div>
  );
}
