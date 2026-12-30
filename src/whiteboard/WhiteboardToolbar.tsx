import {
  Eraser,
  Hand,
  Highlighter,
  Maximize2,
  MousePointer2,
  PenTool,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Tool } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";
import {
  HIGHLIGHTER_WIDTHS,
  PEN_WIDTHS,
  WHITEBOARD_COLORS,
} from "@/whiteboard/strokes";

const TOOLS: Array<{
  id: Tool;
  label: string;
  shortcut: string;
  icon: LucideIcon;
}> = [
  { id: "select", label: "Select", shortcut: "V", icon: MousePointer2 },
  { id: "hand", label: "Pan", shortcut: "H", icon: Hand },
  { id: "pen", label: "Pen", shortcut: "P", icon: PenTool },
  { id: "highlighter", label: "Highlighter", shortcut: "M", icon: Highlighter },
  { id: "eraser", label: "Eraser", shortcut: "E", icon: Eraser },
];

export function WhiteboardToolbar({ onFit }: { onFit: () => void }) {
  const tool = useEditorStore((state) => state.tool);
  const setTool = useEditorStore((state) => state.setTool);
  const whiteboardStyle = useEditorStore((state) => state.whiteboardStyle);
  const setWhiteboardStyle = useEditorStore((state) => state.setWhiteboardStyle);

  const variant = tool === "highlighter" ? "highlighter" : "pen";
  const style = whiteboardStyle[variant];
  const widths = variant === "highlighter" ? HIGHLIGHTER_WIDTHS : PEN_WIDTHS;

  const toolName = variant === "highlighter" ? "Highlighter" : "Pen";

  return (
    <div
      data-whiteboard-toolbar="true"
      onPointerDown={(event) => event.stopPropagation()}
      className="pointer-events-auto absolute left-4 top-4 z-20 flex w-[76px] flex-col gap-1 rounded-2xl border border-[#232a36] bg-[#11151d]/95 p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur"
    >
      <div className="flex flex-col items-center gap-1">
        {TOOLS.map((item) => {
          const Icon = item.icon;
          const active = tool === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id)}
              title={`${item.label} (${item.shortcut})`}
              aria-label={item.label}
              aria-pressed={active}
              className={[
                "flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                active
                  ? "bg-[#5eead4]/15 text-[#5eead4] ring-1 ring-inset ring-[#5eead4]/35"
                  : "text-[#9aa6b8] hover:bg-white/5 hover:text-[#e6eaf2]",
              ].join(" ")}
            >
              <Icon size={18} strokeWidth={1.9} />
            </button>
          );
        })}
      </div>

      <div className="mx-1.5 my-0.5 h-px bg-[#232a36]" />

      <div
        className="grid grid-cols-2 justify-items-center gap-1.5"
        role="group"
        aria-label="Ink color"
      >
        {WHITEBOARD_COLORS.map((swatch) => {
          const active = swatch.fill.toLowerCase() === style.color.toLowerCase();
          return (
            <button
              key={swatch.id}
              type="button"
              title={`${toolName} color: ${swatch.name}`}
              aria-label={`${variant} color ${swatch.name}`}
              aria-pressed={active}
              onClick={() => setWhiteboardStyle(variant, { color: swatch.fill })}
              className={[
                "h-7 w-7 rounded-full border transition-transform hover:scale-110",
                active
                  ? "ring-2 ring-[#5eead4] ring-offset-1 ring-offset-[#11151d]"
                  : "border-white/15",
              ].join(" ")}
              style={{ backgroundColor: swatch.fill }}
            />
          );
        })}
      </div>

      <div className="mx-1.5 my-0.5 h-px bg-[#232a36]" />

      <div
        className="grid grid-cols-2 justify-items-center gap-1.5"
        role="group"
        aria-label="Stroke thickness"
      >
        {widths.map((width) => {
          const active = style.strokeWidth === width;
          return (
            <button
              key={width}
              type="button"
              title={`${toolName} thickness: ${width} px`}
              aria-label={`${width} px thickness`}
              aria-pressed={active}
              onClick={() =>
                setWhiteboardStyle(variant, { strokeWidth: width })
              }
              className={[
                "flex h-7 w-7 items-center justify-center rounded-lg transition-colors",
                active
                  ? "bg-[#5eead4]/15 text-[#5eead4] ring-1 ring-inset ring-[#5eead4]/35"
                  : "text-[#9aa6b8] hover:bg-white/5 hover:text-[#e6eaf2]",
              ].join(" ")}
            >
              <span
                className="block w-3 rounded-full bg-current"
                style={{ height: Math.min(width / 3 + 1, 10) }}
              />
            </button>
          );
        })}
      </div>

      <div className="mx-1.5 my-0.5 h-px bg-[#232a36]" />

      <button
        type="button"
        onClick={onFit}
        title="Fit to marks"
        aria-label="Fit to marks"
        className="flex h-9 w-10 self-center items-center justify-center rounded-xl text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
      >
        <Maximize2 size={16} />
      </button>
    </div>
  );
}
