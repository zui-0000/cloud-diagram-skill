import type { Cloud } from "../../providers/cloud.ts";
import { type Rect, right, union } from "../geometry.ts";
import { layOut } from "../layout/layOut.ts";
import { FONT_SIZE } from "../layout/sizes.ts";
import type { Layout } from "../layout/types.ts";
import { type RoutedFlow, routeFlows } from "../route/routeFlows.ts";
import type { DiagramSpec } from "../spec/types.ts";
import { measure } from "../text.ts";
import { escapeXml, vertex } from "./cells.ts";
import { INK, QUIET, TEXT, textStyle } from "./styles.ts";
import { writeFlow } from "./writeFlow.ts";
import { writeGroups } from "./writeGroups.ts";
import { writeNodes } from "./writeNodes.ts";
import { writeSteps } from "./writeSteps.ts";

const MARGIN = 32;
const HEADER_GAP = 28;
const STEPS_GAP = 48;
const TITLE_SIZE = 22;
const SUMMARY_SIZE = 14;

const boundsOf = (layout: Layout, flows: RoutedFlow[]): Rect =>
  union([
    layout.bounds,
    ...flows.flatMap(({ points, label }) => [
      ...points.map((point) => ({ ...point, width: 0, height: 0 })),
      ...(label ? [label] : []),
    ]),
  ]);

const writeHeader = (
  { title, summary }: DiagramSpec,
  { x, y }: Rect,
): { cells: string[]; rects: Rect[] } => {
  const summarySize = measure(summary, SUMMARY_SIZE);
  const summaryRect = {
    x,
    y: y - HEADER_GAP - summarySize.height,
    ...summarySize,
  };
  const titleSize = measure(title, TITLE_SIZE);
  const titleRect = {
    x,
    y: summaryRect.y - 6 - titleSize.height,
    ...titleSize,
  };
  return {
    cells: [
      vertex(
        "title",
        title,
        textStyle(TITLE_SIZE, INK, "fontStyle=1;"),
        titleRect,
      ),
      vertex("summary", summary, textStyle(SUMMARY_SIZE, QUIET), summaryRect),
    ],
    rects: [summaryRect, titleRect],
  };
};

const writeNotes = ({ notes }: Layout): string[] =>
  notes.map(({ text, rect }, index) =>
    vertex(
      `note-${index + 1}`,
      text,
      `rounded=1;arcSize=8;${TEXT}fillColor=#FFF2CC;strokeColor=#D6B656;fontColor=${INK};fontSize=${FONT_SIZE};align=center;verticalAlign=middle;`,
      rect,
    ),
  );

/** SVG では背景の色の指定が捨てられて透明になるので、白い四角を敷く */
const writeBackground = ({ x, y, width, height }: Rect): string =>
  vertex(
    "background",
    "",
    "rounded=0;fillColor=#FFFFFF;strokeColor=none;movable=0;resizable=0;connectable=0;deletable=0;editable=0;",
    {
      x: x - MARGIN,
      y: y - MARGIN,
      width: Math.ceil(width + MARGIN * 2),
      height: Math.ceil(height + MARGIN * 2),
    },
  );

export const writeDrawio = (spec: DiagramSpec, cloud: Cloud): string => {
  const layout = layOut(spec, cloud);
  const flows = routeFlows(layout, spec.flows);
  const drawing = boundsOf(layout, flows);
  const header = writeHeader(spec, drawing);
  const steps = writeSteps(spec.steps, {
    x: right(drawing) + STEPS_GAP,
    y: drawing.y,
  });
  const cells = [
    writeBackground(union([drawing, ...header.rects, ...steps.rects])),
    ...header.cells,
    ...writeGroups(layout),
    ...flows.flatMap((flow, index) => writeFlow(flow, layout, index)),
    ...writeNodes(layout, spec.groups),
    ...writeNotes(layout),
    ...steps.cells,
  ];
  return `<mxfile><diagram id="diagram" name="${escapeXml(spec.title)}"><mxGraphModel background="#FFFFFF" grid="1" gridSize="10" page="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>\n${cells.join("\n")}\n</root></mxGraphModel></diagram></mxfile>\n`;
};
