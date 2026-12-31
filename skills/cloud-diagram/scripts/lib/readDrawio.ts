import { inflateRawSync } from "node:zlib";

import {
  type Point,
  type Rect,
  bottom,
  clipToRect,
  pointOnPath,
  right,
  union,
} from "./geometry.ts";
import { measure, wrapAnywhere } from "./text.ts";

export interface DrawnIcon {
  id: string;
  name: string;
  shapes: string[];
  rect: Rect;
  parent: string;
}

export interface DrawnText {
  id: string;
  text: string;
  rect: Rect;
  parent: string;
}

export interface DrawnGroup {
  id: string;
  name: string;
  shapes: string[];
  rect: Rect;
  parent: string;
}

export interface DrawnBox {
  id: string;
  name: string;
  rect: Rect;
  parent: string;
}

export interface DrawnLine {
  name: string;
  points: Point[] | undefined;
}

export interface Drawing {
  icons: DrawnIcon[];
  texts: DrawnText[];
  groups: DrawnGroup[];
  boxes: DrawnBox[];
  lines: DrawnLine[];
  parents: Map<string, string>;
}

interface Element {
  tag: string;
  attributes: Map<string, string>;
  children: Element[];
  text: string;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

const decode = (text: string): string =>
  text.replace(
    /&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,
    (whole, hex, decimal, name) => {
      if (typeof hex === "string")
        return String.fromCodePoint(Number.parseInt(hex, 16));
      if (typeof decimal === "string")
        return String.fromCodePoint(Number(decimal));
      return ENTITIES[String(name)] ?? whole;
    },
  );

const parseXml = (xml: string): Element => {
  const root: Element = {
    tag: "",
    attributes: new Map(),
    children: [],
    text: "",
  };
  const stack = [root];
  const pattern =
    /<!--[\s\S]*?-->|<[!?][^>]*>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  for (const [
    ,
    closing,
    tag,
    attributes = "",
    selfClosing,
    text,
  ] of xml.matchAll(pattern)) {
    const parent = stack.at(-1);
    if (!parent) break;
    if (text !== undefined) parent.text += decode(text);
    if (closing !== undefined) {
      if (parent.tag !== closing)
        throw new Error(`XML が壊れている: </${closing}>`);
      stack.pop();
    }
    if (tag === undefined) continue;
    const element: Element = {
      tag,
      attributes: new Map(),
      children: [],
      text: "",
    };
    for (const [, name = "", double, single] of attributes.matchAll(
      /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    )) {
      element.attributes.set(name, decode(double ?? single ?? ""));
    }
    parent.children.push(element);
    if (!selfClosing) stack.push(element);
  }
  if (stack.length !== 1) throw new Error("XML が途中で終わっている");
  return root;
};

const findAll = (element: Element, tag: string): Element[] =>
  element.children.flatMap((child) => [
    ...(child.tag === tag ? [child] : []),
    ...findAll(child, tag),
  ]);

const openDiagram = (content: string): Element => {
  const document = parseXml(content);
  const embedded = document.children
    .find(({ tag }) => tag === "svg")
    ?.attributes.get("content");
  if (embedded !== undefined) return openDiagram(embedded);
  const models = findAll(document, "mxGraphModel");
  const diagrams = findAll(document, "diagram");
  if (models.length > 1 || diagrams.length > 1)
    throw new Error("ページが 2 つ以上ある。1 ページずつに分ける");
  if (models[0]) return models[0];
  const compressed = diagrams[0]?.text.trim();
  if (!compressed) throw new Error("draw.io の図のデータが入っていない");
  const xml = inflateRawSync(Buffer.from(compressed, "base64")).toString(
    "utf8",
  );
  return openDiagram(decodeURIComponent(xml));
};

interface Cell {
  id: string;
  value: string;
  style: Map<string, string>;
  isVertex: boolean;
  isEdge: boolean;
  isVisible: boolean;
  isCollapsed: boolean;
  parent: string;
  source: string | undefined;
  target: string | undefined;
  geometry: Element | undefined;
}

const parseStyle = (style: string): Map<string, string> =>
  new Map(
    style
      .split(";")
      .filter(Boolean)
      .map((part): [string, string] => {
        const at = part.indexOf("=");
        return at < 0 ? [part, "1"] : [part.slice(0, at), part.slice(at + 1)];
      }),
  );

const BLOCK_EDGE = "\u0000";

const htmlToText = (html: string): string =>
  decode(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?(?:div|p|h[1-6]|ul|ol|li)(?:\s[^>]*)?>/gi, BLOCK_EDGE)
      .replace(/<[^>]*>/g, "")
      .replace(/^\0+|\0+$/g, "")
      .replace(/\0+\n\0+/g, "\n\n")
      .replace(/\n?\0+/g, "\n")
      .replaceAll("&nbsp;", " "),
  );

const plainText = (value: string, style: Map<string, string>): string =>
  style.get("html") === "1" ? htmlToText(value) : value;

const readCells = (model: Element): Map<string, Cell> => {
  const cells = new Map<string, Cell>();
  const read = (element: Element, wrapper?: Element): void => {
    const attribute = (name: string): string | undefined =>
      element.attributes.get(name);
    const id = wrapper?.attributes.get("id") ?? attribute("id") ?? "";
    const style = parseStyle(attribute("style") ?? "");
    cells.set(id, {
      id,
      value: plainText(
        wrapper?.attributes.get("label") ?? attribute("value") ?? "",
        style,
      ).trim(),
      style,
      isVertex: attribute("vertex") === "1",
      isEdge: attribute("edge") === "1",
      isCollapsed: attribute("collapsed") === "1",
      isVisible:
        (wrapper?.attributes.get("visible") ?? attribute("visible")) !== "0",
      parent: attribute("parent") ?? "",
      source: attribute("source"),
      target: attribute("target"),
      geometry: element.children.find(({ tag }) => tag === "mxGeometry"),
    });
  };
  for (const element of model.children.find(({ tag }) => tag === "root")
    ?.children ?? []) {
    if (element.tag === "mxCell") read(element);
    const inner = element.children.find(({ tag }) => tag === "mxCell");
    if (element.tag !== "mxCell" && inner) read(inner, element);
  }
  return cells;
};

const numberOf = (element: Element | undefined, name: string): number =>
  Number(element?.attributes.get(name) ?? 0);

const pointNamed = (
  geometry: Element | undefined,
  name: string,
): Point | undefined => {
  const point = geometry?.children.find(
    (child) => child.tag === "mxPoint" && child.attributes.get("as") === name,
  );
  return point && { x: numberOf(point, "x"), y: numberOf(point, "y") };
};

const centerOf = ({ x, y, width, height }: Rect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});
const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });
/** 手で置いた点は、小数の端数だけずれていることがある */
const isNear = (a: number, b: number | undefined): boolean =>
  b !== undefined && Math.abs(a - b) < 1;

const leavesOutward = (box: Rect, end: Point, next: Point): boolean => {
  const outward = [
    { touches: isNear(end.x, box.x), distance: box.x - next.x },
    { touches: isNear(end.x, right(box)), distance: next.x - right(box) },
    { touches: isNear(end.y, box.y), distance: box.y - next.y },
    { touches: isNear(end.y, bottom(box)), distance: next.y - bottom(box) },
  ].filter(({ touches }) => touches);
  return outward.length === 0 || outward.some(({ distance }) => distance >= 1);
};

const ORIGIN: Point = { x: 0, y: 0 };

/** 上にそろえた html=0 の文字は、draw.io が少し下げて描く */
const PLAIN_TEXT_DROP = 3;

const isSwimlane = ({ style }: Cell): boolean =>
  style.has("swimlane") || style.get("shape") === "swimlane";

const DEFAULT_TITLE_BAR_SIZE = 23;

const swimlaneTitleRectOf = (cell: Cell, box: Rect): Rect => {
  const barSize = Number(cell.style.get("startSize") ?? DEFAULT_TITLE_BAR_SIZE);
  if (cell.style.get("horizontal") !== "0")
    return textRectInside(cell, { ...box, height: barSize });
  const bar = { ...box, width: barSize };
  const center = centerOf(bar);
  const unrotatedBar = {
    x: center.x - bar.height / 2,
    y: center.y - bar.width / 2,
    width: bar.height,
    height: bar.width,
  };
  return rotateRect(center, -90, textRectInside(cell, unrotatedBar));
};

const textRectOf = (cell: Cell, box: Rect): Rect =>
  isSwimlane(cell) ? swimlaneTitleRectOf(cell, box) : textRectInside(cell, box);

const textRectInside = (cell: Cell, box: Rect): Rect => {
  const fontSize = Number(cell.style.get("fontSize") ?? 12);
  const isText = cell.style.has("text");
  const spacing = (side: string): number =>
    Number(cell.style.get("spacing") ?? 2) +
    Number(cell.style.get(`spacing${side}`) ?? 0);
  const isWrapped = cell.style.get("whiteSpace") === "wrap";
  const innerWidth = box.width - spacing("Left") - spacing("Right");
  const size = measure(
    isWrapped ? wrapAnywhere(cell.value, innerWidth, fontSize) : cell.value,
    fontSize,
  );
  const align = cell.style.get("align") ?? (isText ? "left" : "center");
  const verticalAlign =
    cell.style.get("verticalAlign") ?? (isText ? "top" : "middle");
  const x = {
    left: box.x + spacing("Left"),
    right: right(box) - spacing("Right") - size.width,
    center: box.x + (box.width - size.width) / 2,
  }[align];
  const y = {
    top:
      box.y +
      spacing("Top") +
      (cell.style.get("html") === "1" ? 0 : PLAIN_TEXT_DROP),
    bottom: bottom(box) - spacing("Bottom") - size.height,
    middle: box.y + (box.height - size.height) / 2,
  }[verticalAlign];
  const outside = {
    bottom: { y: bottom(box) + spacing("Top") },
    top: { y: box.y - spacing("Bottom") - size.height },
    middle: {},
  }[cell.style.get("verticalLabelPosition") ?? "middle"];
  const beside = {
    right: { x: right(box) + spacing("Left") },
    left: { x: box.x - spacing("Right") - size.width },
    center: {},
  }[cell.style.get("labelPosition") ?? "center"];
  return { x: x ?? box.x, y: y ?? box.y, ...size, ...outside, ...beside };
};

const shapesOf = ({ style }: Cell): string[] =>
  ["shape", "resIcon", "prIcon", "grIcon"].flatMap((name) => {
    const shape = style.get(name);
    return shape === undefined ? [] : [shape];
  });

const isGroup = (cell: Cell): boolean =>
  /\.group(?:Center|2)?$/.test(cell.style.get("shape") ?? "") ||
  cell.style.get("container") === "1" ||
  isSwimlane(cell);

const GENERIC_SHAPE =
  /^mxgraph\.(?:basic|flowchart|arrows2?|infographic|bpmn|bootstrap|mockup)\./;

const isIcon = (cell: Cell): boolean =>
  !isGroup(cell) &&
  !GENERIC_SHAPE.test(cell.style.get("shape") ?? "") &&
  (/^mxgraph\./.test(cell.style.get("shape") ?? "") ||
    cell.style.get("shape") === "image" ||
    cell.style.has("image"));

const isPainted = ({ style }: Cell): boolean => {
  const isUnpaintedByDefault = ["text", "group", "edgeLabel"].some((name) =>
    style.has(name),
  );
  const defaultColor = isUnpaintedByDefault ? "none" : "default";
  return ["fillColor", "strokeColor"].some(
    (name) => (style.get(name) ?? defaultColor) !== "none",
  );
};

const rotateAround = (center: Point, degrees: number, point: Point): Point => {
  const radians = (degrees * Math.PI) / 180;
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * Math.cos(radians) - dy * Math.sin(radians),
    y: center.y + dx * Math.sin(radians) + dy * Math.cos(radians),
  };
};

const rotationOf = ({ style }: Cell): number =>
  Number(style.get("rotation") ?? 0);

const rotateRect = (center: Point, degrees: number, rect: Rect): Rect => {
  const corners = [
    { x: rect.x, y: rect.y },
    { x: right(rect), y: rect.y },
    { x: rect.x, y: bottom(rect) },
    { x: right(rect), y: bottom(rect) },
  ].map((corner) => rotateAround(center, degrees, corner));
  return union(corners.map((corner) => ({ ...corner, width: 0, height: 0 })));
};

const boundsAfterRotation = (cell: Cell, box: Rect, rect: Rect): Rect => {
  const rotation = rotationOf(cell);
  return rotation === 0 ? rect : rotateRect(centerOf(box), rotation, rect);
};

export const readDrawio = (content: string): Drawing => {
  const cells = readCells(openDiagram(content));
  const boxes = new Map<string, Rect>();
  const paths = new Map<string, Point[] | undefined>();

  const originOf = (id: string): Point => {
    const cell = cells.get(id);
    return cell?.isVertex ? boxOf(cell) : ORIGIN;
  };

  const boxOf = (cell: Cell): Rect => {
    const known = boxes.get(cell.id);
    if (known) return known;
    const { geometry } = cell;
    const size = {
      width: numberOf(geometry, "width"),
      height: numberOf(geometry, "height"),
    };
    const position = { x: numberOf(geometry, "x"), y: numberOf(geometry, "y") };
    const offset = pointNamed(geometry, "offset") ?? ORIGIN;
    const parent = cells.get(cell.parent);
    let corner = add(originOf(cell.parent), position);
    if (parent?.isEdge) {
      corner = add(
        pointOnPath(pathOf(parent) ?? [], position.x, position.y),
        offset,
      );
    } else if (
      parent?.isVertex &&
      geometry?.attributes.get("relative") === "1"
    ) {
      const outer = boxOf(parent);
      corner = add(
        {
          x: outer.x + outer.width * position.x,
          y: outer.y + outer.height * position.y,
        },
        offset,
      );
    }
    const box = { ...corner, ...size };
    boxes.set(cell.id, box);
    return box;
  };

  const visibleBoxOf = (cell: Cell): Rect =>
    boundsAfterRotation(cell, boxOf(cell), boxOf(cell));

  const anchorOf = (
    edge: Cell,
    cell: Cell,
    prefix: "exit" | "entry",
    box: Rect,
  ): Point | undefined => {
    const x = edge.style.get(`${prefix}X`);
    const y = edge.style.get(`${prefix}Y`);
    if (x === undefined || y === undefined || x === "" || y === "")
      return undefined;
    const anchor = {
      x:
        box.x +
        box.width * Number(x) +
        Number(edge.style.get(`${prefix}Dx`) ?? 0),
      y:
        box.y +
        box.height * Number(y) +
        Number(edge.style.get(`${prefix}Dy`) ?? 0),
    };
    const rotation = rotationOf(cell);
    return rotation === 0
      ? anchor
      : rotateAround(centerOf(box), rotation, anchor);
  };

  const guessAnchorToward = (box: Rect, toward: Point): Point | undefined => {
    if (toward.y > box.y && toward.y < bottom(box)) {
      return { x: toward.x < box.x ? box.x : right(box), y: toward.y };
    }
    if (toward.x > box.x && toward.x < right(box)) {
      return { x: toward.x, y: toward.y < box.y ? box.y : bottom(box) };
    }
    return undefined;
  };

  const pointOnBorderToward = (box: Rect, toward: Point): Point | undefined => {
    const center = centerOf(box);
    const clipped = clipToRect({ from: center, to: toward }, box);
    if (!clipped) return undefined;
    return {
      x: center.x + (toward.x - center.x) * clipped.end,
      y: center.y + (toward.y - center.y) * clipped.end,
    };
  };

  const tracePath = (edge: Cell): Point[] | undefined => {
    const origin = originOf(edge.parent);
    const bends = (edge.geometry?.children ?? [])
      .filter(
        ({ tag, attributes }) =>
          tag === "Array" && attributes.get("as") === "points",
      )
      .flatMap(({ children }) => children)
      .map((point) =>
        add(origin, { x: numberOf(point, "x"), y: numberOf(point, "y") }),
      );
    const end = (
      id: string | undefined,
      prefix: "exit" | "entry",
      name: string,
    ): { box: Rect | undefined; point: Point | undefined } => {
      const cell = id === undefined ? undefined : cells.get(id);
      if (cell)
        return {
          box: visibleBoxOf(cell),
          point: anchorOf(edge, cell, prefix, boxOf(cell)),
        };
      const free = pointNamed(edge.geometry, name);
      return { box: undefined, point: free && add(origin, free) };
    };
    const style = edge.style.get("edgeStyle") ?? "none";
    const guessAnchor =
      style === "none" ? pointOnBorderToward : guessAnchorToward;
    const from = end(edge.source, "exit", "sourcePoint");
    const to = end(edge.target, "entry", "targetPoint");
    const towardFrom = bends[0] ?? to.point ?? (to.box && centerOf(to.box));
    const towardTo =
      bends.at(-1) ?? from.point ?? (from.box && centerOf(from.box));
    const start =
      from.point ??
      (from.box && towardFrom && guessAnchor(from.box, towardFrom));
    const finish =
      to.point ?? (to.box && towardTo && guessAnchor(to.box, towardTo));
    if (!start || !finish) return undefined;

    const points = [start, ...bends, finish];
    const isStraight = points
      .slice(1)
      .every(
        (point, index) =>
          isNear(point.x, points[index]?.x) ||
          isNear(point.y, points[index]?.y),
      );
    const leavesBoxes =
      (!from.box || leavesOutward(from.box, start, points[1] ?? finish)) &&
      (!to.box || leavesOutward(to.box, finish, points.at(-2) ?? start));
    // 直角に曲げる線で点が足りないと、残りの曲がり方は draw.io が決めるので、ここでは分からない
    return style === "none" || (isStraight && leavesBoxes) ? points : undefined;
  };

  const pathOf = (edge: Cell): Point[] | undefined => {
    if (!paths.has(edge.id)) paths.set(edge.id, tracePath(edge));
    return paths.get(edge.id);
  };

  const isOnUnknownPath = (cell: Cell): boolean => {
    const parent = cells.get(cell.parent);
    return parent?.isEdge === true && !pathOf(parent);
  };

  const isShown = (cell: Cell): boolean => {
    const parent = cells.get(cell.parent);
    if (!cell.isVisible) return false;
    return !parent || (!parent.isCollapsed && isShown(parent));
  };
  const all = [...cells.values()].filter(isShown);
  const vertices = all.filter((cell) => cell.isVertex);
  const nameOf = (id: string | undefined): string => {
    const cell = id === undefined ? undefined : cells.get(id);
    const child = vertices.find(
      ({ parent, value }) => parent === id && value !== "",
    );
    return (cell?.value || child?.value || id || "?").replaceAll("\n", " ");
  };

  const edgeValueRect = (edge: Cell): Rect | undefined => {
    const path = pathOf(edge);
    if (!path) return undefined;
    const middle = add(
      pointOnPath(
        path,
        numberOf(edge.geometry, "x"),
        numberOf(edge.geometry, "y"),
      ),
      pointNamed(edge.geometry, "offset") ?? ORIGIN,
    );
    const size = measure(edge.value, Number(edge.style.get("fontSize") ?? 11));
    return {
      x: middle.x - size.width / 2,
      y: middle.y - size.height / 2,
      ...size,
    };
  };

  return {
    icons: vertices.filter(isIcon).map((cell) => ({
      id: cell.id,
      name: nameOf(cell.id),
      shapes: shapesOf(cell),
      rect: visibleBoxOf(cell),
      parent: cell.parent,
    })),
    groups: vertices.filter(isGroup).map((cell) => ({
      id: cell.id,
      name: nameOf(cell.id),
      shapes: shapesOf(cell),
      rect: visibleBoxOf(cell),
      parent: cell.parent,
    })),
    boxes: vertices
      .filter(
        (cell) =>
          !isIcon(cell) &&
          !isGroup(cell) &&
          isPainted(cell) &&
          !isOnUnknownPath(cell),
      )
      .map((cell) => ({
        id: cell.id,
        name: nameOf(cell.id),
        rect: visibleBoxOf(cell),
        parent: cell.parent,
      })),
    texts: all.flatMap((cell) => {
      if (cell.value === "" || isOnUnknownPath(cell)) return [];
      const rect = cell.isEdge
        ? edgeValueRect(cell)
        : cell.isVertex &&
          boundsAfterRotation(cell, boxOf(cell), textRectOf(cell, boxOf(cell)));
      return rect
        ? [{ id: cell.id, text: cell.value, rect, parent: cell.parent }]
        : [];
    }),
    lines: all
      .filter((cell) => cell.isEdge)
      .map((cell) => ({
        name:
          cell.source === undefined && cell.target === undefined
            ? cell.id
            : `${nameOf(cell.source)} → ${nameOf(cell.target)}`,
        points: pathOf(cell),
      })),
    parents: new Map(
      all.filter(({ isEdge }) => !isEdge).map(({ id, parent }) => [id, parent]),
    ),
  };
};
