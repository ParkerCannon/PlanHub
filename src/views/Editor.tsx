import { useEffect, useState } from "react";
import { ImageDown } from "lucide-react";
import { CanvasStage } from "@/canvas/CanvasStage";
import { exportCanvasPng } from "@/canvas/exportPng";
import { isCanvasVisible } from "@/core/doc";
import { errorMessage } from "@/core/errors";
import type { Tool } from "@/core/types";
import { exportMindmapPng } from "@/mindmap/exportPng";
import { flushSave, useEditorStore } from "@/state/editorStore";
import { WhiteboardView } from "@/whiteboard/WhiteboardView";
import { exportWhiteboardPng } from "@/whiteboard/exportPng";
import { Inspector } from "@/ui/Inspector";
import { QuickCapture } from "@/ui/QuickCapture";
import { Toolbar } from "@/ui/Toolbar";
import { TopBar } from "@/ui/TopBar";
import { MindMapView } from "@/views/MindMapView";
import { OutlineView } from "@/views/OutlineView";

const TOOL_KEYS: Record<string, Tool> = {
  v: "select",
  h: "hand",
  r: "rect",
  o: "ellipse",
  d: "diamond",
  f: "frame",
  s: "sticky",
  t: "text",
  c: "connector",
};

const WHITEBOARD_TOOL_KEYS: Record<string, Tool> = {
  v: "select",
  h: "hand",
  p: "pen",
  b: "pen",
  m: "highlighter",
  e: "eraser",
};

interface Props {
  onExit: () => void;
  onError: (message: string) => void;
}

export function Editor({ onExit, onError }: Props) {
  const doc = useEditorStore((state) => state.doc);
  const activeView = useEditorStore(
    (state) => state.doc?.preferences.activeView ?? "canvas",
  );
  const outlineOpen = useEditorStore((state) => state.outlineOpen);
  const setOutlineOpen = useEditorStore((state) => state.setOutlineOpen);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  const handleExportPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      await (activeView === "canvas"
        ? exportCanvasPng()
        : activeView === "whiteboard"
          ? exportWhiteboardPng()
          : exportMindmapPng());
    } catch (error) {
      onError(errorMessage(error, "Could not export this view as a PNG."));
    } finally {
      setExportingPng(false);
    }
  };

  useEffect(() => {
    if (doc?.preferences.activeView !== "outline") return;
    const state = useEditorStore.getState();
    state.setActiveView("mindmap");
    state.setOutlineOpen(true);
  }, [doc?.preferences.activeView]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable ||
          target.closest("[role='dialog']")
        ) {
          return;
        }
      }

      const state = useEditorStore.getState();
      if (!state.doc || state.editingId || state.editingEdgeId) return;
      const view = state.doc.preferences.activeView;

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
      if (mod && key === "s") {
        event.preventDefault();
        flushSave();
        return;
      }
      if (mod && key === "g") {
        if (view !== "canvas") return;
        event.preventDefault();
        if (event.shiftKey) state.ungroupSelection();
        else state.createFrameFromSelection();
        return;
      }
      if (mod) {
        if (view === "canvas" && key === "d") {
          event.preventDefault();
          state.duplicateSelection();
          return;
        }
        if ((view === "canvas" || view === "whiteboard") && key === "a") {
          event.preventDefault();
          state.setSelection(
            Object.values(state.doc.elements)
              .filter(
                view === "canvas"
                  ? isCanvasVisible
                  : (element) => element.scope === "whiteboard",
              )
              .map((element) => element.id),
          );
        }
        return;
      }

      if (key === "1" || key === "2" || key === "3" || key === "4") {
        event.preventDefault();
        if (key === "1") {
          state.setActiveView("canvas");
        } else if (key === "2") {
          if (state.doc.preferences.activeView !== "mindmap") {
            state.setActiveView("mindmap");
            state.setOutlineOpen(true);
          } else {
            state.toggleOutline();
          }
        } else if (key === "3") {
          state.setActiveView("mindmap");
        } else {
          state.setActiveView("whiteboard");
        }
        return;
      }

      if (key === "escape") {
        event.preventDefault();
        state.setTool("select");
        state.setPendingConnector(null);
        state.clearSelection();
        return;
      }

      if (view === "canvas" && (key === "enter" || key === "f2")) {
        if (state.selectedElements.length === 1 && !state.selectedEdges.length) {
          event.preventDefault();
          state.setEditingId(state.selectedElements[0]);
          return;
        }
        if (state.selectedEdges.length === 1 && !state.selectedElements.length) {
          event.preventDefault();
          state.setEditingEdgeId(state.selectedEdges[0]);
          return;
        }
      }

      if (
        (view === "mindmap" || view === "whiteboard") &&
        (key === "delete" || key === "backspace")
      ) {
        if (!state.selectedElements.length) return;
        event.preventDefault();
        state.deleteSelection();
        return;
      }

      if (view === "whiteboard") {
        if (
          key === "arrowup" ||
          key === "arrowdown" ||
          key === "arrowleft" ||
          key === "arrowright"
        ) {
          if (!state.selectedElements.length) return;
          event.preventDefault();
          const step = event.shiftKey ? 10 : 1;
          const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
          const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
          state.nudgeSelection(dx, dy);
          return;
        }
        const tool = WHITEBOARD_TOOL_KEYS[key];
        if (tool) {
          event.preventDefault();
          state.setTool(tool);
        }
        return;
      }

      if (view === "canvas") {
        if (key === "n") {
          event.preventDefault();
          setCaptureOpen(true);
          return;
        }
        if (key === "delete" || key === "backspace") {
          event.preventDefault();
          state.deleteSelection();
          return;
        }
        if (
          key === "arrowup" ||
          key === "arrowdown" ||
          key === "arrowleft" ||
          key === "arrowright"
        ) {
          event.preventDefault();
          const step = event.shiftKey ? 10 : 1;
          const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
          const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
          state.nudgeSelection(dx, dy);
          return;
        }
        const tool = TOOL_KEYS[key];
        if (tool) {
          event.preventDefault();
          state.setTool(tool);
        }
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
      <TopBar onExit={onExit} onError={onError} />
      <div className="flex min-h-0 flex-1">
        {activeView === "mindmap" && outlineOpen ? (
          <OutlineView asPanel onClose={() => setOutlineOpen(false)} />
        ) : null}
        <div className="relative min-w-0 flex-1">
          {activeView === "canvas" ? (
            <>
              <CanvasStage />
              <Toolbar />
            </>
          ) : activeView === "whiteboard" ? (
            <WhiteboardView />
          ) : (
            <MindMapView />
          )}
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exportingPng}
            className="absolute bottom-5 right-5 z-20 flex h-9 items-center gap-2 rounded-full border border-[#2a3342] bg-[#11151d]/95 px-3.5 text-xs text-[#c3ccda] shadow-xl backdrop-blur transition-colors hover:border-[#5eead4]/40 hover:text-[#e6eaf2] disabled:pointer-events-none disabled:opacity-60"
            title={
              activeView === "canvas"
                ? "Export the whole canvas as a PNG"
                : activeView === "whiteboard"
                  ? "Export the whole whiteboard as a PNG"
                  : "Export the whole mind map as a PNG"
            }
          >
            <ImageDown size={14} className="text-[#5eead4]" />
            {exportingPng ? "Exporting…" : "Export PNG"}
          </button>
        </div>
        <Inspector />
      </div>
      {captureOpen ? <QuickCapture onClose={() => setCaptureOpen(false)} /> : null}
    </div>
  );
}
