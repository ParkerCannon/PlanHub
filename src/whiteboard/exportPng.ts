import { whiteboardElements } from "@/core/doc";
import { savePngDataUrl } from "@/data/image";
import { useEditorStore } from "@/state/editorStore";
import {
  strokePoints,
  whiteboardContentBounds,
} from "@/whiteboard/strokes";

const BACKGROUND = "#0b0e14";
const EXPORT_PADDING = 48;
const MAX_PIXEL_RATIO = 2;
const MAX_EXPORT_DIMENSION = 6000;

/** Export every whiteboard mark, not just the current viewport, to a PNG. */
export async function exportWhiteboardPng(): Promise<string | null> {
  const doc = useEditorStore.getState().doc;
  if (!doc) throw new Error("The board is not ready yet.");

  const elements = whiteboardElements(doc);
  if (!elements.length) {
    throw new Error("Draw something on the whiteboard before exporting.");
  }

  const bounds = whiteboardContentBounds(elements, EXPORT_PADDING);
  if (!bounds) throw new Error("There is nothing to export yet.");

  const pixelRatio = Math.min(
    MAX_PIXEL_RATIO,
    MAX_EXPORT_DIMENSION / Math.max(1, bounds.width),
    MAX_EXPORT_DIMENSION / Math.max(1, bounds.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bounds.width * pixelRatio));
  canvas.height = Math.max(1, Math.round(bounds.height * pixelRatio));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare the PNG canvas.");

  ctx.scale(pixelRatio, pixelRatio);
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, bounds.width, bounds.height);
  ctx.translate(-bounds.x, -bounds.y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const el of elements) {
    if (el.type !== "stroke") continue;
    const points = strokePoints(el);
    if (!points.length) continue;
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.globalAlpha = el.opacity;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  return savePngDataUrl(canvas.toDataURL("image/png"), doc.title, "whiteboard");
}
