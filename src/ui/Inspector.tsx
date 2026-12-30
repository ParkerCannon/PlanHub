import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Copy,
  Frame as FrameIcon,
  Minus,
  Plus,
  Target,
  Trash2,
  Type,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { elementText, isCanvasVisible, isWhiteboardElement } from "@/core/doc";
import type { CanvasElement } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";
import { elementIcon, elementLabel } from "@/ui/elementMeta";
import type { ColorSwatch } from "@/core/palette";
import {
  SHAPE_COLORS,
  STICKY_COLORS,
  TEXT_COLORS,
  WHITEBOARD_COLORS,
} from "@/core/palette";
import { HIGHLIGHTER_WIDTHS, PEN_WIDTHS } from "@/whiteboard/strokes";

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="border-b border-[#1c222c] px-4 py-4">
      <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6f7b8d]">
        {title}
      </div>
      {children}
    </div>
  );
}

function Swatches({
  colors,
  activeFill,
  onPick,
}: {
  colors: ColorSwatch[];
  activeFill: string;
  onPick: (swatch: ColorSwatch) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((swatch) => {
        const active = swatch.fill.toLowerCase() === activeFill.toLowerCase();
        return (
          <button
            key={swatch.id}
            type="button"
            title={swatch.name}
            onClick={() => onPick(swatch)}
            className={[
              "h-7 w-7 rounded-full border transition-transform hover:scale-110",
              active
                ? "ring-2 ring-[#5eead4] ring-offset-2 ring-offset-[#11151d]"
                : "border-white/15",
            ].join(" ")}
            style={{ backgroundColor: swatch.fill }}
          />
        );
      })}
    </div>
  );
}

function FontSize({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-[#232a36] bg-[#0e1219]">
      <button
        type="button"
        onClick={() => onChange(Math.max(8, Math.round(value - 1)))}
        className="flex h-8 w-8 items-center justify-center rounded-l-lg text-[#9aa6b8] hover:bg-white/5 hover:text-[#e6eaf2]"
        title="Decrease font size"
      >
        <Minus size={14} />
      </button>
      <span className="min-w-10 text-center text-xs tabular-nums text-[#e6eaf2]">
        {Math.round(value)}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(96, Math.round(value + 1)))}
        className="flex h-8 w-8 items-center justify-center rounded-r-lg text-[#9aa6b8] hover:bg-white/5 hover:text-[#e6eaf2]"
        title="Increase font size"
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

function ActionRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-2 px-4 py-4">{children}</div>;
}

function ActionButton({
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
      onClick={onClick}
      className={[
        "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors",
        danger
          ? "border-[#3a1d26] text-[#fb7185] hover:border-[#fb7185]/40 hover:bg-[#fb7185]/10"
          : "border-[#232a36] text-[#c3ccda] hover:border-[#5eead4]/40 hover:bg-white/5 hover:text-[#e6eaf2]",
      ].join(" ")}
    >
      <Icon size={14} />
      {label}
    </button>
  );
}

function EdgeLabelInput({ id, value }: { id: string; value: string }) {
  const updateEdge = useEditorStore((state) => state.updateEdge);
  return (
    <input
      defaultValue={value}
      key={id}
      spellCheck={false}
      placeholder="Label…"
      onBlur={(event) => {
        if (event.target.value !== value) {
          updateEdge(id, { label: event.target.value });
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
      className="w-full rounded-lg border border-[#232a36] bg-[#0e1219] px-2.5 py-1.5 text-xs text-[#e6eaf2] outline-none placeholder:text-[#6f7b8d] focus:border-[#5eead4]/40"
    />
  );
}

function TagsEditor({ el }: { el: CanvasElement }) {
  const setTags = useEditorStore((state) => state.setTags);
  const [draft, setDraft] = useState("");
  const tags = el.tags ?? [];

  const add = () => {
    const parts = draft
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    if (!parts.length) return;
    setTags(el.id, [...tags, ...parts]);
    setDraft("");
  };

  return (
    <div className="space-y-2">
      {tags.length ? (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 rounded-full border border-[#2a3342] bg-[#11151d] py-0.5 pl-2 pr-1 text-[11px] text-[#c3ccda]"
            >
              {tag}
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => setTags(el.id, tags.filter((item) => item !== tag))}
                className="flex h-4 w-4 items-center justify-center rounded-full text-[#6f7b8d] hover:bg-white/10 hover:text-[#fb7185]"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <input
        value={draft}
        spellCheck={false}
        placeholder="Add tag…"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            add();
          } else if (
            event.key === "Backspace" &&
            draft === "" &&
            tags.length > 0
          ) {
            event.preventDefault();
            setTags(el.id, tags.slice(0, -1));
          }
        }}
        onBlur={() => {
          if (draft.trim()) add();
        }}
        className="w-full rounded-lg border border-[#232a36] bg-[#0e1219] px-2.5 py-1.5 text-xs text-[#e6eaf2] outline-none placeholder:text-[#6f7b8d] focus:border-[#5eead4]/40"
      />
    </div>
  );
}

function NotesEditor({ el }: { el: CanvasElement }) {
  const setNoteDraft = useEditorStore((state) => state.setNoteDraft);
  const setNote = useEditorStore((state) => state.setNote);
  const setTextDraft = useEditorStore((state) => state.setTextDraft);
  const beginGesture = useEditorStore((state) => state.beginGesture);
  const endGesture = useEditorStore((state) => state.endGesture);
  const isSticky = el.type === "sticky";
  const value = isSticky ? el.text || el.note || "" : (el.note ?? "");
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [el.id, value]);

  return (
    <textarea
      value={draft}
      spellCheck={false}
      placeholder={
        isSticky ? "Write the sticky note text…" : "Context, links, next steps…"
      }
      onFocus={() => beginGesture()}
      onChange={(event) => {
        const next = event.target.value;
        setDraft(next);
        if (isSticky) setTextDraft(el.id, next);
        else setNoteDraft(el.id, next);
      }}
      onBlur={(event) => {
        if (!isSticky) setNote(el.id, event.target.value);
        endGesture();
      }}
      className="h-24 w-full resize-y rounded-lg border border-[#232a36] bg-[#0e1219] px-2.5 py-2 text-xs leading-relaxed text-[#e6eaf2] outline-none placeholder:text-[#6f7b8d] focus:border-[#5eead4]/40"
    />
  );
}

function TopicTextEditor({ el }: { el: CanvasElement }) {
  const commitElementText = useEditorStore((state) => state.commitElementText);
  const value = elementText(el);
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [el.id, value]);

  const commit = () => {
    const next = draft.trim();
    if (next !== value) commitElementText(el.id, next);
  };

  return (
    <input
      value={draft}
      spellCheck={false}
      placeholder="Topic text…"
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
        if (event.key === "Escape") {
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
      className="w-full rounded-lg border border-[#232a36] bg-[#0e1219] px-2.5 py-1.5 text-xs text-[#e6eaf2] outline-none placeholder:text-[#6f7b8d] focus:border-[#5eead4]/40"
    />
  );
}

function StructureSection({ el }: { el: CanvasElement }) {
  const doc = useEditorStore((state) => state.doc);
  const setHierarchy = useEditorStore((state) => state.setHierarchy);
  const removeHierarchy = useEditorStore((state) => state.removeHierarchy);
  const promoteElement = useEditorStore((state) => state.promoteElement);
  const demoteElement = useEditorStore((state) => state.demoteElement);
  const createTopic = useEditorStore((state) => state.createTopic);

  if (!doc || el.type === "frame") return null;

  const hierarchy = el.hierarchy;
  if (!hierarchy) {
    return (
      <Section title="Structure">
        <button
          type="button"
          onClick={() => setHierarchy(el.id, null)}
          className="flex h-8 w-full items-center justify-center gap-2 rounded-lg border border-[#232a36] text-xs text-[#c3ccda] transition-colors hover:border-[#5eead4]/40 hover:bg-white/5 hover:text-[#e6eaf2]"
        >
          Add to outline
        </button>
        <p className="mt-2 text-[11px] leading-relaxed text-[#6f7b8d]">
          Canvas-only elements stay out of the outline and mind map until you
          add them.
        </p>
      </Section>
    );
  }

  const parent = hierarchy.parentId ? doc.elements[hierarchy.parentId] : null;
  return (
    <Section title="Structure">
      <div className="rounded-lg border border-[#232a36] bg-[#0e1219] px-2.5 py-2">
        <div className="text-[10px] uppercase tracking-[0.08em] text-[#6f7b8d]">
          In outline
        </div>
        <div className="mt-0.5 truncate text-xs text-[#e6eaf2]">
          {parent ? `Under “${elementText(parent)}”` : "Root topic"}
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => promoteElement(el.id)}
          className="h-8 rounded-lg border border-[#232a36] text-xs text-[#c3ccda] transition-colors hover:border-[#5eead4]/40 hover:bg-white/5 hover:text-[#e6eaf2]"
        >
          Promote
        </button>
        <button
          type="button"
          onClick={() => demoteElement(el.id)}
          className="h-8 rounded-lg border border-[#232a36] text-xs text-[#c3ccda] transition-colors hover:border-[#5eead4]/40 hover:bg-white/5 hover:text-[#e6eaf2]"
        >
          Demote
        </button>
        <button
          type="button"
          onClick={() => createTopic(el.id)}
          className="h-8 rounded-lg border border-[#232a36] text-xs text-[#c3ccda] transition-colors hover:border-[#5eead4]/40 hover:bg-white/5 hover:text-[#e6eaf2]"
        >
          Add child
        </button>
        <button
          type="button"
          onClick={() => removeHierarchy(el.id)}
          className="h-8 rounded-lg border border-[#3a1d26] text-xs text-[#fb7185] transition-colors hover:border-[#fb7185]/40 hover:bg-[#fb7185]/10"
        >
          Remove
        </button>
      </div>
    </Section>
  );
}

function EmptyState() {
  const doc = useEditorStore((state) => state.doc);
  const activeView = useEditorStore(
    (state) => state.doc?.preferences.activeView ?? "canvas",
  );
  const isWhiteboard = activeView === "whiteboard";
  const elements = doc ? Object.values(doc.elements) : [];
  const primaryCount = isWhiteboard
    ? elements.filter(isWhiteboardElement).length
    : elements.filter(isCanvasVisible).length;
  const edgeCount = doc ? Object.keys(doc.edges).length : 0;
  const shortcuts = isWhiteboard
    ? [
        ["Pen", "P"],
        ["Highlighter", "M"],
        ["Eraser", "E"],
        ["Select", "V"],
        ["Pan", "H / Space"],
        ["Whiteboard", "4"],
        ["Canvas", "1"],
        ["Mind map", "3"],
        ["Undo", "Ctrl+Z"],
      ]
    : [
        ["Quick capture", "N"],
        ["Canvas view", "1"],
        ["Outline panel", "2"],
        ["Mind map", "3"],
        ["Whiteboard", "4"],
        ["Frame", "F"],
        ["Sticky note", "S"],
        ["Text", "T"],
        ["Connector", "C"],
        ["Pan", "Space"],
        ["Frame selection", "Ctrl+G"],
        ["Group", "Ctrl+Shift+G"],
        ["Duplicate", "Ctrl+D"],
        ["Undo", "Ctrl+Z"],
      ];
  return (
    <div className="flex h-full flex-col">
      <Section title="Board">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#232a36] bg-[#0e1219] px-3 py-3">
            <div className="text-lg font-semibold tabular-nums text-[#e6eaf2]">
              {primaryCount}
            </div>
            <div className="text-[11px] text-[#6f7b8d]">
              {isWhiteboard ? "Marks" : "Elements"}
            </div>
          </div>
          <div className="rounded-xl border border-[#232a36] bg-[#0e1219] px-3 py-3">
            <div className="text-lg font-semibold tabular-nums text-[#e6eaf2]">
              {isWhiteboard ? "∞" : edgeCount}
            </div>
            <div className="text-[11px] text-[#6f7b8d]">
              {isWhiteboard ? "Drawing board" : "Connectors"}
            </div>
          </div>
        </div>
      </Section>
      <Section title={isWhiteboard ? "Whiteboard" : "Select something"}>
        <p className="text-xs leading-relaxed text-[#8b95a7]">
          {isWhiteboard
            ? "Drag to draw with Pen or Highlighter. Use Select (V) to move marks, Eraser (E) to remove whole strokes, wheel to pan, and Ctrl+wheel to zoom."
            : "Click an element to edit its color, text and size. Drag on empty canvas to select several at once."}
        </p>
      </Section>
      <Section title="Shortcuts">
        <ul className="space-y-1.5 text-[11px] text-[#8b95a7]">
          {shortcuts.map(([label, key]) => (
            <li key={label} className="flex items-center justify-between gap-3">
              <span>{label}</span>
              <kbd className="rounded border border-[#232a36] bg-[#0e1219] px-1.5 py-0.5 font-mono text-[10px] text-[#c3ccda]">
                {key}
              </kbd>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export function Inspector() {
  const doc = useEditorStore((state) => state.doc);
  const activeView = useEditorStore(
    (state) => state.doc?.preferences.activeView ?? "canvas",
  );
  const selectedElements = useEditorStore((state) => state.selectedElements);
  const selectedEdges = useEditorStore((state) => state.selectedEdges);
  const patchElements = useEditorStore((state) => state.patchElements);
  const updateEdge = useEditorStore((state) => state.updateEdge);
  const duplicateSelection = useEditorStore((state) => state.duplicateSelection);
  const deleteSelection = useEditorStore((state) => state.deleteSelection);
  const bringToFront = useEditorStore((state) => state.bringSelectionToFront);
  const sendToBack = useEditorStore((state) => state.sendSelectionToBack);
  const setMindmapRoot = useEditorStore((state) => state.setMindmapRoot);
  const createFrameFromSelection = useEditorStore(
    (state) => state.createFrameFromSelection,
  );

  if (!doc) return null;

  const isMindmap = activeView === "mindmap";
  const isWhiteboard = activeView === "whiteboard";

  const elements = selectedElements
    .map((id) => doc.elements[id])
    .filter(
      (el): el is CanvasElement =>
        el !== undefined && (!isWhiteboard || isWhiteboardElement(el)),
    );
  const single = elements.length === 1 ? elements[0] : null;
  const edge =
    !isWhiteboard && elements.length === 0 && selectedEdges.length === 1
      ? doc.edges[selectedEdges[0]]
      : undefined;

  if (elements.length === 0 && !edge) {
    return (
      <aside className="hidden w-[288px] shrink-0 overflow-y-auto border-l border-[#1c222c] bg-[#0f131a] lg:block">
        <EmptyState />
      </aside>
    );
  }

  const patch = (values: Record<string, unknown>) => {
    if (single) patchElements({ [single.id]: values });
  };

  const HeaderIcon = single ? elementIcon(single) : Type;
  const headerLabel = edge
    ? "Connector"
    : single
      ? elementLabel(single)
      : `${elements.length} items selected`;

  if (isWhiteboard) {
    const stroke = single?.type === "stroke" ? single : null;
    const widths =
      stroke?.variant === "highlighter" ? HIGHLIGHTER_WIDTHS : PEN_WIDTHS;
    return (
      <aside className="hidden w-[288px] shrink-0 overflow-y-auto border-l border-[#1c222c] bg-[#0f131a] lg:block">
        <div className="flex items-center gap-2 border-b border-[#1c222c] px-4 py-3.5">
          <HeaderIcon size={16} className="text-[#5eead4]" />
          <span className="text-sm font-medium text-[#e6eaf2]">
            {headerLabel}
          </span>
        </div>
        {stroke ? (
          <>
            <Section title="Ink color">
              <Swatches
                colors={WHITEBOARD_COLORS}
                activeFill={stroke.color}
                onPick={(swatch) => patch({ color: swatch.fill })}
              />
            </Section>
            <Section title="Thickness">
              <div className="flex gap-2">
                {widths.map((width) => (
                  <button
                    key={width}
                    type="button"
                    onClick={() => patch({ strokeWidth: width })}
                    className={[
                      "flex h-8 flex-1 items-center justify-center rounded-lg border text-xs tabular-nums transition-colors",
                      stroke.strokeWidth === width
                        ? "border-[#5eead4]/40 bg-[#5eead4]/10 text-[#5eead4]"
                        : "border-[#232a36] text-[#c3ccda] hover:bg-white/5",
                    ].join(" ")}
                  >
                    {width}
                  </button>
                ))}
              </div>
            </Section>
            <Section title="Opacity">
              <div className="flex gap-2">
                {[0.25, 0.5, 0.75, 1].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => patch({ opacity: value })}
                    className={[
                      "flex h-8 flex-1 items-center justify-center rounded-lg border text-xs tabular-nums transition-colors",
                      Math.abs(stroke.opacity - value) < 0.01
                        ? "border-[#5eead4]/40 bg-[#5eead4]/10 text-[#5eead4]"
                        : "border-[#232a36] text-[#c3ccda] hover:bg-white/5",
                    ].join(" ")}
                  >
                    {Math.round(value * 100)}%
                  </button>
                ))}
              </div>
            </Section>
          </>
        ) : null}
        <ActionRow>
          <ActionButton
            label="Bring front"
            icon={ArrowUpToLine}
            onClick={bringToFront}
          />
          <ActionButton
            label="Send back"
            icon={ArrowDownToLine}
            onClick={sendToBack}
          />
          <ActionButton
            label="Duplicate"
            icon={Copy}
            onClick={duplicateSelection}
          />
          <ActionButton
            label="Delete"
            icon={Trash2}
            onClick={deleteSelection}
            danger
          />
        </ActionRow>
      </aside>
    );
  }

  return (
    <aside className="hidden w-[288px] shrink-0 overflow-y-auto border-l border-[#1c222c] bg-[#0f131a] lg:block">
      <div className="flex items-center gap-2 border-b border-[#1c222c] px-4 py-3.5">
        <HeaderIcon size={16} className="text-[#5eead4]" />
        <span className="text-sm font-medium text-[#e6eaf2]">{headerLabel}</span>
      </div>

      {single ? (
        <>
          {!isMindmap && single.type === "shape" ? (
            <Section title="Color">
              <Swatches
                colors={SHAPE_COLORS}
                activeFill={single.fill}
                onPick={(swatch) =>
                  patch({
                    fill: swatch.fill,
                    stroke: swatch.stroke,
                    textColor: swatch.text,
                  })
                }
              />
            </Section>
          ) : null}

          {!isMindmap && single.type === "sticky" ? (
            <Section title="Note color">
              <Swatches
                colors={STICKY_COLORS}
                activeFill={single.fill}
                onPick={(swatch) =>
                  patch({ fill: swatch.fill, textColor: swatch.text })
                }
              />
            </Section>
          ) : null}

          {!isMindmap && single.type === "text" ? (
            <Section title="Text color">
              <Swatches
                colors={TEXT_COLORS}
                activeFill={single.color}
                onPick={(swatch) => patch({ color: swatch.fill })}
              />
            </Section>
          ) : null}

          {isMindmap ? (
            single.type !== "sticky" &&
            single.type !== "frame" &&
            single.type !== "stroke" ? (
              <Section title="Topic">
                <TopicTextEditor key={single.id} el={single} />
              </Section>
            ) : null
          ) : single.type !== "frame" && single.type !== "stroke" ? (
            <Section title="Typography">
              <div className="space-y-2">
                <FontSize
                  value={single.fontSize}
                  onChange={(fontSize) => patch({ fontSize })}
                />
                {single.type === "text" ? (
                  <button
                    type="button"
                    onClick={() => patch({ bold: !single.bold })}
                    className={[
                      "flex h-8 w-full items-center gap-2 rounded-lg border px-2.5 text-xs transition-colors",
                      single.bold
                        ? "border-[#5eead4]/40 bg-[#5eead4]/10 text-[#5eead4]"
                        : "border-[#232a36] text-[#c3ccda] hover:bg-white/5",
                    ].join(" ")}
                  >
                    <Bold size={14} />
                    Bold
                  </button>
                ) : null}
              </div>
            </Section>
          ) : single.type === "frame" ? (
            <Section title="Frame title">
              <input
                key={single.id}
                defaultValue={single.title}
                spellCheck={false}
                placeholder="Frame"
                onBlur={(event) =>
                  patch({ title: event.target.value.trim() || "Frame" })
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                className="w-full rounded-lg border border-[#232a36] bg-[#0e1219] px-2.5 py-1.5 text-xs text-[#e6eaf2] outline-none placeholder:text-[#6f7b8d] focus:border-[#5eead4]/40"
              />
            </Section>
          ) : null}

          {!isMindmap ? (
            <Section title="Position & size">
              <div className="grid grid-cols-2 gap-2 text-xs">
                {(
                  [
                    ["X", "x"],
                    ["Y", "y"],
                    ["W", "width"],
                    ["H", "height"],
                  ] as const
                ).map(([label, key]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 rounded-lg border border-[#232a36] bg-[#0e1219] px-2.5 py-1.5"
                  >
                    <span className="text-[10px] text-[#6f7b8d]">{label}</span>
                    <input
                      type="number"
                      value={Math.round(single[key])}
                      onChange={(event) => {
                        const parsed = Number(event.target.value);
                        if (Number.isFinite(parsed)) {
                          patch({ [key]: key === "width" || key === "height" ? Math.max(24, parsed) : parsed });
                        }
                      }}
                      className="w-full bg-transparent text-right text-xs tabular-nums text-[#e6eaf2] outline-none"
                    />
                  </label>
                ))}
              </div>
            </Section>
          ) : null}

          <StructureSection el={single} />

          <Section title="Tags">
            <TagsEditor el={single} />
          </Section>

          <Section title="Notes">
            <NotesEditor key={single.id} el={single} />
            {single.type === "sticky" ? (
              <p className="mt-2 text-[11px] leading-relaxed text-[#6f7b8d]">
                This text appears directly on the sticky note.
              </p>
            ) : null}
          </Section>
        </>
      ) : null}

      {edge ? (
        <>
          <Section title="Line color">
            <Swatches
              colors={TEXT_COLORS}
              activeFill={edge.color}
              onPick={(swatch) => updateEdge(edge.id, { color: swatch.fill })}
            />
          </Section>
          <Section title="Thickness">
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((width) => (
                <button
                  key={width}
                  type="button"
                  onClick={() => updateEdge(edge.id, { width })}
                  className={[
                    "flex h-8 flex-1 items-center justify-center rounded-lg border text-xs tabular-nums transition-colors",
                    edge.width === width
                      ? "border-[#5eead4]/40 bg-[#5eead4]/10 text-[#5eead4]"
                      : "border-[#232a36] text-[#c3ccda] hover:bg-white/5",
                  ].join(" ")}
                >
                  {width}
                </button>
              ))}
            </div>
          </Section>
          <Section title="Label">
            <EdgeLabelInput id={edge.id} value={edge.label} />
          </Section>
        </>
      ) : null}

      <ActionRow>
        {isMindmap ? (
          <>
            {single ? (
              <ActionButton
                label="Focus branch"
                icon={Target}
                onClick={() => setMindmapRoot(single.id)}
              />
            ) : null}
            <ActionButton
              label="Duplicate"
              icon={Copy}
              onClick={duplicateSelection}
            />
            <ActionButton
              label="Delete"
              icon={Trash2}
              onClick={deleteSelection}
              danger
            />
          </>
        ) : (
          <>
            <ActionButton
              label="Bring front"
              icon={ArrowUpToLine}
              onClick={bringToFront}
            />
            <ActionButton
              label="Send back"
              icon={ArrowDownToLine}
              onClick={sendToBack}
            />
            <ActionButton
              label="Duplicate"
              icon={Copy}
              onClick={duplicateSelection}
            />
            <ActionButton
              label="Frame"
              icon={FrameIcon}
              onClick={createFrameFromSelection}
            />
            <ActionButton
              label="Delete"
              icon={Trash2}
              onClick={deleteSelection}
              danger
            />
          </>
        )}
      </ActionRow>
    </aside>
  );
}
