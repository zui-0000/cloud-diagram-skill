import type { Point } from "../geometry.ts";
import { type Element, decode } from "./xml.ts";

export interface Cell {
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

export const readCells = (model: Element): Map<string, Cell> => {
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

export const numberOf = (element: Element | undefined, name: string): number =>
  Number(element?.attributes.get(name) ?? 0);

export const pointNamed = (
  geometry: Element | undefined,
  name: string,
): Point | undefined => {
  const point = geometry?.children.find(
    (child) => child.tag === "mxPoint" && child.attributes.get("as") === name,
  );
  return point && { x: numberOf(point, "x"), y: numberOf(point, "y") };
};
