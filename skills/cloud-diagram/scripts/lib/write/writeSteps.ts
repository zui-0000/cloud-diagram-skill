import { type Point, type Rect, bottom, right } from "../geometry.ts";
import { FONT_SIZE, STEP_SIZE } from "../layout/sizes.ts";
import { measure, wrap } from "../text.ts";
import { vertex } from "./cells.ts";
import { INK, STEP_STYLE, textStyle } from "./styles.ts";

const TEXT_WIDTH = 270;
const HEADING_SIZE = 14;
const GAP = 12;

interface Drawn {
  cells: string[];
  rects: Rect[];
}

const writeText = (
  id: string,
  text: string,
  at: Point,
): { cell: string; rect: Rect } => {
  const rect = { ...at, ...measure(text, FONT_SIZE) };
  return { cell: vertex(id, text, textStyle(FONT_SIZE, INK), rect), rect };
};

const writeHeading = (
  id: string,
  text: string,
  at: Point,
): { cell: string; rect: Rect } => {
  const rect = { ...at, ...measure(text, HEADING_SIZE) };
  const style = textStyle(HEADING_SIZE, INK, "fontStyle=1;");
  return { cell: vertex(id, text, style, rect), rect };
};

/** 図の右に置く、番号の説明 */
export const writeSteps = (steps: string[], at: Point): Drawn => {
  if (steps.length === 0) return { cells: [], rects: [] };
  const heading = writeHeading("steps-title", "流れ", at);
  const cells = [heading.cell];
  const rects = [heading.rect];
  let y = bottom(heading.rect) + GAP;
  for (const [index, step] of steps.entries()) {
    const id = `step-${index + 1}`;
    const circle = { x: at.x, y, width: STEP_SIZE, height: STEP_SIZE };
    const text = writeText(`${id}-text`, wrap(step, TEXT_WIDTH, FONT_SIZE), {
      x: right(circle) + 10,
      y: y + (STEP_SIZE - measure("1", FONT_SIZE).height) / 2,
    });
    cells.push(vertex(id, String(index + 1), STEP_STYLE, circle), text.cell);
    rects.push(circle, text.rect);
    y = Math.max(bottom(circle), bottom(text.rect)) + GAP;
  }
  return { cells, rects };
};
