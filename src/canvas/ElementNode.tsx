import { memo } from "react";
import { Ellipse, Group, Line, Rect, Text } from "react-konva";
import type {
  CanvasElement,
  FrameElement,
  ShapeElement,
  StickyElement,
  TextElement,
} from "@/core/types";

const FONT_FAMILY =
  "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";

function ShapeBody({ el }: { el: ShapeElement }) {
  const { width, height } = el;
  if (el.shape === "ellipse") {
    return (
      <Ellipse
        x={width / 2}
        y={height / 2}
        radiusX={width / 2}
        radiusY={height / 2}
        fill={el.fill}
        stroke={el.stroke}
        strokeWidth={el.strokeWidth}
        perfectDrawEnabled={false}
      />
    );
  }
  if (el.shape === "diamond") {
    return (
      <Line
        points={[width / 2, 0, width, height / 2, width / 2, height, 0, height / 2]}
        closed
        fill={el.fill}
        stroke={el.stroke}
        strokeWidth={el.strokeWidth}
        lineJoin="round"
        perfectDrawEnabled={false}
      />
    );
  }
  return (
    <Rect
      width={width}
      height={height}
      fill={el.fill}
      stroke={el.stroke}
      strokeWidth={el.strokeWidth}
      cornerRadius={10}
      perfectDrawEnabled={false}
    />
  );
}

function ShapeNode({ el, hideText }: { el: ShapeElement; hideText?: boolean }) {
  return (
    <Group id={el.id} x={el.x} y={el.y} rotation={el.rotation}>
      <ShapeBody el={el} />
      {el.text && !hideText ? (
        <Text
          x={0}
          y={0}
          width={el.width}
          height={el.height}
          padding={12}
          text={el.text}
          fill={el.textColor}
          fontSize={el.fontSize}
          fontFamily={FONT_FAMILY}
          align="center"
          verticalAlign="middle"
          wrap="word"
          listening={false}
        />
      ) : null}
    </Group>
  );
}

function StickyNode({ el, hideText }: { el: StickyElement; hideText?: boolean }) {
  return (
    <Group id={el.id} x={el.x} y={el.y} rotation={el.rotation}>
      <Rect
        width={el.width}
        height={el.height}
        fill={el.fill}
        cornerRadius={8}
        shadowColor="#000000"
        shadowBlur={16}
        shadowOpacity={0.28}
        shadowOffset={{ x: 0, y: 6 }}
        perfectDrawEnabled={false}
      />
      {!hideText ? (
        <Text
          width={el.width}
          height={el.height}
          padding={14}
          text={el.text}
          fill={el.textColor}
          fontSize={el.fontSize}
          fontFamily={FONT_FAMILY}
          align="center"
          verticalAlign="middle"
          wrap="word"
          listening={false}
        />
      ) : null}
    </Group>
  );
}

function TextNode({ el, hideText }: { el: TextElement; hideText?: boolean }) {
  return (
    <Group id={el.id} x={el.x} y={el.y} rotation={el.rotation}>
      <Rect
        width={el.width}
        height={el.height}
        fill="rgba(255,255,255,0.001)"
        perfectDrawEnabled={false}
      />
      {!hideText ? (
        <Text
          width={el.width}
          height={el.height}
          padding={4}
          text={el.text}
          fill={el.color}
          fontSize={el.fontSize}
          fontStyle={el.bold ? "bold" : "normal"}
          fontFamily={FONT_FAMILY}
          align="left"
          verticalAlign="top"
          wrap="word"
          listening={false}
        />
      ) : null}
    </Group>
  );
}

function FrameNode({ el, hideText }: { el: FrameElement; hideText?: boolean }) {
  return (
    <Group id={el.id} x={el.x} y={el.y} rotation={el.rotation}>
      <Rect
        width={el.width}
        height={el.height}
        fill={el.fill}
        stroke={el.stroke}
        strokeWidth={1.5}
        cornerRadius={16}
        dash={[10, 7]}
        perfectDrawEnabled={false}
      />
      {!hideText ? (
        <Text
          x={16}
          y={12}
          width={Math.max(40, el.width - 32)}
          text={el.title || "Frame"}
          fill={el.titleColor}
          fontSize={13}
          fontStyle="bold"
          fontFamily={FONT_FAMILY}
          wrap="none"
          ellipsis
          listening={false}
        />
      ) : null}
    </Group>
  );
}

function ElementNodeInner({
  el,
  hideText,
}: {
  el: CanvasElement;
  hideText?: boolean;
}) {
  switch (el.type) {
    case "shape":
      return <ShapeNode el={el} hideText={hideText} />;
    case "sticky":
      return <StickyNode el={el} hideText={hideText} />;
    case "text":
      return <TextNode el={el} hideText={hideText} />;
    case "frame":
      return <FrameNode el={el} hideText={hideText} />;
    case "stroke":
      return null;
  }
}

export const ElementNode = memo(ElementNodeInner);
