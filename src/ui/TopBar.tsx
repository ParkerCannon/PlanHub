import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  CloudOff,
  Minus,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react";
import { storageKind } from "@/data/storage";
import { flushSave, useEditorStore } from "@/state/editorStore";

interface Props {
  onExit: () => void;
}

function useTitleEditor() {
  const title = useEditorStore((state) => state.doc?.title ?? "");
  const setDocTitle = useEditorStore((state) => state.setDocTitle);
  const [draft, setDraft] = useState(title);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setDraft(title);
  }, [title]);

  return {
    draft,
    setDraft,
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
      setDocTitle(draft);
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter") {
        event.preventDefault();
        event.currentTarget.blur();
      }
      if (event.key === "Escape") {
        setDraft(title);
        event.currentTarget.blur();
      }
    },
  };
}

export function TopBar({ onExit }: Props) {
  const zoom = useEditorStore((state) => state.doc?.viewport.zoom ?? 1);
  const canUndo = useEditorStore((state) => state.canUndo);
  const canRedo = useEditorStore((state) => state.canRedo);
  const dirty = useEditorStore((state) => state.dirty);
  const saving = useEditorStore((state) => state.saving);
  const savedAt = useEditorStore((state) => state.savedAt);
  const saveError = useEditorStore((state) => state.saveError);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const zoomBy = useEditorStore((state) => state.zoomBy);
  const resetZoom = useEditorStore((state) => state.resetZoom);

  const title = useTitleEditor();

  const status = saveError
    ? { label: "Save failed", tone: "text-[#fb7185]" }
    : saving
      ? { label: "Saving…", tone: "text-[#9aa6b8]" }
      : dirty
        ? { label: "Unsaved changes", tone: "text-[#fbbf24]" }
        : savedAt
          ? { label: "Saved", tone: "text-[#5eead4]" }
          : { label: "All changes saved", tone: "text-[#9aa6b8]" };

  return (
    <header className="z-30 flex h-14 shrink-0 items-center gap-3 border-b border-[#1c222c] bg-[#0e1219] px-3">
      <button
        type="button"
        onClick={onExit}
        className="flex h-9 items-center gap-1 rounded-lg px-2 text-sm text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
        title="Back to library"
      >
        <ChevronLeft size={17} />
        Library
      </button>

      <div className="h-6 w-px bg-[#232a36]" />

      <input
        value={title.draft}
        onChange={(event) => title.setDraft(event.target.value)}
        onFocus={title.onFocus}
        onBlur={title.onBlur}
        onKeyDown={title.onKeyDown}
        spellCheck={false}
        aria-label="Board title"
        className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-[15px] font-medium text-[#e6eaf2] outline-none transition-colors hover:border-[#232a36] focus:border-[#5eead4]/40 focus:bg-[#11151d]"
      />

      <span className={`hidden items-center gap-1.5 text-xs sm:flex ${status.tone}`}>
        {saveError ? <CloudOff size={13} /> : <Check size={13} />}
        {status.label}
      </span>

      <div className="h-6 w-px bg-[#232a36]" />

      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2] disabled:pointer-events-none disabled:opacity-30"
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2] disabled:pointer-events-none disabled:opacity-30"
        >
          <Redo2 size={16} />
        </button>
      </div>

      <div className="h-6 w-px bg-[#232a36]" />

      <div className="flex items-center rounded-lg border border-[#232a36] bg-[#11151d]">
        <button
          type="button"
          onClick={() => zoomBy(1 / 1.2)}
          title="Zoom out"
          className="flex h-8 w-8 items-center justify-center rounded-l-lg text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
        >
          <Minus size={15} />
        </button>
        <button
          type="button"
          onClick={resetZoom}
          title="Reset zoom to 100%"
          className="min-w-14 border-x border-[#232a36] px-2 text-center text-xs tabular-nums text-[#c3ccda] transition-colors hover:bg-white/5"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1.2)}
          title="Zoom in"
          className="flex h-8 w-8 items-center justify-center rounded-r-lg text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
        >
          <Plus size={15} />
        </button>
      </div>

      <button
        type="button"
        onClick={flushSave}
        className="hidden h-8 items-center gap-1.5 rounded-lg border border-[#232a36] bg-[#11151d] px-3 text-xs text-[#c3ccda] transition-colors hover:border-[#5eead4]/40 hover:text-[#e6eaf2] md:flex"
        title={`Save now (Ctrl+S) · ${storageKind}`}
      >
        Save
      </button>
    </header>
  );
}
