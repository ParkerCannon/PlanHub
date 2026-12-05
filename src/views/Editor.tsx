import { useEffect } from "react";
import { CanvasStage } from "@/canvas/CanvasStage";
import type { Tool } from "@/core/types";
import { flushSave, useEditorStore } from "@/state/editorStore";
import { Inspector } from "@/ui/Inspector";
import { Toolbar } from "@/ui/Toolbar";
import { TopBar } from "@/ui/TopBar";

const TOOL_KEYS: Record<string, Tool> = {
  v: "select",
  h: "hand",
  r: "rect",
  o: "ellipse",
  d: "diamond",
  s: "sticky",
  t: "text",
  c: "connector",
};

interface Props {
  onExit: () => void;
}

export function Editor({ onExit }: Props) {
  const doc = useEditorStore((state) => state.doc);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }

      const state = useEditorStore.getState();
      if (!state.doc || state.editingId) return;

      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) state.redo();
        else state.undo();
        return;
      }
      if (mod && key === "y") {
        event.preventDefault();
        state.redo();
        return;
      }
      if (mod && key === "d") {
        event.preventDefault();
        state.duplicateSelection();
        return;
      }
      if (mod && key === "s") {
        event.preventDefault();
        flushSave();
        return;
      }
      if (mod && key === "a") {
        event.preventDefault();
        state.setSelection(Object.keys(state.doc.elements));
        return;
      }
      if (mod) return;

      if (key === "delete" || key === "backspace") {
        event.preventDefault();
        state.deleteSelection();
        return;
      }

      if (key === "escape") {
        event.preventDefault();
        state.setTool("select");
        state.setPendingConnector(null);
        state.clearSelection();
        return;
      }

      if (key === "arrowup" || key === "arrowdown" || key === "arrowleft" || key === "arrowright") {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        const dx =
          key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
        const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
        state.nudgeSelection(dx, dy);
        return;
      }

      const tool = TOOL_KEYS[key];
      if (tool) {
        event.preventDefault();
        state.setTool(tool);
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    const onBeforeUnload = () => flushSave();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  if (!doc) return null;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#0b0e14]">
      <TopBar onExit={onExit} />
      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <CanvasStage />
          <Toolbar />
        </div>
        <Inspector />
      </div>
    </div>
  );
}
