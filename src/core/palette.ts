export interface ColorSwatch {
  id: string;
  name: string;
  fill: string;
  stroke: string;
  text: string;
}

export const SHAPE_COLORS: ColorSwatch[] = [
  { id: "slate", name: "Slate", fill: "#232a36", stroke: "#64748b", text: "#e6eaf2" },
  { id: "blue", name: "Blue", fill: "#162a44", stroke: "#60a5fa", text: "#dbeafe" },
  { id: "teal", name: "Teal", fill: "#10312e", stroke: "#2dd4bf", text: "#ccfbf1" },
  { id: "green", name: "Green", fill: "#14301f", stroke: "#4ade80", text: "#dcfce7" },
  { id: "amber", name: "Amber", fill: "#33280e", stroke: "#fbbf24", text: "#fef3c7" },
  { id: "rose", name: "Rose", fill: "#351724", stroke: "#fb7185", text: "#ffe4e6" },
  { id: "violet", name: "Violet", fill: "#251a3d", stroke: "#a78bfa", text: "#ede9fe" },
];

export const STICKY_COLORS: ColorSwatch[] = [
  { id: "amber", name: "Amber", fill: "#f3cf6b", stroke: "#e0b64c", text: "#2a2107" },
  { id: "rose", name: "Rose", fill: "#f4a9b8", stroke: "#e08c9e", text: "#2c1017" },
  { id: "blue", name: "Blue", fill: "#9fc5f8", stroke: "#82aee6", text: "#0b1f3a" },
  { id: "green", name: "Green", fill: "#a7e6bd", stroke: "#8bce9f", text: "#0c2815" },
  { id: "violet", name: "Violet", fill: "#c8b4fb", stroke: "#ae98e8", text: "#1d123d" },
  { id: "slate", name: "Slate", fill: "#d5dce8", stroke: "#b8c2d3", text: "#1b2333" },
];

export const TEXT_COLORS: ColorSwatch[] = [
  { id: "white", name: "White", fill: "#e6eaf2", stroke: "#e6eaf2", text: "#e6eaf2" },
  { id: "muted", name: "Muted", fill: "#8b95a7", stroke: "#8b95a7", text: "#8b95a7" },
  { id: "blue", name: "Blue", fill: "#60a5fa", stroke: "#60a5fa", text: "#60a5fa" },
  { id: "teal", name: "Teal", fill: "#2dd4bf", stroke: "#2dd4bf", text: "#2dd4bf" },
  { id: "green", name: "Green", fill: "#4ade80", stroke: "#4ade80", text: "#4ade80" },
  { id: "amber", name: "Amber", fill: "#fbbf24", stroke: "#fbbf24", text: "#fbbf24" },
  { id: "rose", name: "Rose", fill: "#fb7185", stroke: "#fb7185", text: "#fb7185" },
  { id: "violet", name: "Violet", fill: "#a78bfa", stroke: "#a78bfa", text: "#a78bfa" },
];

export const WHITEBOARD_COLORS = TEXT_COLORS;

export const defaultShapeColor = SHAPE_COLORS[0];
export const defaultStickyColor = STICKY_COLORS[0];
export const defaultTextColor = TEXT_COLORS[0];

export const defaultFrameColor = {
  fill: "rgba(148,163,184,0.055)",
  stroke: "#3a4557",
  text: "#9aa6b8",
};
