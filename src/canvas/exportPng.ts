import type { Node as KonvaNode } from "konva/lib/Node";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import { isCanvasVisible } from "@/core/doc";
import type { CanvasElement } from "@/core/types";
import { pngFileName, savePngDataUrl } from "@/data/image";
import { useEditorStore } from "@/state/editorStore";

const EXPORT_PADDING = 56;
const MAX_EXPORT_DIMENSION = 6000;
const MAX_EXPORT_SCALE = 2;

let stageSource: (() => KonvaStage | null) | null = null;

/**
 * CanvasStage registers a getter so the shell can capture the live Konva stage
 * without threading refs through every view.
 */
export function registerCanvasStage(
  source: () => KonvaStage | null,
): () => void {
  stageSource = source;
  return () => {
    if (stageSource === source) stageSource = null;
  };
}

function contentBounds(elements: CanvasElement[]) {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const element of elements) {
    minX = Math.min(minX, element.x);
    minY = Math.min(minY, element.y);
    maxX = Math.max(maxX, element.x + element.width);
    maxY = Math.max(maxY, element.y + element.height);
  }
  return {
    x: minX - EXPORT_PADDING,
    y: minY - EXPORT_PADDING,
    width: maxX - minX + EXPORT_PADDING * 2,
    height: maxY - minY + EXPORT_PADDING * 2,
  };
}

/**
 * Renders every canvas element, not just the current viewport, into a PNG-ready
 * canvas. The stage is temporarily resized and re-positioned, then restored
 * before the (async) save dialog opens.
 */
function captureStage(stage: KonvaStage, elements: CanvasElement[]): HTMLCanvasElement {
  const bounds = contentBounds(elements);
  const scale = Math.min(
    MAX_EXPORT_SCALE,
    MAX_EXPORT_DIMENSION / Math.max(1, bounds.width),
    MAX_EXPORT_DIMENSION / Math.max(1, bounds.height),
  );
  const width = Math.max(1, Math.round(bounds.width * scale));
  const height = Math.max(1, Math.round(bounds.height * scale));

  const previous = {
    width: stage.width(),
    height: stage.height(),
    x: stage.x(),
    y: stage.y(),
    scaleX: stage.scaleX(),
    scaleY: stage.scaleY(),
  };

  const transformers = stage.find("Transformer");
  const hidden = transformers.map(
    (node): { node: KonvaNode; visible: boolean } => ({
      node,
      visible: node.visible(),
    }),
  );

  try {
    for (const entry of hidden) entry.node.visible(false);
    stage.width(width);
    stage.height(height);
    stage.scale({ x: scale, y: scale });
    stage.position({
      x: -bounds.x * scale,
      y: -bounds.y * scale,
    });
    stage.draw();

    const source = stage.toCanvas({ pixelRatio: 1 });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the PNG canvas.");
    context.fillStyle = "#0b0e14";
    context.fillRect(0, 0, width, height);
    context.drawImage(source, 0, 0);
    return canvas;
  } finally {
    stage.width(previous.width);
    stage.height(previous.height);
    stage.scale({ x: previous.scaleX, y: previous.scaleY });
    stage.position({ x: previous.x, y: previous.y });
    for (const entry of hidden) entry.node.visible(entry.visible);
    stage.draw();
  }
}

/**
 * Export the whole canvas (all canvas-visible elements) to a PNG file.
 * Returns the suggested file name, or null when the save dialog was cancelled.
 */
export async function exportCanvasPng(): Promise<string | null> {
  const stage = stageSource?.();
  const doc = useEditorStore.getState().doc;
  if (!stage || !doc) throw new Error("The canvas is not ready yet.");

  const elements = Object.values(doc.elements).filter(isCanvasVisible);
  if (!elements.length) {
    throw new Error("There is nothing on the canvas to export yet.");
  }

  const canvas = captureStage(stage, elements);
  const dataUrl = canvas.toDataURL("image/png");
  const saved = await savePngDataUrl(dataUrl, doc.title);
  return saved ? pngFileName(doc.title) : null;
}
