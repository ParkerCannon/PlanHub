import {
  Circle,
  Diamond,
  Frame,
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
  if (el.shape === "ellipse") return Circle;
  if (el.shape === "diamond") return Diamond;
  return Square;
}

export function elementLabel(el: CanvasElement): string {
  if (el.type === "sticky") return "Sticky note";
  if (el.type === "text") return "Text";
  if (el.type === "frame") return "Frame";
  return el.shape === "rect"
    ? "Rectangle"
    : el.shape === "ellipse"
      ? "Ellipse"
      : "Diamond";
}
