import type { Cloud } from "../providers/cloud.ts";
import {
  type Point,
  type Rect,
  bottom,
  pointOnPath,
  right,
  union,
} from "./geometry.ts";
import {
  FONT_SIZE,
  type Layout,
  STEP_FONT_SIZE,
  STEP_GAP,
  STEP_SIZE,
  layOut,
} from "./layout.ts";
import { type Port, type RoutedFlow, routeFlows } from "./route.ts";
import type { DiagramSpec, FlowSpec } from "./spec.ts";
import { FONT_FAMILY, measure, wrap } from "./text.ts";

const INK = "#232F3E";
const QUIET = "#5A6C86";
const MARGIN = 32;
const HEADER_GAP = 28;
const PANEL_GAP = 48;
const PANEL_TEXT_WIDTH = 270;
const TITLE_SIZE = 22;
const SUMMARY_SIZE = 14;
const LEGEND_LINE = 44;

const escapeXml = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("\n", "&#10;");

const geometry = ({ x, y, width, height }: Rect): string =>
  `<mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/>`;

const vertex = (
  id: string,
  value: string,
  style: string,
  rect: Rect,
  parent = "1",
): string =>
  `<mxCell id="${escapeXml(id)}" value="${escapeXml(value)}" style="${escapeXml(style)}" vertex="1" parent="${escapeXml(parent)}">${geometry(rect)}</mxCell>`;

// html=0 にすると、書き出した SVG の文字が、どのアプリでも出るふつうの文字になる
const TEXT = `html=0;fontFamily=${FONT_FAMILY};spacing=0;`;
const textStyle = (size: number, color: string, more = ""): string =>
  `text;${TEXT}strokeColor=none;fillColor=none;align=left;verticalAlign=middle;fontSize=${size};fontColor=${color};${more}`;
const STEP_STYLE = `ellipse;aspect=fixed;${TEXT}fillColor=#000000;strokeColor=none;fontColor=#FFFFFF;fontStyle=1;fontSize=${STEP_FONT_SIZE};align=center;verticalAlign=middle;`;

const LINE_STYLE: Record<FlowSpec["kind"], string> = {
  main: `strokeColor=${INK};strokeWidth=2;`,
  sub: "strokeColor=#8A97A8;strokeWidth=1.25;dashed=1;",
};
const ARROW = "endArrow=block;endFill=1;endSize=5;";

const relativeTo = (rect: Rect, origin: Point): Rect => ({
  ...rect,
  x: rect.x - origin.x,
  y: rect.y - origin.y,
});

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

const writeNodes = (
  layout: Layout,
  origins: Map<string, { id: string; at: Point }>,
): string[] =>
  layout.nodes.flatMap(
    ({ spec, iconStyle, icon, name, nameRect, role, roleRect }) => {
      const parent = origins.get(spec.id) ?? { id: "1", at: { x: 0, y: 0 } };
      const style = `sketch=0;outlineConnect=0;aspect=fixed;${iconStyle.style}`;
      const id = `node-${spec.id}`;
      return [
        vertex(id, "", style, relativeTo(icon, parent.at), parent.id),
        vertex(
          `name-${spec.id}`,
          name,
          textStyle(FONT_SIZE, INK, "align=center;fontStyle=1;"),
          relativeTo(nameRect, icon),
          id,
        ),
        ...(roleRect
          ? [
              vertex(
                `role-${spec.id}`,
                role,
                textStyle(FONT_SIZE, QUIET, "align=center;"),
                relativeTo(roleRect, icon),
                id,
              ),
            ]
          : []),
      ];
    },
  );

const writeGroups = (
  layout: Layout,
): { cells: string[]; origins: Map<string, Point> } => {
  const origins = new Map(
    layout.groups.map(({ id, rect }) => [id, { x: rect.x, y: rect.y }]),
  );
  const cells = layout.groups.map(({ id, parent, label, style, rect, title }) =>
    vertex(
      `group-${id}`,
      label,
      `${style}${TEXT}container=1;collapsible=0;recursiveResize=0;outlineConnect=0;pointerEvents=0;align=left;verticalAlign=top;spacingLeft=${title.x - rect.x};spacingTop=5;fontSize=${FONT_SIZE};fontStyle=1;`,
      relativeTo(rect, (parent && origins.get(parent)) || { x: 0, y: 0 }),
      parent ? `group-${parent}` : "1",
    ),
  );
  return { cells, origins };
};

const writeFlow = (
  flow: RoutedFlow,
  layout: Layout,
  index: number,
): string[] => {
  const { spec, from, to, points, label } = flow;
  const iconOf = (id: string): Rect =>
    layout.nodes.find((node) => node.spec.id === id)?.icon ?? {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    };
  const id = `flow-${index + 1}`;
  const style = `edgeStyle=none;rounded=0;html=0;${LINE_STYLE[spec.kind]}${ARROW}${anchorStyle("exit", from, iconOf(spec.from))}${anchorStyle("entry", to, iconOf(spec.to))}`;
  const bends = points
    .slice(1, -1)
    .map(({ x, y }) => `<mxPoint x="${x}" y="${y}"/>`)
    .join("");
  const cells = [
    `<mxCell id="${id}" value="" style="${style}" edge="1" parent="1" source="node-${escapeXml(spec.from)}" target="node-${escapeXml(spec.to)}"><mxGeometry relative="1" as="geometry"><Array as="points">${bends}</Array></mxGeometry></mxCell>`,
  ];
  if (!label) return cells;

  const middle = pointOnPath(points);
  const onLine = (
    name: string,
    value: string,
    childStyle: string,
    rect: Rect,
  ): string =>
    `<mxCell id="${id}-${name}" value="${escapeXml(value)}" style="${escapeXml(childStyle)}" vertex="1" connectable="0" parent="${id}"><mxGeometry relative="1" width="${rect.width}" height="${rect.height}" as="geometry"><mxPoint x="${rect.x - middle.x}" y="${rect.y - middle.y}" as="offset"/></mxGeometry></mxCell>`;
  const hasStep = spec.step !== undefined;
  if (hasStep) {
    cells.push(
      onLine("step", String(spec.step), STEP_STYLE, {
        x: label.x,
        y: label.y + (label.height - STEP_SIZE) / 2,
        width: STEP_SIZE,
        height: STEP_SIZE,
      }),
    );
  }
  if (spec.label !== undefined) {
    const size = measure(spec.label, FONT_SIZE);
    cells.push(
      onLine(
        "label",
        spec.label,
        textStyle(FONT_SIZE, spec.kind === "main" ? INK : QUIET),
        {
          x: label.x + (hasStep ? STEP_SIZE + STEP_GAP : 0),
          y: label.y + (label.height - size.height) / 2,
          ...size,
        },
      ),
    );
  }
  return cells;
};

const writePanel = (
  spec: DiagramSpec,
  at: Point,
): { cells: string[]; rects: Rect[] } => {
  const cells: string[] = [];
  const rects: Rect[] = [];
  let y = at.y;
  const addText = (
    id: string,
    text: string,
    size: number,
    x: number,
    more = "",
  ): Rect => {
    const rect = { x, y, ...measure(text, size) };
    cells.push(vertex(id, text, textStyle(size, INK, more), rect));
    rects.push(rect);
    return rect;
  };
  if (spec.steps.length > 0) {
    y = bottom(addText("steps-title", "流れ", 14, at.x, "fontStyle=1;")) + 12;
    for (const [index, step] of spec.steps.entries()) {
      const circle = { x: at.x, y, width: STEP_SIZE, height: STEP_SIZE };
      cells.push(
        vertex(`step-${index + 1}`, String(index + 1), STEP_STYLE, circle),
      );
      rects.push(circle);
      y += (STEP_SIZE - measure("1", FONT_SIZE).height) / 2;
      const text = wrap(step, PANEL_TEXT_WIDTH, FONT_SIZE);
      const rect = addText(
        `step-${index + 1}-text`,
        text,
        FONT_SIZE,
        right(circle) + 10,
      );
      y = Math.max(bottom(circle), bottom(rect)) + 12;
    }
    y += 12;
  }
  const kinds = new Set(spec.flows.map((flow) => flow.kind));
  if (kinds.has("sub")) {
    y =
      bottom(addText("legend-title", "線の見方", 14, at.x, "fontStyle=1;")) +
      12;
    for (const [kind, text] of [
      ["main", "主な流れ"],
      ["sub", spec.subLabel],
    ] as const) {
      if (!kinds.has(kind)) continue;
      const rect = addText(
        `legend-${kind}-text`,
        text,
        FONT_SIZE,
        at.x + LEGEND_LINE + 12,
      );
      const middle = rect.y + rect.height / 2;
      cells.push(
        `<mxCell id="legend-${kind}" value="" style="edgeStyle=none;html=0;${LINE_STYLE[kind]}${ARROW}" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="${at.x}" y="${middle}" as="sourcePoint"/><mxPoint x="${at.x + LEGEND_LINE}" y="${middle}" as="targetPoint"/></mxGeometry></mxCell>`,
      );
      y = bottom(rect) + 8;
    }
  }
  return { cells, rects };
};

export const writeDrawio = (spec: DiagramSpec, cloud: Cloud): string => {
  const layout = layOut(spec, cloud);
  const flows = routeFlows(layout, spec.flows);

  const { cells: groupCells, origins } = writeGroups(layout);
  const parents = new Map(
    spec.groups.flatMap((group) =>
      group.contains.map(
        (child) =>
          [
            child,
            {
              id: `group-${group.id}`,
              at: origins.get(group.id) ?? { x: 0, y: 0 },
            },
          ] as const,
      ),
    ),
  );
  const routed = flows.flatMap(({ points }) =>
    points.map((point) => ({ ...point, width: 0, height: 0 })),
  );
  const labels = flows.flatMap(({ label }) => (label ? [label] : []));
  const drawing = union([layout.bounds, ...routed, ...labels]);

  const summary = measure(spec.summary, SUMMARY_SIZE);
  const title = measure(spec.title, TITLE_SIZE);
  const summaryRect = {
    x: drawing.x,
    y: drawing.y - HEADER_GAP - summary.height,
    ...summary,
  };
  const titleRect = {
    x: drawing.x,
    y: summaryRect.y - 6 - title.height,
    ...title,
  };
  const panel = writePanel(spec, {
    x: right(drawing) + PANEL_GAP,
    y: drawing.y,
  });

  const notes = layout.notes.map(({ text, rect }, index) =>
    vertex(
      `note-${index + 1}`,
      text,
      `rounded=1;arcSize=8;${TEXT}fillColor=#FFF2CC;strokeColor=#D6B656;fontColor=${INK};fontSize=${FONT_SIZE};align=center;verticalAlign=middle;`,
      rect,
    ),
  );
  const everything = union([drawing, summaryRect, titleRect, ...panel.rects]);
  // SVG では背景の色の指定が捨てられて透明になるので、白い四角を敷く
  const background = {
    x: everything.x - MARGIN,
    y: everything.y - MARGIN,
    width: Math.ceil(everything.width + MARGIN * 2),
    height: Math.ceil(everything.height + MARGIN * 2),
  };
  const cells = [
    vertex(
      "background",
      "",
      "rounded=0;fillColor=#FFFFFF;strokeColor=none;movable=0;resizable=0;connectable=0;deletable=0;editable=0;",
      background,
    ),
    vertex(
      "title",
      spec.title,
      textStyle(TITLE_SIZE, INK, "fontStyle=1;"),
      titleRect,
    ),
    vertex(
      "summary",
      spec.summary,
      textStyle(SUMMARY_SIZE, QUIET),
      summaryRect,
    ),
    ...groupCells,
    ...flows.flatMap((flow, index) => writeFlow(flow, layout, index)),
    ...writeNodes(layout, parents),
    ...notes,
    ...panel.cells,
  ];
  return `<mxfile><diagram id="diagram" name="${escapeXml(spec.title)}"><mxGraphModel background="#FFFFFF" grid="1" gridSize="10" page="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>\n${cells.join("\n")}\n</root></mxGraphModel></diagram></mxfile>\n`;
};
