import { useEffect, useRef, useState } from "react";
import type { CanvasElement, Viewport } from "@/core/types";
import { useEditorStore } from "@/state/editorStore";
import { registerActiveTextEdit } from "@/state/textEditing";

interface Props {
  el: CanvasElement;
  viewport: Viewport;
}

const FONT_FAMILY =
  "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

export function TextEditorOverlay({ el, viewport }: Props) {
  const isFrame = el.type === "frame";
  const isSticky = el.type === "sticky";
  const isShape = el.type === "shape";
  const isText = el.type === "text";
  const centered = isSticky || isShape;
  const autoHeight = isText || centered;
  const [value, setValue] = useState(
    isFrame ? el.title : "text" in el ? el.text : "",
  );
  const ref = useRef<HTMLTextAreaElement>(null);
  const settled = useRef(false);
  const zoom = viewport.zoom;
  const padding = isFrame ? 12 : isSticky ? 14 : isText ? 4 : 12;
  const color = isFrame
    ? el.titleColor
    : el.type === "text"
      ? el.color
      : "textColor" in el
        ? el.textColor
        : "#e6eaf2";

  const resize = () => {
    const node = ref.current;
    if (!node || !autoHeight) return;
    node.style.height = "auto";
    node.style.height = `${node.scrollHeight}px`;
  };

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    node.setSelectionRange(node.value.length, node.value.length);
    resize();
    // Only run when the edited element changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [el.id]);

  const finish = () => {
    if (settled.current) return;
    settled.current = true;
    const state = useEditorStore.getState();
    if (isText && value.trim() === "") {
      state.setSelection([el.id]);
      state.deleteSelection();
      return;
    }
    const height =
      isText && ref.current ? ref.current.scrollHeight / zoom : undefined;
    state.commitElementText(el.id, isFrame ? value.trim() : value, height);
    state.setEditingId(null);
  };

  const cancel = () => {
    if (settled.current) return;
    settled.current = true;
    const state = useEditorStore.getState();
    if (isText && el.text.trim() === "") {
      state.setSelection([el.id]);
      state.deleteSelection();
      return;
    }
    state.setEditingId(null);
  };

  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    registerActiveTextEdit(() => finishRef.current());
    return () => registerActiveTextEdit(null);
  }, []);

  const handleInput = (next: string) => {
    setValue(next);
    resize();
  };

  return (
    <textarea
      ref={ref}
      value={value}
      spellCheck={false}
      rows={1}
      onChange={(event) => handleInput(event.target.value)}
      onBlur={finish}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
          return;
        }
        if (
          (isFrame && event.key === "Enter") ||
          (event.key === "Enter" && (event.ctrlKey || event.metaKey))
        ) {
          event.preventDefault();
          finish();
        }
      }}
      style={{
        position: "absolute",
        left: isFrame
          ? viewport.x + (el.x + 16) * zoom
          : viewport.x + el.x * zoom,
        top: isFrame
          ? viewport.y + (el.y + 8) * zoom
          : centered
            ? viewport.y + (el.y + el.height / 2) * zoom
            : viewport.y + el.y * zoom,
        width: isFrame ? Math.max(40, el.width - 32) * zoom : el.width * zoom,
        height: isFrame ? Math.max(26, 18 * zoom) : undefined,
        minHeight: autoHeight ? el.fontSize * zoom * 1.4 : undefined,
        maxHeight: centered ? el.height * zoom : undefined,
        transform: centered ? "translateY(-50%)" : undefined,
        padding: isFrame
          ? 2 * zoom
          : centered
            ? `0 ${padding * zoom}px`
            : padding * zoom,
        fontFamily: FONT_FAMILY,
        fontSize: (isFrame ? 13 : "fontSize" in el ? el.fontSize : 15) * zoom,
        lineHeight: 1.3,
        fontWeight: isFrame || (el.type === "text" && el.bold) ? 700 : 400,
        color,
        textAlign: isText || isFrame ? "left" : "center",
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
