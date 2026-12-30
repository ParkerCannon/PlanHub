import type { ElementHierarchy, ElementId, WorkspaceView } from "@/core/types";

/**
 * The smallest shape the hierarchy helpers need. Any `Doc` or Immer draft of a
 * `Doc` is structurally compatible with it.
 */
export interface HierarchyRecordElement {
  id: ElementId;
  type?: string;
  z?: number;
  scope?: string;
  hierarchy?: ElementHierarchy;
}

export interface HierarchySource {
  elements: Record<ElementId, HierarchyRecordElement>;
}

export interface ForestNode<T extends HierarchyRecordElement = HierarchyRecordElement> {
  id: ElementId;
  element: T;
  depth: number;
  children: ForestNode<T>[];
}

export function isHierarchyElement(el: HierarchyRecordElement): boolean {
  return el.hierarchy !== undefined;
}

export function isRootElement(el: HierarchyRecordElement): boolean {
  return el.hierarchy?.parentId === null;
}

export function compareSiblings(
  a: HierarchyRecordElement,
  b: HierarchyRecordElement,
): number {
  const ao = a.hierarchy?.order ?? 0;
  const bo = b.hierarchy?.order ?? 0;
  if (ao !== bo) return ao - bo;
  const az = a.z ?? 0;
  const bz = b.z ?? 0;
  if (az !== bz) return az - bz;
  return a.id.localeCompare(b.id);
}

export function childrenOf<T extends HierarchyRecordElement>(
  doc: { elements: Record<ElementId, T> },
  parentId: ElementId | null,
): T[] {
  return Object.values(doc.elements)
    .filter(
      (el) => el.hierarchy !== undefined && el.hierarchy.parentId === parentId,
    )
    .sort(compareSiblings);
}

export function nextOrder(
  doc: HierarchySource,
  parentId: ElementId | null,
  excludeId?: ElementId,
): number {
  let max = -1;
  for (const el of Object.values(doc.elements)) {
    if (!el.hierarchy || el.hierarchy.parentId !== parentId) continue;
    if (excludeId && el.id === excludeId) continue;
    max = Math.max(max, el.hierarchy.order);
  }
  return max + 1;
}

/** True when making `id` a child of `parentId` would create a loop. */
export function createsCycle(
  doc: HierarchySource,
  id: ElementId,
  parentId: ElementId | null,
): boolean {
  if (parentId === null) return false;
  if (parentId === id) return true;

  let cursor: ElementId | null = parentId;
  const seen = new Set<ElementId>();
  while (cursor) {
    if (cursor === id) return true;
    if (seen.has(cursor)) return true;
    seen.add(cursor);
    const element: HierarchyRecordElement | undefined = doc.elements[cursor];
    if (!element) return false;
    cursor = element.hierarchy?.parentId ?? null;
  }
  return false;
}

export function canReparent(
  doc: HierarchySource,
  id: ElementId,
  parentId: ElementId | null,
): boolean {
  const element = doc.elements[id];
  if (!element || element.type === "frame" || element.scope === "whiteboard") {
    return false;
  }
  if (parentId === null) return true;
  if (parentId === id) return false;
  const parent = doc.elements[parentId];
  if (!parent || parent.type === "frame" || parent.scope === "whiteboard") {
    return false;
  }
  return !createsCycle(doc, id, parentId);
}

/** Builds the visible tree. Elements without `hierarchy` are skipped entirely. */
export function buildForest<T extends HierarchyRecordElement>(doc: {
  elements: Record<ElementId, T>;
}): ForestNode<T>[] {
  const nodes = new Map<ElementId, ForestNode<T>>();
  for (const element of Object.values(doc.elements)) {
    if (!element.hierarchy) continue;
    nodes.set(element.id, {
      id: element.id,
      element,
      depth: 0,
      children: [],
    });
  }

  const roots: ForestNode<T>[] = [];
  for (const node of nodes.values()) {
    const parentId = node.element.hierarchy?.parentId;
    const parent = parentId ? nodes.get(parentId) : undefined;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }

  const visited = new Set<ElementId>();
  const assign = (list: ForestNode<T>[], depth: number) => {
    list.sort((a, b) => compareSiblings(a.element, b.element));
    for (const node of list) {
      if (visited.has(node.id)) continue;
      visited.add(node.id);
      node.depth = depth;
      node.children = node.children.filter((child) => !visited.has(child.id));
      assign(node.children, depth + 1);
    }
  };

  assign(roots, 0);

  // Documents are validated on load, but a hand-edited file could still
  // contain a cycle. Surface every unreachable node as a root instead of
  // dropping it from the outline.
  for (const node of nodes.values()) {
    if (!visited.has(node.id)) {
      roots.push(node);
      assign([node], 0);
    }
  }

  return roots;
}

export function flattenForest<T extends HierarchyRecordElement>(
  roots: ForestNode<T>[],
): ForestNode<T>[] {
  const result: ForestNode<T>[] = [];
  const walk = (nodes: ForestNode<T>[]) => {
    for (const node of nodes) {
      result.push(node);
      walk(node.children);
    }
  };
  walk(roots);
  return result;
}

export function firstRootId(doc: HierarchySource): ElementId | null {
  const roots = buildForest(doc);
  return roots[0]?.id ?? null;
}

/**
 * Resolves the root of the mind-map projection. A stored root is only used if
 * it still exists and participates in the hierarchy.
 */
export function resolveMindmapRoot(
  doc: HierarchySource,
  storedRootId: ElementId | null,
): ElementId | null {
  if (storedRootId) {
    const element = doc.elements[storedRootId];
    if (element?.hierarchy) return storedRootId;
  }
  return firstRootId(doc);
}

export function parentOf(
  doc: HierarchySource,
  id: ElementId,
): ElementId | null {
  return doc.elements[id]?.hierarchy?.parentId ?? null;
}

export interface InsertTarget {
  parentId: ElementId | null;
  order: number;
}

/** Move a node beside its parent, just after the parent's own position. */
export function promoteTarget(
  doc: HierarchySource,
  id: ElementId,
): InsertTarget | null {
  const element = doc.elements[id];
  const parentId = element?.hierarchy?.parentId ?? null;
  if (!element?.hierarchy || parentId === null) return null;

  const parent = doc.elements[parentId];
  if (!parent) return null;

  const grandParentId = parent.hierarchy?.parentId ?? null;
  const parentOrder = parent.hierarchy?.order ?? 0;
  return { parentId: grandParentId, order: parentOrder + 0.5 };
}

/** Move a node under its previous sibling, at the end of that sibling's list. */
export function demoteTarget(
  doc: HierarchySource,
  id: ElementId,
): InsertTarget | null {
  const element = doc.elements[id];
  if (!element?.hierarchy) return null;

  const parentId = element.hierarchy.parentId;
  const siblings = childrenOf(doc, parentId);
  const index = siblings.findIndex((sibling) => sibling.id === id);
  if (index <= 0) return null;

  const previous = siblings[index - 1];
  return {
    parentId: previous.id,
    order: nextOrder(doc, previous.id, id),
  };
}

/** Swaps a node with its previous/next sibling and renumbers that level. */
export function reorderSiblings(
  doc: HierarchySource,
  id: ElementId,
  direction: "up" | "down",
): Array<{ id: ElementId; order: number }> | null {
  const element = doc.elements[id];
  if (!element?.hierarchy) return null;
  const siblings = childrenOf(doc, element.hierarchy.parentId);
  const index = siblings.findIndex((sibling) => sibling.id === id);
  if (index === -1) return null;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= siblings.length) return null;

  const reordered = [...siblings];
  const [moving] = reordered.splice(index, 1);
  reordered.splice(target, 0, moving);
  return reordered.map((sibling, order) => ({ id: sibling.id, order }));
}

export function viewLabel(view: WorkspaceView): string {
  if (view === "canvas") return "Canvas";
  if (view === "outline") return "Outline";
  return "Mind map";
}
