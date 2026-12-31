import { type Point, type Rect, bottom, right } from "../geometry.ts";
import { FONT_SIZE, STEP_SIZE } from "../layout/sizes.ts";
import type { DiagramSpec } from "../spec/types.ts";
import { measure, wrap } from "../text.ts";
import { vertex } from "./cells.ts";
import { ARROW, INK, LINE_STYLE, STEP_STYLE, textStyle } from "./styles.ts";

const TEXT_WIDTH = 270;
const LEGEND_LINE = 44;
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

const writeSteps = (steps: string[], at: Point): Drawn => {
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

const writeLegend = ({ flows, subLabel }: DiagramSpec, at: Point): Drawn => {
  const heading = writeHeading("legend-title", "線の見方", at);
  const cells = [heading.cell];
  const rects = [heading.rect];
  const kinds = new Set(flows.map((flow) => flow.kind));
  let y = bottom(heading.rect) + GAP;
  for (const [kind, label] of [
    ["main", "主な流れ"],
    ["sub", subLabel],
  ] as const) {
    if (!kinds.has(kind)) continue;
    const text = writeText(`legend-${kind}-text`, label, {
      x: at.x + LEGEND_LINE + GAP,
      y,
    });
    const middle = text.rect.y + text.rect.height / 2;
    cells.push(
      text.cell,
      `<mxCell id="legend-${kind}" value="" style="edgeStyle=none;html=0;${LINE_STYLE[kind]}${ARROW}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="${at.x}" y="${middle}" as="sourcePoint"/><mxPoint x="${at.x + LEGEND_LINE}" y="${middle}" as="targetPoint"/></mxGeometry></mxCell>`,
    );
    rects.push(text.rect);
    y = bottom(text.rect) + 8;
  }
  return { cells, rects };
};

/** 図の右に置く、番号の説明と線の見方 */
export const writePanel = (spec: DiagramSpec, at: Point): Drawn => {
  const steps =
    spec.steps.length > 0
      ? writeSteps(spec.steps, at)
      : { cells: [], rects: [] };
  if (!spec.flows.some(({ kind }) => kind === "sub")) return steps;
  const lastRect = steps.rects.at(-1);
  const legend = writeLegend(spec, {
    x: at.x,
    y: lastRect ? Math.max(...steps.rects.map(bottom)) + GAP + GAP : at.y,
  });
  return {
    cells: [...steps.cells, ...legend.cells],
    rects: [...steps.rects, ...legend.rects],
  };
};
