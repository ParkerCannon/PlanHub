import { elementText } from "@/core/doc";
import { buildForest, type ForestNode } from "@/core/hierarchy";
import type {
  CanvasElement,
  Doc,
  ElementId,
  TopicShape,
} from "@/core/types";

export const MINDMAP_CARD_WIDTH = 208;
export const MINDMAP_CARD_HEIGHT = 56;
export const MINDMAP_H_GAP = 92;
export const MINDMAP_V_GAP = 16;

export interface MindmapCard {
  id: ElementId;
  x: number;
  y: number;
  width: number;
  height: number;
  depth: number;
  hasChildren: boolean;
  collapsed: boolean;
  text: string;
  shape: TopicShape;
  isRoot: boolean;
}

export function topicShapeOf(element: CanvasElement): TopicShape {
  if (element.type === "sticky") return "sticky";
  if (element.type === "text") return "text";
  if (element.type === "shape") return element.shape;
  return "rect";
}

export interface MindmapEdge {
  from: ElementId;
  to: ElementId;
}

export interface MindmapLayout {
  cards: MindmapCard[];
  edges: MindmapEdge[];
  bounds: { x: number; y: number; width: number; height: number };
  rootId: ElementId;
}

interface Measured {
  node: ForestNode<CanvasElement>;
  height: number;
  children: Measured[];
}

function measure(node: ForestNode<CanvasElement>): Measured {
  const collapsed = node.element.hierarchy?.collapsed ?? false;
  const children = collapsed ? [] : node.children.map(measure);
  if (!children.length) {
    return { node, height: MINDMAP_CARD_HEIGHT, children };
  }
  const stacked =
    children.reduce((sum, child) => sum + child.height, 0) +
    MINDMAP_V_GAP * (children.length - 1);
  return { node, height: Math.max(MINDMAP_CARD_HEIGHT, stacked), children };
}

function childrenHeight(children: Measured[]): number {
  if (!children.length) return 0;
  return (
    children.reduce((sum, child) => sum + child.height, 0) +
    MINDMAP_V_GAP * (children.length - 1)
  );
}

export function findForestNode(
  roots: ForestNode<CanvasElement>[],
  id: ElementId,
): ForestNode<CanvasElement> | null {
  for (const root of roots) {
    if (root.id === id) return root;
    const found = findForestNode(root.children, id);
    if (found) return found;
  }
  return null;
}

/** Computes a right-facing tree. Layout is derived, never persisted. */
export function layoutMindmap(
  doc: Doc,
  rootId: ElementId | null,
): MindmapLayout | null {
  const forest = buildForest(doc);
  const rootNode =
    (rootId ? findForestNode(forest, rootId) : null) ?? forest[0] ?? null;
  if (!rootNode) return null;

  const measured = measure(rootNode);
  const cards: MindmapCard[] = [];
  const edges: MindmapEdge[] = [];

  const place = (item: Measured, depth: number, top: number) => {
    const element = item.node.element;
    const x = depth * (MINDMAP_CARD_WIDTH + MINDMAP_H_GAP);
    const y = top + (item.height - MINDMAP_CARD_HEIGHT) / 2;
    cards.push({
      id: element.id,
      x,
      y,
      width: MINDMAP_CARD_WIDTH,
      height: MINDMAP_CARD_HEIGHT,
      depth,
      hasChildren: item.node.children.length > 0,
      collapsed: element.hierarchy?.collapsed ?? false,
      text: elementText(element),
      shape: topicShapeOf(element),
      isRoot: depth === 0,
    });

    const total = childrenHeight(item.children);
    let childTop = top + (item.height - total) / 2;
    for (const child of item.children) {
      edges.push({ from: element.id, to: child.node.element.id });
      place(child, depth + 1, childTop);
      childTop += child.height + MINDMAP_V_GAP;
    }
  };

  place(measured, 0, 0);

  const maxDepth = cards.reduce((max, card) => Math.max(max, card.depth), 0);
  const width =
    (maxDepth + 1) * MINDMAP_CARD_WIDTH + maxDepth * MINDMAP_H_GAP;

  return {
    cards,
    edges,
    rootId: rootNode.id,
    bounds: { x: 0, y: 0, width, height: measured.height },
  };
}
