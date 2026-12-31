import { type Point, type Rect, bottom, pointOnPath } from "../geometry.ts";
import { FONT_SIZE, STEP_GAP, STEP_SIZE } from "../layout/sizes.ts";
import type { Layout } from "../layout/types.ts";
import type { PlacedLabel } from "../route/placeLabels.ts";
import type { Port } from "../route/ports.ts";
import type { RoutedFlow } from "../route/routeFlows.ts";
import { measure } from "../text.ts";
import { escapeXml } from "./cells.ts";
import {
  ARROW,
  INK,
  LINE_STYLE,
  QUIET,
  STEP_STYLE,
  textStyle,
} from "./styles.ts";

const anchorStyle = (
  prefix: "exit" | "entry",
  port: Port,
  icon: Rect,
): string => {
  const { side, offsetFromCenter, lineEnd } = port;
  const along = 0.5 + offsetFromCenter / icon.width;
  const [x, y] = {
    right: [1, along],
    left: [0, along],
    top: [along, 0],
    bottom: [along, 1],
  }[side];
  const down = side === "bottom" ? lineEnd.y - bottom(icon) : 0;
  return `${prefix}X=${x};${prefix}Y=${y};${prefix}Dx=0;${prefix}Dy=${down};${prefix}Perimeter=0;`;
};

const writeLine = (id: string, flow: RoutedFlow, layout: Layout): string => {
  const { spec, from, to, points } = flow;
  const iconOf = (nodeId: string): Rect =>
    layout.nodes.find((node) => node.spec.id === nodeId)?.icon ?? {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    };
  const style = `edgeStyle=none;rounded=0;html=0;${LINE_STYLE[spec.kind]}${ARROW}${anchorStyle("exit", from, iconOf(spec.from))}${anchorStyle("entry", to, iconOf(spec.to))}`;
  const bends = points
    .slice(1, -1)
    .map(({ x, y }) => `<mxPoint x="${x}" y="${y}"/>`)
    .join("");
  return `<mxCell id="${id}" value="" style="${style}" edge="1" parent="1" source="node-${escapeXml(spec.from)}" target="node-${escapeXml(spec.to)}"><mxGeometry relative="1" as="geometry"><Array as="points">${bends}</Array></mxGeometry></mxCell>`;
};

/** 線を親にして、線を動かしたときに番号と文字が付いてくるようにする */
const writeOnLine = (
  lineId: string,
  name: string,
  value: string,
  style: string,
  rect: Rect,
  middle: Point,
): string =>
  `<mxCell id="${lineId}-${name}" value="${escapeXml(value)}" style="${escapeXml(style)}" vertex="1" connectable="0" parent="${lineId}"><mxGeometry relative="1" width="${rect.width}" height="${rect.height}" as="geometry"><mxPoint x="${rect.x - middle.x}" y="${rect.y - middle.y}" as="offset"/></mxGeometry></mxCell>`;

const writeLabel = (
  id: string,
  { spec, points }: RoutedFlow,
  label: PlacedLabel,
): string[] => {
  const middle = pointOnPath(points);
  const cells: string[] = [];
  let { x } = label;
  if (spec.step !== undefined) {
    const y = label.y + (label.height - STEP_SIZE) / 2;
    const circle = { x, y, width: STEP_SIZE, height: STEP_SIZE };
    cells.push(
      writeOnLine(id, "step", String(spec.step), STEP_STYLE, circle, middle),
    );
    x += STEP_SIZE + STEP_GAP;
  }
  if (spec.label !== undefined) {
    const size = measure(spec.label, FONT_SIZE);
    const y = label.y + (label.height - size.height) / 2;
    const style = textStyle(FONT_SIZE, spec.kind === "main" ? INK : QUIET);
    cells.push(
      writeOnLine(id, "label", spec.label, style, { x, y, ...size }, middle),
    );
  }
  return cells;
};

export const writeFlow = (
  flow: RoutedFlow,
  layout: Layout,
  index: number,
): string[] => {
  const id = `flow-${index + 1}`;
  return [
    writeLine(id, flow, layout),
    ...(flow.label ? writeLabel(id, flow, flow.label) : []),
  ];
};
