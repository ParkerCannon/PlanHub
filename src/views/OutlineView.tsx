import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  CornerUpLeft,
  CornerUpRight,
  ListPlus,
  ListTree,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { elementText, isCanvasVisible } from "@/core/doc";
import {
  buildForest,
  flattenForest,
  type ForestNode,
} from "@/core/hierarchy";
import type { CanvasElement } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";
import { elementIcon } from "@/ui/elementMeta";

function IconButton({
  label,
  icon: Icon,
  onClick,
  danger,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={[
        "flex h-6 w-6 items-center justify-center rounded-md transition-colors",
        danger
          ? "text-[#6f7b8d] hover:bg-[#fb7185]/10 hover:text-[#fb7185]"
          : "text-[#6f7b8d] hover:bg-white/5 hover:text-[#e6eaf2]",
      ].join(" ")}
    >
      <Icon size={13} />
    </button>
  );
}

function OutlineRow({ node }: { node: ForestNode<CanvasElement> }) {
  const selected = useEditorStore((state) =>
    state.selectedElements.includes(node.id),
  );
  const setSelection = useEditorStore((state) => state.setSelection);
  const toggleCollapsed = useEditorStore((state) => state.toggleCollapsed);
  const commitElementText = useEditorStore((state) => state.commitElementText);
  const createTopic = useEditorStore((state) => state.createTopic);
  const promoteElement = useEditorStore((state) => state.promoteElement);
  const demoteElement = useEditorStore((state) => state.demoteElement);
  const reorderElement = useEditorStore((state) => state.reorderElement);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(elementText(node.element));

  const Icon = elementIcon(node.element);
  const text = elementText(node.element);
  const collapsed = node.element.hierarchy?.collapsed ?? false;
  const hasChildren = node.children.length > 0;

  const startEditing = () => {
    setDraft(elementText(node.element));
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    const next = draft.trim();
    if (next !== elementText(node.element)) {
      commitElementText(node.id, next);
    }
  };

  const cancel = () => {
    setDraft(elementText(node.element));
    setEditing(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (editing) return;
    const state = useEditorStore.getState();
    const parentId = node.element.hierarchy?.parentId ?? null;

    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      state.createTopic(parentId);
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      event.stopPropagation();
      if (event.shiftKey) state.promoteElement(node.id);
      else state.demoteElement(node.id);
      return;
    }
    if (event.altKey && event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      state.reorderElement(node.id, "up");
      return;
    }
    if (event.altKey && event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      state.reorderElement(node.id, "down");
      return;
    }
    if (event.key === "F2") {
      event.preventDefault();
      event.stopPropagation();
      startEditing();
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      event.stopPropagation();
      state.setSelection([node.id]);
      state.deleteSelection();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      state.clearSelection();
    }
  };

  return (
    <div>
      <div
        role="treeitem"
        aria-expanded={hasChildren ? !collapsed : undefined}
        aria-selected={selected}
        tabIndex={0}
        onClick={() => setSelection([node.id])}
        onDoubleClick={(event) => {
          event.stopPropagation();
          startEditing();
        }}
        onKeyDown={handleKeyDown}
        className={[
          "group flex h-9 cursor-default items-center gap-1.5 rounded-lg pr-1.5 text-sm outline-none transition-colors focus:ring-1 focus:ring-inset focus:ring-[#5eead4]/40",
          selected
            ? "bg-[#5eead4]/10 text-[#e6eaf2]"
            : "text-[#c3ccda] hover:bg-white/[0.04]",
        ].join(" ")}
        style={{ paddingLeft: 6 + node.depth * 22 }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={collapsed ? "Expand" : "Collapse"}
            onClick={(event) => {
              event.stopPropagation();
              toggleCollapsed(node.id);
            }}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#6f7b8d] hover:bg-white/5 hover:text-[#e6eaf2]"
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
          </button>
        ) : (
          <span className="h-6 w-6 shrink-0" />
        )}

        <Icon
          size={14}
          className={selected ? "shrink-0 text-[#5eead4]" : "shrink-0 text-[#6f7b8d]"}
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
            className="min-w-0 flex-1 rounded-md border border-[#5eead4]/40 bg-[#0e1219] px-2 py-1 text-sm text-[#e6eaf2] outline-none"
          />
        ) : (
          <span className="min-w-0 flex-1 truncate py-1">
            {text || <span className="text-[#6f7b8d]">Untitled</span>}
          </span>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
          <IconButton
            label="Add child"
            icon={Plus}
            onClick={() => createTopic(node.id)}
          />
          <IconButton
            label="Move up (Alt+↑)"
            icon={ArrowUp}
            onClick={() => reorderElement(node.id, "up")}
          />
          <IconButton
            label="Move down (Alt+↓)"
            icon={ArrowDown}
            onClick={() => reorderElement(node.id, "down")}
          />
          <IconButton
            label="Promote (Shift+Tab)"
            icon={CornerUpLeft}
            onClick={() => promoteElement(node.id)}
          />
          <IconButton
            label="Demote (Tab)"
            icon={CornerUpRight}
            onClick={() => demoteElement(node.id)}
          />
          <IconButton
            label="Delete"
            icon={Trash2}
            danger
            onClick={() => {
              useEditorStore.getState().setSelection([node.id]);
              useEditorStore.getState().deleteSelection();
            }}
          />
        </div>
      </div>

      {!collapsed
        ? node.children.map((child) => (
            <OutlineRow key={child.id} node={child} />
          ))
        : null}
    </div>
  );
}

function CanvasItems({ compact = false }: { compact?: boolean }) {
  const doc = useEditorStore((state) => state.doc);
  const setSelection = useEditorStore((state) => state.setSelection);
  const setHierarchy = useEditorStore((state) => state.setHierarchy);

  const items = useMemo(() => {
    if (!doc) return [];
    return Object.values(doc.elements)
      .filter(
        (element) =>
          isCanvasVisible(element) &&
          !element.hierarchy &&
          element.type !== "frame",
      )
      .sort((a, b) => a.y - b.y || a.x - b.x);
  }, [doc]);

  if (!items.length) return null;

  return (
    <section className={compact ? "mt-6" : "mt-10"}>
      <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6f7b8d]">
        <ListPlus size={13} />
        Canvas items
        {!compact ? (
          <span className="font-normal normal-case tracking-normal text-[#4b5566]">
            · not in the outline yet
          </span>
        ) : null}
      </div>
      <div className="rounded-xl border border-[#1c222c] bg-[#0f131a] p-2">
        {items.map((element) => {
          const Icon = elementIcon(element);
          const text = elementText(element);
          return (
            <div
              key={element.id}
              className="group flex h-9 items-center gap-2 rounded-lg px-2 text-sm text-[#9aa6b8] transition-colors hover:bg-white/[0.04]"
            >
              <button
                type="button"
                onClick={() => setSelection([element.id])}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <Icon size={14} className="shrink-0 text-[#6f7b8d]" />
                <span className="truncate">
                  {text || <span className="text-[#6f7b8d]">Untitled</span>}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setHierarchy(element.id, null)}
                className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-[#232a36] px-2 text-[11px] text-[#9aa6b8] opacity-0 transition-all hover:border-[#5eead4]/40 hover:text-[#e6eaf2] group-hover:opacity-100"
              >
                <Plus size={12} />
                Add
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface OutlineViewProps {
  asPanel?: boolean;
  onClose?: () => void;
}

export function OutlineView({ asPanel = false, onClose }: OutlineViewProps = {}) {
  const doc = useEditorStore((state) => state.doc);
  const createTopic = useEditorStore((state) => state.createTopic);

  const roots = useMemo(() => (doc ? buildForest(doc) : []), [doc]);
  const topicCount = useMemo(() => flattenForest(roots).length, [roots]);

  if (!doc) return null;

  return (
    <div
      className={[
        "flex h-full flex-col overflow-hidden bg-[#0b0e14]",
        asPanel ? "w-[320px] shrink-0 border-r border-[#1c222c]" : "w-full",
      ].join(" ")}
    >
      <header
        className={[
          "flex shrink-0 items-center gap-2 border-b border-[#1c222c] bg-[#0e1219]",
          asPanel ? "h-11 px-3" : "h-12 px-4",
        ].join(" ")}
      >
        <ListTree size={16} className="shrink-0 text-[#5eead4]" />
        <span className="text-sm font-medium text-[#e6eaf2]">Outline</span>
        <span className="text-xs tabular-nums text-[#6f7b8d]">
          {topicCount}
        </span>
        {asPanel ? (
          <>
            <button
              type="button"
              onClick={() => createTopic(null)}
              aria-label="Add root topic"
              title="Add root topic"
              className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg border border-[#232a36] bg-[#11151d] text-[#c3ccda] transition-colors hover:border-[#5eead4]/40 hover:text-[#e6eaf2]"
            >
              <Plus size={14} />
            </button>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close outline panel"
                title="Close outline panel"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
              >
                <X size={15} />
              </button>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            onClick={() => createTopic(null)}
            className="ml-auto flex h-8 items-center gap-1.5 rounded-lg border border-[#232a36] bg-[#11151d] px-3 text-xs text-[#c3ccda] transition-colors hover:border-[#5eead4]/40 hover:text-[#e6eaf2]"
          >
            <Plus size={14} />
            Add root topic
          </button>
        )}
      </header>

      <div
        className={[
          "min-h-0 flex-1 overflow-y-auto",
          asPanel ? "px-2.5 py-3" : "px-6 py-6",
        ].join(" ")}
      >
        <div className={asPanel ? "" : "mx-auto max-w-3xl"}>
          {roots.length ? (
            <div role="tree" aria-label="Outline" className="space-y-0.5">
              {roots.map((root) => (
                <OutlineRow key={root.id} node={root} />
              ))}
            </div>
          ) : (
            <div
              className={[
                "flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a3342] bg-[#0f131a]/60 text-center",
                asPanel ? "px-4 py-8" : "px-6 py-14",
              ].join(" ")}
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5eead4]/10 text-[#5eead4]">
                <ListTree size={22} />
              </div>
              <h2 className="text-base font-medium text-[#e6eaf2]">
                Turn thoughts into an outline
              </h2>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#8b95a7]">
                Add a root topic, then use{" "}
                <kbd className="rounded border border-[#232a36] bg-[#0e1219] px-1 py-0.5 text-[10px]">
                  Enter
                </kbd>{" "}
                for siblings and{" "}
                <kbd className="rounded border border-[#232a36] bg-[#0e1219] px-1 py-0.5 text-[10px]">
                  Tab
                </kbd>{" "}
                to nest. Canvas items below can join the tree at any time.
              </p>
              <button
                type="button"
                onClick={() => createTopic(null)}
                className="mt-5 flex h-9 items-center gap-2 rounded-lg bg-[#5eead4] px-4 text-sm font-semibold text-[#062420] transition-transform hover:-translate-y-0.5"
              >
                <Plus size={15} strokeWidth={2.4} />
                Add your first topic
              </button>
            </div>
          )}

          <CanvasItems compact={asPanel} />
        </div>
      </div>
    </div>
  );
}
