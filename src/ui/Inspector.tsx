import type { ReactNode } from "react";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Circle,
  Copy,
  Diamond,
  Minus,
  Plus,
  Square,
  StickyNote,
  Trash2,
  Type,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ColorSwatch } from "@/core/palette";
import {
  SHAPE_COLORS,
  STICKY_COLORS,
  TEXT_COLORS,
} from "@/core/palette";
import type { CanvasElement } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";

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

function elementIcon(el: CanvasElement): LucideIcon {
  if (el.type === "sticky") return StickyNote;
  if (el.type === "text") return Type;
  if (el.shape === "ellipse") return Circle;
  if (el.shape === "diamond") return Diamond;
  return Square;
}

function elementLabel(el: CanvasElement): string {
  if (el.type === "sticky") return "Sticky note";
  if (el.type === "text") return "Text";
  return el.shape === "rect"
    ? "Rectangle"
    : el.shape === "ellipse"
      ? "Ellipse"
      : "Diamond";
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

function EmptyState() {
  const doc = useEditorStore((state) => state.doc);
  const elementCount = doc ? Object.keys(doc.elements).length : 0;
  const edgeCount = doc ? Object.keys(doc.edges).length : 0;
  return (
    <div className="flex h-full flex-col">
      <Section title="Board">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-[#232a36] bg-[#0e1219] px-3 py-3">
            <div className="text-lg font-semibold tabular-nums text-[#e6eaf2]">
              {elementCount}
            </div>
            <div className="text-[11px] text-[#6f7b8d]">Elements</div>
          </div>
          <div className="rounded-xl border border-[#232a36] bg-[#0e1219] px-3 py-3">
            <div className="text-lg font-semibold tabular-nums text-[#e6eaf2]">
              {edgeCount}
            </div>
            <div className="text-[11px] text-[#6f7b8d]">Connectors</div>
          </div>
        </div>
      </Section>
      <Section title="Select something">
        <p className="text-xs leading-relaxed text-[#8b95a7]">
          Click an element to edit its color, text and size. Drag on empty
          canvas to select several at once.
        </p>
      </Section>
      <Section title="Shortcuts">
        <ul className="space-y-1.5 text-[11px] text-[#8b95a7]">
          {[
            ["Sticky note", "S"],
            ["Text", "T"],
            ["Rectangle", "R"],
            ["Ellipse", "O"],
            ["Diamond", "D"],
            ["Connector", "C"],
            ["Pan", "Space"],
            ["Duplicate", "Ctrl+D"],
            ["Delete", "Del"],
            ["Undo", "Ctrl+Z"],
          ].map(([label, key]) => (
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
  const selectedElements = useEditorStore((state) => state.selectedElements);
  const selectedEdges = useEditorStore((state) => state.selectedEdges);
  const patchElements = useEditorStore((state) => state.patchElements);
  const updateEdge = useEditorStore((state) => state.updateEdge);
  const duplicateSelection = useEditorStore((state) => state.duplicateSelection);
  const deleteSelection = useEditorStore((state) => state.deleteSelection);
  const bringToFront = useEditorStore((state) => state.bringSelectionToFront);
  const sendToBack = useEditorStore((state) => state.sendSelectionToBack);

  if (!doc) return null;

  const elements = selectedElements
    .map((id) => doc.elements[id])
    .filter((el) => el !== undefined);
  const single = elements.length === 1 ? elements[0] : null;
  const edge =
    elements.length === 0 && selectedEdges.length === 1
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

  return (
    <aside className="hidden w-[288px] shrink-0 overflow-y-auto border-l border-[#1c222c] bg-[#0f131a] lg:block">
      <div className="flex items-center gap-2 border-b border-[#1c222c] px-4 py-3.5">
        <HeaderIcon size={16} className="text-[#5eead4]" />
        <span className="text-sm font-medium text-[#e6eaf2]">{headerLabel}</span>
      </div>

      {single ? (
        <>
          {single.type === "shape" ? (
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

          {single.type === "sticky" ? (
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

          {single.type === "text" ? (
            <Section title="Text color">
              <Swatches
                colors={TEXT_COLORS}
                activeFill={single.color}
                onPick={(swatch) => patch({ color: swatch.fill })}
              />
            </Section>
          ) : null}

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
        <ActionButton label="Duplicate" icon={Copy} onClick={duplicateSelection} />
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
