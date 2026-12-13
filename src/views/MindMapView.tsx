import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Crosshair,
  Diamond,
  ListTree,
  Maximize2,
  Minus,
  Plus,
  Square,
  StickyNote,
  Target,
  Type,
  Workflow,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { elementText } from "@/core/doc";
import { normalizeRect, rectsIntersect } from "@/core/geometry";
import { buildForest } from "@/core/hierarchy";
import {
  layoutMindmap,
  type MindmapCard,
  type MindmapLayout,
} from "@/core/mindmap";
import type { CanvasElement, Rect as WorldRect, TopicShape, Vec } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";

interface Size {
  width: number;
  height: number;
}

type MindmapGesture =
  | {
      kind: "pan";
      startX: number;
      startY: number;
      viewX: number;
      viewY: number;
    }
  | {
      kind: "marquee";
      start: Vec;
      startX: number;
      startY: number;
      additive: boolean;
      moved: boolean;
    };

const MIN_SCALE = 0.15;
const MAX_SCALE = 2.5;
const FIT_PADDING = 72;

const SHAPE_META: Record<
  TopicShape,
  { label: string; icon: LucideIcon; radius: string; surface: string }
> = {
  sticky: {
    label: "Sticky note",
    icon: StickyNote,
    radius: "rounded-xl",
    surface: "border-[#f3cf6b]/30 bg-[#211d10] text-[#f6e7b6]",
  },
  rect: {
    label: "Rectangle",
    icon: Square,
    radius: "rounded-md",
    surface: "border-[#2a3342] bg-[#11151d] text-[#dbe2ec]",
  },
  ellipse: {
    label: "Ellipse",
    icon: Circle,
    radius: "rounded-full",
    surface: "border-[#38bdf8]/25 bg-[#0f1a22] text-[#dbeafe]",
  },
  diamond: {
    label: "Diamond",
    icon: Diamond,
    radius: "rounded-[12px]",
    surface: "border-[#a78bfa]/35 bg-[#171325] text-[#e9e2ff]",
  },
  text: {
    label: "Text",
    icon: Type,
    radius: "rounded-md",
    surface: "border-transparent bg-transparent text-[#dbe2ec]",
  },
};

const TOPIC_SHAPES = (Object.keys(SHAPE_META) as TopicShape[]).map((id) => ({
  id,
  ...SHAPE_META[id],
}));

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, value));
}

function fitTransform(bounds: MindmapLayout["bounds"], size: Size) {
  if (!size.width || !size.height || !bounds.width || !bounds.height) {
    return { x: 0, y: 0, scale: 1 };
  }
  const scale = clampScale(
    Math.min(
      (size.width - FIT_PADDING * 2) / bounds.width,
      (size.height - FIT_PADDING * 2) / bounds.height,
    ),
  );
  return {
    x: (size.width - bounds.width * scale) / 2,
    y: (size.height - bounds.height * scale) / 2,
    scale,
  };
}

function MindmapCardNode({
  card,
  topicShape,
}: {
  card: MindmapCard;
  topicShape: TopicShape;
}) {
  const selected = useEditorStore((state) =>
    state.selectedElements.includes(card.id),
  );
  const setSelection = useEditorStore((state) => state.setSelection);
  const toggleCollapsed = useEditorStore((state) => state.toggleCollapsed);
  const createTopic = useEditorStore((state) => state.createTopic);
  const setMindmapRoot = useEditorStore((state) => state.setMindmapRoot);
  const commitElementText = useEditorStore((state) => state.commitElementText);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(card.text);
  const meta = SHAPE_META[card.shape];
  const ShapeIcon = meta.icon;

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next !== card.text) commitElementText(card.id, next);
  };

  const cancel = () => {
    setDraft(card.text);
    setEditing(false);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={card.text || "Untitled topic"}
      data-mindmap-card={card.id}
      onClick={(event) => {
        if (event.shiftKey) {
          const state = useEditorStore.getState();
          const selected = state.selectedElements;
          state.setSelection(
            selected.includes(card.id)
              ? selected.filter((id) => id !== card.id)
              : [...selected, card.id],
          );
          return;
        }
        setSelection([card.id]);
      }}
      onMouseDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => {
        event.stopPropagation();
        setDraft(card.text);
        setEditing(true);
      }}
      style={{
        position: "absolute",
        left: card.x,
        top: card.y,
        width: card.width,
        height: card.height,
      }}
      className={[
        "group flex cursor-default items-center border px-3 text-sm shadow-[0_8px_20px_rgba(0,0,0,0.28)] outline-none transition-colors focus:ring-2 focus:ring-[#5eead4]/40",
        meta.radius,
        card.isRoot
          ? "border-[#5eead4]/45 bg-[#10312e] text-[#ccfbf1]"
          : meta.surface,
        selected ? "ring-2 ring-[#5eead4]/50" : "",
      ].join(" ")}
    >
      <ShapeIcon
        size={13}
        className="mr-1.5 shrink-0 opacity-60"
        aria-hidden="true"
      />
      {editing ? (
        <input
          autoFocus
          value={draft}
          spellCheck={false}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              cancel();
            }
          }}
          className="w-full bg-transparent text-sm text-inherit outline-none"
        />
      ) : (
        <span className="line-clamp-2 min-w-0 flex-1 pr-1">
          {card.text || <span className="text-[#6f7b8d]">Untitled</span>}
        </span>
      )}

      <div className="ml-1 flex shrink-0 items-center gap-0.5">
        {card.hasChildren ? (
          <button
            type="button"
            title={card.collapsed ? "Expand" : "Collapse"}
            aria-label={card.collapsed ? "Expand" : "Collapse"}
            onClick={(event) => {
              event.stopPropagation();
              toggleCollapsed(card.id);
            }}
            className="flex h-6 w-6 items-center justify-center rounded-md text-current opacity-60 transition-opacity hover:bg-white/10 hover:opacity-100"
          >
            {card.collapsed ? (
              <ChevronRight size={13} />
            ) : (
              <ChevronDown size={13} />
            )}
          </button>
        ) : null}
        <button
          type="button"
          title="Add child"
          aria-label="Add child"
          onClick={(event) => {
            event.stopPropagation();
            createTopic(card.id, topicShape);
          }}
          className="flex h-6 w-6 items-center justify-center rounded-md text-current opacity-60 transition-opacity hover:bg-white/10 hover:opacity-100"
        >
          <Plus size={13} />
        </button>
        {!card.isRoot ? (
          <button
            type="button"
            title="Focus this branch"
            aria-label="Focus this branch"
            onClick={(event) => {
              event.stopPropagation();
              setMindmapRoot(card.id);
            }}
            className="flex h-6 w-6 items-center justify-center rounded-md text-current opacity-0 transition-opacity hover:bg-white/10 group-hover:opacity-60 group-focus:opacity-100"
          >
            <Target size={13} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function MindMapView() {
  const doc = useEditorStore((state) => state.doc);
  const createTopic = useEditorStore((state) => state.createTopic);
  const setMindmapRoot = useEditorStore((state) => state.setMindmapRoot);
  const setActiveView = useEditorStore((state) => state.setActiveView);
  const outlineOpen = useEditorStore((state) => state.outlineOpen);
  const toggleOutline = useEditorStore((state) => state.toggleOutline);

  const containerRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<MindmapGesture | null>(null);
  const spaceRef = useRef(false);
  const viewRef = useRef({ x: 0, y: 0, scale: 1 });
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });
  const [topicShape, setTopicShape] = useState<TopicShape>("sticky");
  const [marquee, setMarquee] = useState<WorldRect | null>(null);
  const [interaction, setInteraction] = useState<"pan" | "marquee" | null>(null);
  const [spaceDown, setSpaceDown] = useState(false);

  viewRef.current = view;

  const roots = useMemo(() => (doc ? buildForest(doc) : []), [doc]);
  const storedRoot = doc?.preferences.mindmapRootId ?? null;
  const layout = useMemo(
    () => (doc ? layoutMindmap(doc, storedRoot) : null),
    [doc, storedRoot],
  );

  const focusChain = useMemo(() => {
    if (!doc || !storedRoot) return [] as CanvasElement[];
    const chain: CanvasElement[] = [];
    const seen = new Set<string>();
    let current: string | null = storedRoot;
    while (current && doc.elements[current] && !seen.has(current)) {
      seen.add(current);
      const element: CanvasElement = doc.elements[current];
      chain.unshift(element);
      current = element.hierarchy?.parentId ?? null;
    }
    return chain;
  }, [doc, storedRoot]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setSize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fit = useCallback(() => {
    if (layout) setView(fitTransform(layout.bounds, size));
  }, [layout, size]);

  useEffect(() => {
    if (!layout || !size.width || !size.height) return;
    setView(fitTransform(layout.bounds, size));
    // Only refit when the projection root or available space changes, not on
    // every text edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout?.rootId, layout?.bounds.width, layout?.bounds.height, size.width, size.height]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * 0.0015);
        setView((current) => {
          const scale = clampScale(current.scale * factor);
          const wx = (px - current.x) / current.scale;
          const wy = (py - current.y) / current.scale;
          return { scale, x: px - wx * scale, y: py - wy * scale };
        });
      } else {
        setView((current) => ({
          ...current,
          x: current.x - event.deltaX,
          y: current.y - event.deltaY,
        }));
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) {
        return;
      }
      event.preventDefault();
      spaceRef.current = true;
      setSpaceDown(true);
    };
    const up = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      spaceRef.current = false;
      setSpaceDown(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  const pointFromClient = useCallback(
    (clientX: number, clientY: number): Vec | null => {
      const element = containerRef.current;
      if (!element) return null;
      const rect = element.getBoundingClientRect();
      const current = viewRef.current;
      return {
        x: (clientX - rect.left - current.x) / current.scale,
        y: (clientY - rect.top - current.y) / current.scale,
      };
    },
    [],
  );

  useEffect(() => {
    const onUp = (event: MouseEvent) => {
      const gesture = gestureRef.current;
      if (!gesture) return;
      gestureRef.current = null;
      setInteraction(null);
      if (gesture.kind !== "marquee") return;

      const state = useEditorStore.getState();
      const end =
        pointFromClient(event.clientX, event.clientY) ?? gesture.start;
      const rect = normalizeRect(gesture.start, end);
      if (gesture.moved && (rect.width > 2 || rect.height > 2)) {
        const hits = (layout?.cards ?? [])
          .filter((card) =>
            rectsIntersect(
              { x: card.x, y: card.y, width: card.width, height: card.height },
              rect,
            ),
          )
          .map((card) => card.id);
        const base = gesture.additive ? state.selectedElements : [];
        state.setSelection(Array.from(new Set([...base, ...hits])));
      } else {
        state.clearSelection();
      }
      setMarquee(null);
    };
    window.addEventListener("mouseup", onUp);
    return () => window.removeEventListener("mouseup", onUp);
  }, [layout, pointFromClient]);

  const cardMap = useMemo(() => {
    const map = new Map<string, MindmapCard>();
    for (const card of layout?.cards ?? []) map.set(card.id, card);
    return map;
  }, [layout]);

  if (!doc) return null;

  const zoomBy = (factor: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const px = rect.width / 2;
    const py = rect.height / 2;
    setView((current) => {
      const scale = clampScale(current.scale * factor);
      const wx = (px - current.x) / current.scale;
      const wy = (py - current.y) / current.scale;
      return { scale, x: px - wx * scale, y: py - wy * scale };
    });
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#0b0e14]">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[#1c222c] bg-[#0e1219] px-4">
        <button
          type="button"
          onClick={() => setActiveView("canvas")}
          title="Back to canvas"
          className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
        >
          <ChevronLeft size={15} />
          <span className="hidden sm:inline">Canvas</span>
        </button>

        <div className="h-5 w-px bg-[#232a36]" />

        <Workflow size={16} className="text-[#5eead4]" />
        <span className="text-sm font-medium text-[#e6eaf2]">Mind map</span>

        {roots.length > 0 ? (
          <label className="ml-2 flex items-center gap-1.5 text-xs text-[#6f7b8d]">
            <span className="hidden sm:inline">Jump to</span>
            <select
              value={
                roots.some((root) => root.id === storedRoot)
                  ? (storedRoot ?? "")
                  : ""
              }
              onChange={(event) => setMindmapRoot(event.target.value || null)}
              className="h-8 max-w-40 rounded-lg border border-[#232a36] bg-[#11151d] px-2 text-xs text-[#c3ccda] outline-none focus:border-[#5eead4]/40"
            >
              <option value="">All topics</option>
              {roots.map((root) => (
                <option key={root.id} value={root.id}>
                  {elementText(root.element) || "Untitled"}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={fit}
            title="Fit to view"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
          >
            <Maximize2 size={15} />
          </button>
          <div className="flex items-center rounded-lg border border-[#232a36] bg-[#11151d]">
            <button
              type="button"
              onClick={() => zoomBy(1 / 1.2)}
              title="Zoom out"
              className="flex h-8 w-8 items-center justify-center rounded-l-lg text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
            >
              <Minus size={14} />
            </button>
            <span className="min-w-12 border-x border-[#232a36] px-2 text-center text-xs tabular-nums text-[#c3ccda]">
              {Math.round(view.scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => zoomBy(1.2)}
              title="Zoom in"
              className="flex h-8 w-8 items-center justify-center rounded-r-lg text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      </header>

      <div className="flex h-9 shrink-0 items-center gap-0.5 overflow-hidden border-b border-[#1c222c] bg-[#0b0e14] px-4 text-xs">
        <span className="mr-1 hidden text-[10px] font-semibold uppercase tracking-[0.08em] text-[#4b5566] sm:inline">
          Path
        </span>
        <button
          type="button"
          onClick={() => setMindmapRoot(null)}
          title="Show all topics"
          className={[
            "shrink-0 rounded px-1.5 py-0.5 transition-colors",
            storedRoot
              ? "text-[#8b95a7] hover:bg-white/5 hover:text-[#e6eaf2]"
              : "text-[#5eead4]",
          ].join(" ")}
        >
          All topics
        </button>
        {focusChain.map((element) => (
          <span key={element.id} className="flex min-w-0 items-center gap-0.5">
            <ChevronRight size={12} className="shrink-0 text-[#3b4556]" />
            <button
              type="button"
              onClick={() => setMindmapRoot(element.id)}
              title={elementText(element) || "Untitled"}
              className="max-w-36 truncate rounded px-1.5 py-0.5 text-[#c3ccda] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
            >
              {elementText(element) || "Untitled"}
            </button>
          </span>
        ))}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <div className="hidden items-center rounded-lg border border-[#232a36] bg-[#11151d] p-0.5 sm:flex">
            {TOPIC_SHAPES.map((option) => {
              const Icon = option.icon;
              const active = topicShape === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  title={`New topics use ${option.label.toLowerCase()}`}
                  aria-label={`New ${option.label.toLowerCase()} topics`}
                  aria-pressed={active}
                  onClick={() => setTopicShape(option.id)}
                  className={[
                    "flex h-6 w-6 items-center justify-center rounded-md transition-colors",
                    active
                      ? "bg-[#5eead4]/15 text-[#5eead4]"
                      : "text-[#8b95a7] hover:bg-white/5 hover:text-[#e6eaf2]",
                  ].join(" ")}
                >
                  <Icon size={13} />
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => createTopic(null, topicShape)}
            title="Add a root topic in the selected shape"
            aria-label="Add root topic"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-[#232a36] bg-[#11151d] text-[#c3ccda] transition-colors hover:border-[#5eead4]/40 hover:text-[#e6eaf2]"
          >
            <Plus size={13} />
          </button>
          <div className="mx-0.5 h-4 w-px bg-[#232a36]" />
          <button
            type="button"
            onClick={toggleOutline}
            title={outlineOpen ? "Hide outline panel" : "Show outline panel"}
            aria-pressed={outlineOpen}
            className={[
              "flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[11px] transition-colors",
              outlineOpen
                ? "bg-[#5eead4]/15 text-[#5eead4]"
                : "text-[#9aa6b8] hover:bg-white/5 hover:text-[#e6eaf2]",
            ].join(" ")}
          >
            <ListTree size={13} />
            <span className="hidden sm:inline">Outline</span>
          </button>
        </div>
      </div>

      <div
        ref={containerRef}
        onMouseDown={(event) => {
          if (event.button !== 0 && event.button !== 1) return;
          const target = event.target as HTMLElement | null;
          if (target?.closest("[data-mindmap-card]")) return;

          if (event.button === 1 || spaceRef.current) {
            event.preventDefault();
            gestureRef.current = {
              kind: "pan",
              startX: event.clientX,
              startY: event.clientY,
              viewX: view.x,
              viewY: view.y,
            };
            setInteraction("pan");
            return;
          }

          event.preventDefault();
          const start = pointFromClient(event.clientX, event.clientY);
          if (!start) return;
          gestureRef.current = {
            kind: "marquee",
            start,
            startX: event.clientX,
            startY: event.clientY,
            additive: event.shiftKey,
            moved: false,
          };
          setInteraction("marquee");
        }}
        onMouseMove={(event) => {
          const gesture = gestureRef.current;
          if (!gesture) return;
          if (gesture.kind === "pan") {
            setView((current) => ({
              ...current,
              x: gesture.viewX + (event.clientX - gesture.startX),
              y: gesture.viewY + (event.clientY - gesture.startY),
            }));
            return;
          }

          const dx = event.clientX - gesture.startX;
          const dy = event.clientY - gesture.startY;
          if (!gesture.moved && Math.hypot(dx, dy) < 3) return;
          gesture.moved = true;
          const world = pointFromClient(event.clientX, event.clientY);
          if (world) setMarquee(normalizeRect(gesture.start, world));
        }}
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{
          cursor:
            interaction === "pan"
              ? "grabbing"
              : interaction === "marquee"
                ? "crosshair"
                : spaceDown
                  ? "grab"
                  : "default",
          backgroundImage:
            "radial-gradient(circle, rgba(148,163,184,0.16) 1px, transparent 1px)",
          backgroundSize: `${28 * view.scale}px ${28 * view.scale}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
      >
        {layout ? (
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
              transformOrigin: "0 0",
            }}
          >
            <svg
              width={layout.bounds.width}
              height={layout.bounds.height}
              style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}
              aria-hidden="true"
            >
              {layout.edges.map((edge) => {
                const from = cardMap.get(edge.from);
                const to = cardMap.get(edge.to);
                if (!from || !to) return null;
                const fx = from.x + from.width;
                const fy = from.y + from.height / 2;
                const tx = to.x;
                const ty = to.y + to.height / 2;
                const mid = (tx - fx) / 2;
                return (
                  <path
                    key={`${edge.from}-${edge.to}`}
                    d={`M ${fx} ${fy} C ${fx + mid} ${fy}, ${tx - mid} ${ty}, ${tx} ${ty}`}
                    fill="none"
                    stroke="#31405a"
                    strokeWidth={1.6}
                  />
                );
              })}
            </svg>
            {layout.cards.map((card) => (
              <MindmapCardNode
                key={card.id}
                card={card}
                topicShape={topicShape}
              />
            ))}
            {marquee ? (
              <div
                className="pointer-events-none border border-[#5eead4] bg-[#5eead4]/10"
                style={{
                  position: "absolute",
                  left: marquee.x,
                  top: marquee.y,
                  width: marquee.width,
                  height: marquee.height,
                }}
              />
            ) : null}
          </div>
        ) : (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="pointer-events-auto flex max-w-md flex-col items-center rounded-2xl border border-dashed border-[#2a3342] bg-[#0f131a]/90 px-8 py-12 text-center shadow-2xl">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5eead4]/10 text-[#5eead4]">
                <Crosshair size={22} />
              </div>
              <h2 className="text-base font-medium text-[#e6eaf2]">
                Grow a mind map
              </h2>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#8b95a7]">
                Start with a central topic, then add branches. Every topic is the
                same object you see on the canvas and in the outline.
              </p>
              <button
                type="button"
                onClick={() => createTopic(null, topicShape)}
                className="mt-5 flex h-9 items-center gap-2 rounded-lg bg-[#5eead4] px-4 text-sm font-semibold text-[#062420] transition-transform hover:-translate-y-0.5"
              >
                <Plus size={15} strokeWidth={2.4} />
                Add a root topic
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
