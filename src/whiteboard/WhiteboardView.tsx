import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Circle, Layer, Line, Rect, Stage } from "react-konva";
import {
  DEFAULT_VIEWPORT,
  isWhiteboardElement,
  MAX_WHITEBOARD_ZOOM,
  MIN_WHITEBOARD_ZOOM,
  nextZ,
} from "@/core/doc";
import {
  clamp,
  elementRect,
  normalizeRect,
  rectsIntersect,
} from "@/core/geometry";
import type {
  Rect as WorldRect,
  StrokeElement,
  Vec,
  Viewport,
} from "@/core/types";
import { useEditorStore } from "@/state/editorStore";
import { WhiteboardToolbar } from "@/whiteboard/WhiteboardToolbar";
import {
  createStroke,
  strokeHitsPoint,
  whiteboardContentBounds,
  type StrokeVariant,
} from "@/whiteboard/strokes";

type Gesture =
  | { kind: "pan"; pointer: Vec; viewport: Viewport }
  | { kind: "draw"; variant: StrokeVariant; points: Vec[] }
  | { kind: "erase"; active: boolean }
  | {
      kind: "move";
      start: Vec;
      origins: Record<string, Vec>;
      ids: string[];
      moved: boolean;
    }
  | { kind: "marquee"; start: Vec; last: Vec; additive: boolean };

const GRID_SIZE = 28;
const HIT_TOLERANCE = 8;
const FIT_PADDING = 96;

const StrokeNode = memo(function StrokeNode({ el }: { el: StrokeElement }) {
  return (
    <Line
      x={el.x}
      y={el.y}
      points={el.points}
      stroke={el.color}
      strokeWidth={el.strokeWidth}
      opacity={el.opacity}
      lineCap="round"
      lineJoin="round"
    />
  );
});

export function WhiteboardView() {
  const doc = useEditorStore((state) => state.doc);
  const tool = useEditorStore((state) => state.tool);
  const viewport =
    useEditorStore((state) => state.doc?.preferences.whiteboardViewport) ??
    DEFAULT_VIEWPORT;
  const stageSize = useEditorStore((state) => state.stageSize);
  const selectedElements = useEditorStore((state) => state.selectedElements);
  const whiteboardStyle = useEditorStore((state) => state.whiteboardStyle);
  const setStageSize = useEditorStore((state) => state.setStageSize);

  const containerRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const spaceRef = useRef(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [draftPoints, setDraftPoints] = useState<Vec[]>([]);
  const [marquee, setMarquee] = useState<WorldRect | null>(null);
  const [cursorWorld, setCursorWorld] = useState<Vec | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const initial = element.getBoundingClientRect();
    if (initial.width && initial.height) {
      setStageSize({ width: initial.width, height: initial.height });
    }
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setStageSize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [setStageSize]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      event.preventDefault();
      spaceRef.current = true;
      setSpaceDown(true);
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === "Space") {
        spaceRef.current = false;
        setSpaceDown(false);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const screenPoint = useCallback((clientX: number, clientY: number): Vec => {
    const rect = containerRef.current?.getBoundingClientRect();
    return {
      x: clientX - (rect?.left ?? 0),
      y: clientY - (rect?.top ?? 0),
    };
  }, []);

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Vec => {
      const current = useEditorStore.getState().doc;
      const vp = current?.preferences.whiteboardViewport ?? DEFAULT_VIEWPORT;
      const screen = screenPoint(clientX, clientY);
      return {
        x: (screen.x - vp.x) / vp.zoom,
        y: (screen.y - vp.y) / vp.zoom,
      };
    },
    [screenPoint],
  );

  /** Wheel pans by default; Ctrl/Meta + wheel zooms around the pointer. */
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const state = useEditorStore.getState();
      const current = state.doc;
      if (!current) return;
      const vp = current.preferences.whiteboardViewport ?? DEFAULT_VIEWPORT;
      const rect = element.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;

      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * 0.0015);
        const zoom = clamp(
          vp.zoom * factor,
          MIN_WHITEBOARD_ZOOM,
          MAX_WHITEBOARD_ZOOM,
        );
        const wx = (px - vp.x) / vp.zoom;
        const wy = (py - vp.y) / vp.zoom;
        state.setViewport({
          x: px - wx * zoom,
          y: py - wy * zoom,
          zoom,
        });
      } else {
        state.setViewport({
          x: vp.x - event.deltaX,
          y: vp.y - event.deltaY,
          zoom: vp.zoom,
        });
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  const hitStrokeId = useCallback((world: Vec, zoom: number): string | null => {
    const current = useEditorStore.getState().doc;
    if (!current) return null;
    const tolerance = HIT_TOLERANCE / zoom;
    const items = Object.values(current.elements)
      .filter(isWhiteboardElement)
      .sort((a, b) => b.z - a.z);
    for (const el of items) {
      if (el.type === "stroke" && strokeHitsPoint(el, world, tolerance)) {
        return el.id;
      }
    }
    return null;
  }, []);

  const eraseAt = useCallback((world: Vec, zoom: number) => {
    const state = useEditorStore.getState();
    const current = state.doc;
    if (!current) return;
    const tolerance = HIT_TOLERANCE / zoom;
    const hits = Object.values(current.elements)
      .filter(
        (el) =>
          isWhiteboardElement(el) &&
          el.type === "stroke" &&
          strokeHitsPoint(el, world, tolerance),
      )
      .map((el) => el.id);
    if (!hits.length) return;

    const gesture = gestureRef.current;
    if (gesture?.kind === "erase" && !gesture.active) {
      state.beginGesture();
      gesture.active = true;
    }
    state.removeElementsLive(hits);
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.button !== 1) return;
    const target = event.target as HTMLElement | null;
    // Toolbar controls are React children of this surface; clicking them must
    // never begin a draw, erase or marquee gesture on the board.
    if (target?.closest("[data-whiteboard-toolbar='true']")) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events may not have an active pointer id.
    }

    const state = useEditorStore.getState();
    const current = state.doc;
    if (!current) return;
    const vp = current.preferences.whiteboardViewport ?? DEFAULT_VIEWPORT;
    const screen = screenPoint(event.clientX, event.clientY);
    const world = clientToWorld(event.clientX, event.clientY);

    if (state.tool === "hand" || spaceRef.current || event.button === 1) {
      event.preventDefault();
      gestureRef.current = { kind: "pan", pointer: screen, viewport: vp };
      return;
    }
    if (event.button !== 0) return;

    if (state.tool === "pen" || state.tool === "highlighter") {
      gestureRef.current = { kind: "draw", variant: state.tool, points: [world] };
      setDraftPoints([world]);
      return;
    }
    if (state.tool === "eraser") {
      gestureRef.current = { kind: "erase", active: false };
      setCursorWorld(world);
      eraseAt(world, vp.zoom);
      return;
    }

    const id = hitStrokeId(world, vp.zoom);
    if (id) {
      const targetIds = [id];
      if (event.shiftKey) {
        const allSelected = targetIds.every((targetId) =>
          state.selectedElements.includes(targetId),
        );
        state.setSelection(
          allSelected
            ? state.selectedElements.filter(
                (item) => !targetIds.includes(item),
              )
            : Array.from(new Set([...state.selectedElements, ...targetIds])),
        );
      } else if (!state.selectedElements.includes(id)) {
        state.setSelection([id]);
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

    if (!event.shiftKey) state.setSelection([]);
    gestureRef.current = {
      kind: "marquee",
      start: world,
      last: world,
      additive: event.shiftKey,
    };
    setMarquee({ x: world.x, y: world.y, width: 0, height: 0 });
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    const state = useEditorStore.getState();
    const vp = state.doc?.preferences.whiteboardViewport ?? DEFAULT_VIEWPORT;
    const screen = screenPoint(event.clientX, event.clientY);
    const world = clientToWorld(event.clientX, event.clientY);

    if (!gesture) {
      const overToolbar = (event.target as HTMLElement | null)?.closest(
        "[data-whiteboard-toolbar='true']",
      );
      setCursorWorld(!overToolbar && state.tool === "eraser" ? world : null);
      return;
    }

    if (gesture.kind === "pan") {
      state.setViewport({
        x: gesture.viewport.x + (screen.x - gesture.pointer.x),
        y: gesture.viewport.y + (screen.y - gesture.pointer.y),
        zoom: gesture.viewport.zoom,
      });
      return;
    }

    if (gesture.kind === "draw") {
      const last = gesture.points[gesture.points.length - 1];
      const minStep = 1 / vp.zoom;
      if (!last || Math.hypot(world.x - last.x, world.y - last.y) >= minStep) {
        gesture.points.push(world);
        setDraftPoints([...gesture.points]);
      }
      return;
    }

    if (gesture.kind === "erase") {
      setCursorWorld(world);
      eraseAt(world, vp.zoom);
      return;
    }

    if (gesture.kind === "move") {
      const dx = world.x - gesture.start.x;
      const dy = world.y - gesture.start.y;
      if (!gesture.moved && Math.hypot(dx, dy) * vp.zoom < 2) return;
      if (!gesture.moved) {
        gesture.moved = true;
        state.beginGesture();
      }
      state.moveElementsLive(gesture.origins, dx, dy);
      return;
    }

    gesture.last = world;
    setMarquee(normalizeRect(gesture.start, world));
  };

  const finishGesture = useCallback(() => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (!gesture) return;

    const state = useEditorStore.getState();
    const current = state.doc;

    if (gesture.kind === "draw" && current) {
      const style = state.whiteboardStyle[gesture.variant];
      const stroke = createStroke(gesture.points, {
        variant: gesture.variant,
        color: style.color,
        strokeWidth: style.strokeWidth,
        opacity: style.opacity,
        z: nextZ(current),
      });
      state.addElement(stroke, { select: false });
      setDraftPoints([]);
      return;
    }
    if (gesture.kind === "erase" || gesture.kind === "move") {
      if (gesture.kind === "move" ? gesture.moved : gesture.active) {
        state.endGesture();
      }
      return;
    }
    if (gesture.kind === "marquee" && current) {
      const rect = normalizeRect(gesture.start, gesture.last);
      if (rect.width > 1 || rect.height > 1) {
        const hits = Object.values(current.elements)
          .filter(
            (el) =>
              isWhiteboardElement(el) && rectsIntersect(elementRect(el), rect),
          )
          .map((el) => el.id);
        const base = gesture.additive ? state.selectedElements : [];
        state.setSelection(Array.from(new Set([...base, ...hits])));
      }
      setMarquee(null);
    }
  }, []);

  useEffect(() => {
    const onUp = () => {
      setCursorWorld(null);
      finishGesture();
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [finishGesture]);

  const fit = useCallback(() => {
    const state = useEditorStore.getState();
    const current = state.doc;
    if (!current) return;
    const elements = Object.values(current.elements).filter(isWhiteboardElement);
    const bounds = whiteboardContentBounds(elements, FIT_PADDING);
    if (!bounds) {
      state.setViewport({ ...DEFAULT_VIEWPORT });
      return;
    }
    const zoom = clamp(
      Math.min(
        stageSize.width / Math.max(1, bounds.width),
        stageSize.height / Math.max(1, bounds.height),
      ),
      MIN_WHITEBOARD_ZOOM,
      1.5,
    );
    state.setViewport({
      x: (stageSize.width - bounds.width * zoom) / 2 - bounds.x * zoom,
      y: (stageSize.height - bounds.height * zoom) / 2 - bounds.y * zoom,
      zoom,
    });
  }, [stageSize]);

  const strokes = useMemo(() => {
    if (!doc) return [];
    return Object.values(doc.elements)
      .filter(isWhiteboardElement)
      .sort((a, b) => a.z - b.z);
  }, [doc]);

  const selected = useMemo(() => {
    if (!doc) return [];
    return selectedElements
      .map((id) => doc.elements[id])
      .filter(
        (el): el is StrokeElement =>
          el !== undefined && isWhiteboardElement(el) && el.type === "stroke",
      );
  }, [doc, selectedElements]);

  if (!doc) return null;

  const activeStyle = whiteboardStyle[tool === "highlighter" ? "highlighter" : "pen"];
  const draftFlat: number[] = [];
  for (const point of draftPoints) draftFlat.push(point.x, point.y);

  const cursor =
    tool === "hand" || spaceDown
      ? "grab"
      : tool === "pen" || tool === "highlighter" || tool === "eraser"
        ? "crosshair"
        : "default";

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full select-none overflow-hidden"
      style={{ cursor, backgroundColor: "#0b0e14", touchAction: "none" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            viewport.zoom >= 0.3
              ? "radial-gradient(circle, rgba(148,163,184,0.16) 1px, transparent 1px)"
              : "none",
          backgroundSize: `${GRID_SIZE * viewport.zoom}px ${GRID_SIZE * viewport.zoom}px`,
          backgroundPosition: `${viewport.x}px ${viewport.y}px`,
        }}
      />
      <Stage
        listening={false}
        width={stageSize.width}
        height={stageSize.height}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.zoom}
        scaleY={viewport.zoom}
      >
        <Layer>
          {strokes.map((el) =>
            el.type === "stroke" ? <StrokeNode key={el.id} el={el} /> : null,
          )}
        </Layer>
        <Layer>
          {draftFlat.length >= 2 ? (
            <Line
              points={draftFlat}
              stroke={activeStyle.color}
              strokeWidth={activeStyle.strokeWidth}
              opacity={activeStyle.opacity}
              lineCap="round"
              lineJoin="round"
            />
          ) : null}
          {selected.map((el) => (
            <Rect
              key={`sel-${el.id}`}
              x={el.x - 3 / viewport.zoom}
              y={el.y - 3 / viewport.zoom}
              width={el.width + 6 / viewport.zoom}
              height={el.height + 6 / viewport.zoom}
              stroke="#5eead4"
              strokeWidth={1.2 / viewport.zoom}
              dash={[5 / viewport.zoom, 4 / viewport.zoom]}
            />
          ))}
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
          {tool === "eraser" && cursorWorld ? (
            <Circle
              x={cursorWorld.x}
              y={cursorWorld.y}
              radius={HIT_TOLERANCE / viewport.zoom}
              fill="rgba(251,113,133,0.10)"
              stroke="#fb7185"
              strokeWidth={1.2 / viewport.zoom}
            />
          ) : null}
        </Layer>
      </Stage>
      <WhiteboardToolbar onFit={fit} />
    </div>
  );
}
