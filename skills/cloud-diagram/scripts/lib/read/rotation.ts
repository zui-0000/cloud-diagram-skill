import {
  type Point,
  type Rect,
  bottom,
  centerOf,
  right,
  union,
} from "../geometry.ts";
import type { Cell } from "./cells.ts";

export const rotateAround = (
  center: Point,
  degrees: number,
  point: Point,
): Point => {
  const radians = (degrees * Math.PI) / 180;
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * Math.cos(radians) - dy * Math.sin(radians),
    y: center.y + dx * Math.sin(radians) + dy * Math.cos(radians),
  };
};

export const rotationOf = ({ style }: Cell): number =>
  Number(style.get("rotation") ?? 0);

export const rotateRect = (
  center: Point,
  degrees: number,
  rect: Rect,
): Rect => {
  const corners = [
    { x: rect.x, y: rect.y },
    { x: right(rect), y: rect.y },
    { x: rect.x, y: bottom(rect) },
    { x: right(rect), y: bottom(rect) },
  ].map((corner) => rotateAround(center, degrees, corner));
  return union(corners.map((corner) => ({ ...corner, width: 0, height: 0 })));
};

export const boundsAfterRotation = (
  cell: Cell,
  box: Rect,
  rect: Rect,
): Rect => {
  const rotation = rotationOf(cell);
  return rotation === 0 ? rect : rotateRect(centerOf(box), rotation, rect);
};
