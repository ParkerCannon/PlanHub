import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { Node as KonvaNode } from "konva/lib/Node";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import type { Transformer as KonvaTransformer } from "konva/lib/shapes/Transformer";
import { Transformer } from "react-konva";
import { useEditorStore } from "@/state/editorStore";

interface Props {
  stageRef: RefObject<KonvaStage | null>;
  zoom: number;
}

export function SelectionTransformer({ stageRef, zoom }: Props) {
  const trRef = useRef<KonvaTransformer>(null);
  const selectedElements = useEditorStore((state) => state.selectedElements);
  const elements = useEditorStore((state) => state.doc?.elements);

  useEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const nodes = selectedElements
      .map((id) => stage.findOne(`#${id}`))
      .filter((node): node is KonvaNode => node != null);
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedElements, elements, stageRef]);

  const handleTransformEnd = () => {
    const tr = trRef.current;
    const doc = useEditorStore.getState().doc;
    if (!tr || !doc) return;
    const patches: Record<string, Record<string, unknown>> = {};
    for (const node of tr.nodes()) {
      const el = doc.elements[node.id()];
      if (!el) continue;
      const sx = node.scaleX();
      const sy = node.scaleY();
      const x = node.x();
      const y = node.y();
      node.scaleX(1);
      node.scaleY(1);
      patches[el.id] = {
        x,
        y,
        width: Math.max(24, el.width * sx),
        height: Math.max(24, el.height * sy),
      };
    }
    if (Object.keys(patches).length > 0) {
      useEditorStore.getState().patchElements(patches);
    }
  };

  return (
    <Transformer
      ref={trRef}
      rotateEnabled={false}
      keepRatio={false}
      borderStroke="#5eead4"
      borderStrokeWidth={1.5 / zoom}
      anchorStroke="#5eead4"
      anchorFill="#0b0e14"
      anchorSize={8 / zoom}
      anchorCornerRadius={4 / zoom}
      padding={2 / zoom}
      onTransformEnd={handleTransformEnd}
    />
  );
}
