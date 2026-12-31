import type { Cell } from "./cells.ts";

export const isSwimlane = ({ style }: Cell): boolean =>
  style.has("swimlane") || style.get("shape") === "swimlane";

export const shapesOf = ({ style }: Cell): string[] =>
  ["shape", "resIcon", "prIcon", "grIcon"].flatMap((name) => {
    const shape = style.get(name);
    return shape === undefined ? [] : [shape];
  });

export const isGroup = (cell: Cell): boolean =>
  /\.group(?:Center|2)?$/.test(cell.style.get("shape") ?? "") ||
  cell.style.get("container") === "1" ||
  isSwimlane(cell);

const GENERIC_SHAPE =
  /^mxgraph\.(?:basic|flowchart|arrows2?|infographic|bpmn|bootstrap|mockup)\./;

export const isIcon = (cell: Cell): boolean =>
  !isGroup(cell) &&
  !GENERIC_SHAPE.test(cell.style.get("shape") ?? "") &&
  (/^mxgraph\./.test(cell.style.get("shape") ?? "") ||
    cell.style.get("shape") === "image" ||
    cell.style.has("image"));

export const isPainted = ({ style }: Cell): boolean => {
  const isUnpaintedByDefault = ["text", "group", "edgeLabel"].some((name) =>
    style.has(name),
  );
  const defaultColor = isUnpaintedByDefault ? "none" : "default";
  return ["fillColor", "strokeColor"].some(
    (name) => (style.get(name) ?? defaultColor) !== "none",
  );
};
