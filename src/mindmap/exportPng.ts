import { layoutMindmap, type MindmapLayout } from "@/core/mindmap";
import type { TopicShape } from "@/core/types";
import { savePngDataUrl } from "@/data/image";
import { useEditorStore } from "@/state/editorStore";

const BACKGROUND = "#0b0e14";
const CONNECTOR = "#31405a";
const EXPORT_PADDING = 40;
const MAX_PIXEL_RATIO = 2;
const MAX_EXPORT_DIMENSION = 6000;
const CARD_PADDING_X = 14;
const LINE_HEIGHT = 20;
const MAX_TEXT_LINES = 2;
const FONT =
  '500 14px system-ui, -apple-system, "Segoe UI", "Helvetica Neue", sans-serif';

interface TopicPaint {
  fill: string;
  stroke: string;
  text: string;
  radius: number;
}

/** Mirrors the card surfaces used in the mind-map view. */
const TOPIC_PAINT: Record<TopicShape, TopicPaint> = {
  sticky: {
    fill: "#211d10",
    stroke: "rgba(243, 207, 107, 0.30)",
    text: "#f6e7b6",
    radius: 12,
  },
  rect: {
    fill: "#11151d",
    stroke: "#2a3342",
    text: "#dbe2ec",
    radius: 6,
  },
  ellipse: {
    fill: "#0f1a22",
    stroke: "rgba(56, 189, 248, 0.25)",
    text: "#dbeafe",
    radius: 28,
  },
  diamond: {
    fill: "#171325",
    stroke: "rgba(167, 139, 250, 0.35)",
    text: "#e9e2ff",
    radius: 12,
  },
  text: {
    fill: "transparent",
    stroke: "transparent",
    text: "#dbe2ec",
    radius: 6,
  },
};

const ROOT_PAINT: TopicPaint = {
  fill: "#10312e",
  stroke: "rgba(94, 234, 212, 0.45)",
  text: "#ccfbf1",
  radius: 12,
};

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (!words.length) return [""];

  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }
    lines.push(current);
    current = word;
  }
  if (current) lines.push(current);
  return lines;
}

function clampLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  maxWidth: number,
): string[] {
  if (lines.length <= MAX_TEXT_LINES) return lines;
  const kept = lines.slice(0, MAX_TEXT_LINES);
  let last = kept[MAX_TEXT_LINES - 1];
  while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
    last = last.slice(0, -1);
  }
  kept[MAX_TEXT_LINES - 1] = `${last.trimEnd()}…`;
  return kept;
}

function drawCard(
  ctx: CanvasRenderingContext2D,
  card: MindmapLayout["cards"][number],
): void {
  const paint = card.isRoot ? ROOT_PAINT : TOPIC_PAINT[card.shape];

  if (paint.fill !== "transparent") {
    roundedRect(ctx, card.x, card.y, card.width, card.height, paint.radius);
    ctx.fillStyle = paint.fill;
    ctx.fill();
  }
  if (paint.stroke !== "transparent") {
    roundedRect(ctx, card.x, card.y, card.width, card.height, paint.radius);
    ctx.strokeStyle = paint.stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const maxWidth = card.width - CARD_PADDING_X * 2;
  ctx.font = FONT;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = paint.text;

  const lines = card.text
    ? clampLines(ctx, wrapLines(ctx, card.text, maxWidth), maxWidth)
    : [];
  const textHeight = lines.length * LINE_HEIGHT;
  const startY = card.y + (card.height - textHeight) / 2 + LINE_HEIGHT / 2;
  lines.forEach((line, index) => {
    ctx.fillText(line, card.x + CARD_PADDING_X, startY + index * LINE_HEIGHT);
  });
}

function drawMindmap(
  ctx: CanvasRenderingContext2D,
  layout: MindmapLayout,
): void {
  const cardMap = new Map(layout.cards.map((card) => [card.id, card]));

  ctx.strokeStyle = CONNECTOR;
  ctx.lineWidth = 1.6;
  for (const edge of layout.edges) {
    const from = cardMap.get(edge.from);
    const to = cardMap.get(edge.to);
    if (!from || !to) continue;
    const fx = from.x + from.width;
    const fy = from.y + from.height / 2;
    const tx = to.x;
    const ty = to.y + to.height / 2;
    const mid = (tx - fx) / 2;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.bezierCurveTo(fx + mid, fy, tx - mid, ty, tx, ty);
    ctx.stroke();
  }

  for (const card of layout.cards) drawCard(ctx, card);
}

/** Export the whole mind map to a PNG file. */
export async function exportMindmapPng(): Promise<string | null> {
  const doc = useEditorStore.getState().doc;
  if (!doc) throw new Error("The board is not ready yet.");

  const layout = layoutMindmap(doc, doc.preferences.mindmapRootId);
  if (!layout || !layout.cards.length) {
    throw new Error("Add a topic to the mind map before exporting.");
  }

  const width = layout.bounds.width + EXPORT_PADDING * 2;
  const height = layout.bounds.height + EXPORT_PADDING * 2;
  const pixelRatio = Math.min(
    MAX_PIXEL_RATIO,
    MAX_EXPORT_DIMENSION / width,
    MAX_EXPORT_DIMENSION / height,
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * pixelRatio));
  canvas.height = Math.max(1, Math.round(height * pixelRatio));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare the PNG canvas.");

  ctx.scale(pixelRatio, pixelRatio);
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(EXPORT_PADDING, EXPORT_PADDING);
  drawMindmap(ctx, layout);

  return savePngDataUrl(canvas.toDataURL("image/png"), doc.title, "mind-map");
}
