import {
  type Point,
  type Rect,
  bottom,
  centerOf,
  clipToRect,
  right,
} from "../geometry.ts";
import type { Cell } from "./cells.ts";
import { rotateAround, rotationOf } from "./rotation.ts";

export const anchorOf = (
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

export const guessAnchorToward = (
  box: Rect,
  toward: Point,
): Point | undefined => {
  if (toward.y > box.y && toward.y < bottom(box)) {
    return { x: toward.x < box.x ? box.x : right(box), y: toward.y };
  }
  if (toward.x > box.x && toward.x < right(box)) {
    return { x: toward.x, y: toward.y < box.y ? box.y : bottom(box) };
  }
  return undefined;
};

export const pointOnBorderToward = (
  box: Rect,
  toward: Point,
): Point | undefined => {
  const center = centerOf(box);
  const clipped = clipToRect({ from: center, to: toward }, box);
  if (!clipped) return undefined;
  return {
    x: center.x + (toward.x - center.x) * clipped.end,
    y: center.y + (toward.y - center.y) * clipped.end,
  };
};
