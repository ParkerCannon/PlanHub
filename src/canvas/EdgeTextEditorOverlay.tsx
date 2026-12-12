import { useEffect, useRef, useState } from "react";
import type { Edge, Vec, Viewport } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";
import { registerActiveTextEdit } from "@/state/textEditing";

interface Props {
  edge: Edge;
  from: Vec;
  to: Vec;
  viewport: Viewport;
}

const FONT_FAMILY =
  "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

export function EdgeTextEditorOverlay({ edge, from, to, viewport }: Props) {
  const [value, setValue] = useState(edge.label);
  const ref = useRef<HTMLTextAreaElement>(null);
  const settled = useRef(false);
  const zoom = viewport.zoom;
  const midX = (from.x + to.x) / 2;
  const midY = (from.y + to.y) / 2;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    node.setSelectionRange(node.value.length, node.value.length);
    // Only run when the edited edge changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edge.id]);

  const commit = () => {
    if (settled.current) return;
    settled.current = true;
    const state = useEditorStore.getState();
    const label = value.trim();
    if (label !== edge.label) state.updateEdge(edge.id, { label });
    state.setEditingEdgeId(null);
  };

  const cancel = () => {
    if (settled.current) return;
    settled.current = true;
    useEditorStore.getState().setEditingEdgeId(null);
  };

  const commitRef = useRef(commit);
  commitRef.current = commit;

  useEffect(() => {
    registerActiveTextEdit(() => commitRef.current());
    return () => registerActiveTextEdit(null);
  }, []);

  return (
    <textarea
      ref={ref}
      value={value}
      spellCheck={false}
      rows={1}
      placeholder="Label…"
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
          return;
        }
        if (event.key === "Enter") {
          event.preventDefault();
          commit();
        }
      }}
      style={{
        position: "absolute",
        left: viewport.x + midX * zoom,
        top: viewport.y + midY * zoom,
        width: Math.max(80, 150 * zoom),
        transform: "translate(-50%, -50%)",
        padding: `${2 * zoom}px ${6 * zoom}px`,
        fontFamily: FONT_FAMILY,
        fontSize: 12 * zoom,
        lineHeight: 1.3,
        fontWeight: 400,
        color: "#aab6c8",
        textAlign: "center",
        background: "#0b0e14",
        border: `1px solid rgba(94,234,212,0.55)`,
        borderRadius: 6,
        outline: "none",
        resize: "none",
        overflow: "hidden",
        whiteSpace: "nowrap",
        zIndex: 30,
        boxSizing: "border-box",
        caretColor: "#5eead4",
      }}
    />
  );
}
