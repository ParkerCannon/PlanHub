import {
  ArrowRight,
  Circle,
  Diamond,
  Frame,
  Hand,
  MousePointer2,
  Square,
  StickyNote,
  Type,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Tool } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";

interface ToolItem {
  id: Tool;
  label: string;
  shortcut: string;
  icon: LucideIcon;
}

const GROUPS: ToolItem[][] = [
  [
    { id: "select", label: "Select", shortcut: "V", icon: MousePointer2 },
    { id: "hand", label: "Pan", shortcut: "H", icon: Hand },
  ],
  [
    { id: "rect", label: "Rectangle", shortcut: "R", icon: Square },
    { id: "ellipse", label: "Ellipse", shortcut: "O", icon: Circle },
    { id: "diamond", label: "Diamond", shortcut: "D", icon: Diamond },
    { id: "frame", label: "Frame", shortcut: "F", icon: Frame },
  ],
  [
    { id: "sticky", label: "Sticky note", shortcut: "S", icon: StickyNote },
    { id: "text", label: "Text", shortcut: "T", icon: Type },
  ],
  [
    { id: "connector", label: "Connector", shortcut: "C", icon: ArrowRight },
  ],
];

export function Toolbar() {
  const tool = useEditorStore((state) => state.tool);
  const setTool = useEditorStore((state) => state.setTool);

  return (
    <div className="pointer-events-auto absolute left-4 top-4 z-20 flex flex-col gap-1 rounded-2xl border border-[#232a36] bg-[#11151d]/95 p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur">
      {GROUPS.map((group, groupIndex) => (
        <div key={groupIndex} className="flex flex-col gap-1">
          {groupIndex > 0 ? (
            <div className="mx-1.5 my-0.5 h-px bg-[#232a36]" />
          ) : null}
          {group.map((item) => {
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
      ))}
    </div>
  );
}
