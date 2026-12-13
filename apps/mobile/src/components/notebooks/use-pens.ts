import { useState } from "react";
import { INK_DEFAULT_COLOR, INK_DEFAULT_TOOL, INK_TOOLS, type InkToolId } from "@mentor/core/notebook-pen";
import type { NotebookInkTool } from "@mentor/types";

/** What the hand holds: the eraser has no width of its own. */
export type Pen = { tool: InkToolId; color: string; size: number; opacity: number };
type Nib = { size: number; opacity: number };

/**
 * The pens of one open notebook. Each keeps the width and opacity it was given until the notebook
 * closes, whichever page it draws on; the colour is the ink they all share.
 */
export function usePens() {
  const [tool, setTool] = useState<InkToolId>(INK_DEFAULT_TOOL);
  const [color, setColor] = useState(INK_DEFAULT_COLOR);
  const [nibs, setNibs] = useState<Partial<Record<NotebookInkTool, Nib>>>({});
  const nib: Nib = tool === "eraser" ? { size: 0, opacity: 1 } : nibs[tool] ?? INK_TOOLS[tool];
  const pen: Pen = { tool, color, size: nib.size, opacity: nib.opacity };
  return { pen, setTool, setColor,
    setNib: (patch: Partial<Nib>) => {
      if (tool !== "eraser") setNibs(old => ({ ...old, [tool]: { size: nib.size, opacity: nib.opacity, ...patch } }));
    } };
}
export type Pens = ReturnType<typeof usePens>;
