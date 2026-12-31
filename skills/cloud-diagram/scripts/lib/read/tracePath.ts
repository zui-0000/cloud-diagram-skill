import {
  type Point,
  type Rect,
  add,
  bottom,
  centerOf,
  right,
} from "../geometry.ts";
import { anchorOf, guessAnchorToward, pointOnBorderToward } from "./anchors.ts";
import { type Cell, numberOf, pointNamed } from "./cells.ts";
import type { Places } from "./places.ts";

interface End {
  box: Rect | undefined;
  point: Point | undefined;
}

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

const bendsOf = (edge: Cell, origin: Point): Point[] =>
  (edge.geometry?.children ?? [])
    .filter(
      ({ tag, attributes }) =>
        tag === "Array" && attributes.get("as") === "points",
    )
    .flatMap(({ children }) => children)
    .map((point) =>
      add(origin, { x: numberOf(point, "x"), y: numberOf(point, "y") }),
    );

const endOf = (edge: Cell, side: "from" | "to", places: Places): End => {
  const [id, prefix, name] =
    side === "from"
      ? ([edge.source, "exit", "sourcePoint"] as const)
      : ([edge.target, "entry", "targetPoint"] as const);
  const cell = places.cell(id);
  if (cell)
    return {
      box: places.visibleBoxOf(cell),
      point: anchorOf(edge, cell, prefix, places.boxOf(cell)),
    };
  const free = pointNamed(edge.geometry, name);
  return {
    box: undefined,
    point: free && add(places.originOf(edge.parent), free),
  };
};

const isStraight = (points: Point[]): boolean =>
  points
    .slice(1)
    .every(
      (point, index) =>
        isNear(point.x, points[index]?.x) || isNear(point.y, points[index]?.y),
    );

/** 線の通る点。どこを曲がるかが図に書かれていなければ undefined */
export const tracePath = (edge: Cell, places: Places): Point[] | undefined => {
  const bends = bendsOf(edge, places.originOf(edge.parent));
  const from = endOf(edge, "from", places);
  const to = endOf(edge, "to", places);
  const isDirect = (edge.style.get("edgeStyle") ?? "none") === "none";
  const pointOf = (
    { box, point }: End,
    nextBend: Point | undefined,
    other: End,
  ): Point | undefined => {
    const toward =
      nextBend ?? other.point ?? (other.box && centerOf(other.box));
    const guess = isDirect ? pointOnBorderToward : guessAnchorToward;
    return point ?? (box && toward && guess(box, toward));
  };
  const start = pointOf(from, bends[0], to);
  const finish = pointOf(to, bends.at(-1), from);
  if (!start || !finish) return undefined;

  const points = [start, ...bends, finish];
  const leavesBoxes =
    (!from.box || leavesOutward(from.box, start, points[1] ?? finish)) &&
    (!to.box || leavesOutward(to.box, finish, points.at(-2) ?? start));
  // 直角に曲げる線で点が足りないと、残りの曲がり方は draw.io が決めるので、ここでは分からない
  return isDirect || (isStraight(points) && leavesBoxes) ? points : undefined;
};
