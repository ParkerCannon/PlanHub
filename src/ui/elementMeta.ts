import {
  Circle,
  Diamond,
  Frame,
  Highlighter,
  PenTool,
  Square,
  StickyNote,
  Type,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { CanvasElement } from "@/core/types";

export function elementIcon(el: CanvasElement): LucideIcon {
  if (el.type === "sticky") return StickyNote;
  if (el.type === "text") return Type;
  if (el.type === "frame") return Frame;
  if (el.type === "stroke") return el.variant === "highlighter" ? Highlighter : PenTool;
  if (el.shape === "ellipse") return Circle;
  if (el.shape === "diamond") return Diamond;
  return Square;
}

export function elementLabel(el: CanvasElement): string {
  if (el.type === "sticky") return "Sticky note";
  if (el.type === "text") return "Text";
  if (el.type === "frame") return "Frame";
  if (el.type === "stroke") {
    return el.variant === "highlighter" ? "Highlighter" : "Pen stroke";
  }
  return el.shape === "rect"
    ? "Rectangle"
    : el.shape === "ellipse"
      ? "Ellipse"
      : "Diamond";
}
