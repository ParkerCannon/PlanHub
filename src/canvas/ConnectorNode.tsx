import { Arrow, Text } from "react-konva";
import type { Edge, Vec } from "@/core/types";

interface Props {
  edge: Edge;
  from: Vec;
  to: Vec;
  hideLabel?: boolean;
}

export function ConnectorNode({ edge, from, to, hideLabel }: Props) {
  return (
    <>
      <Arrow
        id={edge.id}
        points={[from.x, from.y, to.x, to.y]}
        stroke={edge.color}
        fill={edge.color}
        strokeWidth={edge.width}
        pointerLength={10}
        pointerWidth={9}
        lineCap="round"
        hitStrokeWidth={16}
        perfectDrawEnabled={false}
      />
      {edge.label && !hideLabel ? (
        <Text
          x={(from.x + to.x) / 2 + 8}
          y={(from.y + to.y) / 2 - 8}
          text={edge.label}
          fontSize={12}
          fill="#aab6c8"
          fontFamily="Inter, system-ui, sans-serif"
          listening={false}
        />
      ) : null}
    </>
  );
}
