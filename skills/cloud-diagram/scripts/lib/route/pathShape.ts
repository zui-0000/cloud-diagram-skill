import type { Point, Segment } from "../geometry.ts";

const isInHalfOpenRange = (value: number, a: number, b: number): boolean =>
  value >= Math.min(a, b) && value < Math.max(a, b);

export const crossingCount = (segment: Segment, lines: Segment[]): number =>
  lines.filter((line) => {
    const isHorizontal = segment.from.y === segment.to.y;
    const lineIsHorizontal = line.from.y === line.to.y;
    if (isHorizontal === lineIsHorizontal) return false;
    const [along, across] = isHorizontal
      ? (["x", "y"] as const)
      : (["y", "x"] as const);
    const level = segment.from[across];
    return (
      isInHalfOpenRange(
        line.from[along],
        segment.from[along],
        segment.to[along],
      ) &&
      level > Math.min(line.from[across], line.to[across]) &&
      level < Math.max(line.from[across], line.to[across])
    );
  }).length;

export const simplify = (points: Point[]): Point[] =>
  points.filter((point, index) => {
    const before = points[index - 1];
    const after = points[index + 1];
    if (!before || !after) return true;
    const isStraight =
      (before.x === point.x && point.x === after.x) ||
      (before.y === point.y && point.y === after.y);
    return !isStraight;
  });
