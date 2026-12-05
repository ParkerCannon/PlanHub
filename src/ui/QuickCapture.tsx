import { useEffect, useRef, useState } from "react";
import { Plus, Zap } from "lucide-react";
import { useEditorStore } from "@/state/editorStore";

export function QuickCapture({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const captureNotes = useEditorStore((state) => state.captureNotes);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  const submit = () => {
    const lines = value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (!lines.length) {
      onClose();
      return;
    }
    captureNotes(lines);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-[14vh] backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Quick capture"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#2a3342] bg-[#0f131a] p-4 shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-2.5 flex items-center gap-2 text-sm font-medium text-[#e6eaf2]">
          <Zap size={15} className="text-[#5eead4]" />
          Quick capture
          <span className="ml-auto text-[11px] font-normal text-[#6f7b8d]">
            one idea per line
          </span>
        </div>
        <textarea
          ref={ref}
          value={value}
          spellCheck={false}
          placeholder="Drop a thought…&#10;Each line becomes its own sticky note."
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Escape") {
              event.preventDefault();
              onClose();
            }
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              submit();
            }
          }}
          className="h-32 w-full resize-none rounded-xl border border-[#232a36] bg-[#0b0e14] px-3 py-2.5 text-sm leading-relaxed text-[#e6eaf2] outline-none placeholder:text-[#5b6677] focus:border-[#5eead4]/40"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#6f7b8d]">
            Ctrl+Enter to add · Esc to close
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 rounded-lg px-3 text-xs text-[#9aa6b8] transition-colors hover:bg-white/5 hover:text-[#e6eaf2]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!value.trim()}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-[#5eead4] px-3 text-xs font-semibold text-[#062420] transition-colors hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus size={13} strokeWidth={2.4} />
              Add notes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
