import { useEffect, useRef, useState } from "react";
import type { CanvasElement, Viewport } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";

interface Props {
  el: CanvasElement;
  viewport: Viewport;
}

const FONT_FAMILY =
  "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

export function TextEditorOverlay({ el, viewport }: Props) {
  const [value, setValue] = useState(el.text);
  const ref = useRef<HTMLTextAreaElement>(null);
  const zoom = viewport.zoom;
  const isSticky = el.type === "sticky";
  const isText = el.type === "text";
  const padding = isSticky ? 14 : isText ? 4 : 12;
  const color = el.type === "text" ? el.color : el.textColor;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    node.setSelectionRange(node.value.length, node.value.length);
    if (isText) {
      node.style.height = "auto";
      node.style.height = `${node.scrollHeight}px`;
    }
    // Only run when the edited element changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [el.id]);

  const finish = () => {
    const state = useEditorStore.getState();
    if (isText && value.trim() === "") {
      state.setSelection([el.id]);
      state.deleteSelection();
      return;
    }
    const height =
      isText && ref.current ? ref.current.scrollHeight / zoom : undefined;
    state.commitElementText(el.id, value, height);
    state.setEditingId(null);
  };

  const handleInput = (next: string) => {
    setValue(next);
    if (isText && ref.current) {
      ref.current.style.height = "auto";
      ref.current.style.height = `${ref.current.scrollHeight}px`;
    }
  };

  return (
    <textarea
      ref={ref}
      value={value}
      spellCheck={false}
      onChange={(event) => handleInput(event.target.value)}
      onBlur={finish}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          finish();
        }
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          finish();
        }
      }}
      style={{
        position: "absolute",
        left: viewport.x + el.x * zoom,
        top: viewport.y + el.y * zoom,
        width: el.width * zoom,
        height: isText ? undefined : el.height * zoom,
        minHeight: isText ? el.fontSize * zoom * 1.4 : undefined,
        padding: padding * zoom,
        fontFamily: FONT_FAMILY,
        fontSize: el.fontSize * zoom,
        lineHeight: 1.3,
        fontWeight: el.type === "text" && el.bold ? 700 : 400,
        color,
        textAlign: el.type === "text" ? "left" : "center",
        background: "transparent",
        border: "none",
        outline: "none",
        resize: "none",
        overflow: "hidden",
        zIndex: 30,
        boxSizing: "border-box",
        caretColor: color,
      }}
    />
  );
}
