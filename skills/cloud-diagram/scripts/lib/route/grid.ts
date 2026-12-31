import {
  type Rect,
  type Segment,
  borderSegments,
  crossesRect,
  inflate,
  parallelOverlapLength,
} from "../geometry.ts";
import type { Layout, PlacedNode } from "../layout/types.ts";
import { type Port, portsOf } from "./ports.ts";

const CLEARANCE = 9;
const TEXT_CLEARANCE = 4;
const BORDER_CLEARANCE = 6;

/** 線を通せる格子。マスは左上から行ごとに数え、右と下の隣へ進めるかを持つ */
export interface Grid {
  xs: number[];
  ys: number[];
  isStepRightBlocked: boolean[];
  isStepDownBlocked: boolean[];
  ports: Map<string, Port[]>;
}

const obstaclesOfNode = ({ icon, nameAndRoleRect }: PlacedNode): Rect[] => [
  inflate(icon, CLEARANCE),
  inflate(nameAndRoleRect, TEXT_CLEARANCE),
];

const findObstacles = ({ nodes, notes, groups }: Layout): Rect[] => [
  ...nodes.flatMap(obstaclesOfNode),
  ...notes.map(({ rect }) => inflate(rect, CLEARANCE)),
  ...groups.flatMap(({ title, badge }) =>
    (badge ? [title, badge] : [title]).map((rect) =>
      inflate(rect, TEXT_CLEARANCE),
    ),
  ),
];

const isSameRect = (a: Rect, b: Rect): boolean =>
  a.x === b.x && a.y === b.y && a.width === b.width;

const openPortsOf = (node: PlacedNode, obstacles: Rect[]): Port[] => {
  const own = obstaclesOfNode(node);
  const others = obstacles.filter(
    (rect) => !own.some((ownRect) => isSameRect(ownRect, rect)),
  );
  return portsOf(node).filter(
    ({ lineEnd, firstTurn }) =>
      !others.some((rect) =>
        crossesRect({ from: lineEnd, to: firstTurn }, rect),
      ),
  );
};

const sortedUnique = (values: number[]): number[] =>
  [...new Set(values)].sort((a, b) => a - b);

export const buildGrid = (layout: Layout): Grid => {
  const obstacles = findObstacles(layout);
  const borders = layout.groups.flatMap(({ rect }) => borderSegments(rect));
  const isBlocked = (step: Segment): boolean =>
    obstacles.some((rect) => crossesRect(step, rect)) ||
    borders.some(
      (border) => parallelOverlapLength(step, border, BORDER_CLEARANCE) > 0,
    );

  const ports = new Map(
    layout.nodes.map((node) => [node.spec.id, openPortsOf(node, obstacles)]),
  );
  const turns = [...ports.values()].flat().map(({ firstTurn }) => firstTurn);
  const xs = sortedUnique([...layout.tracks.x, ...turns.map(({ x }) => x)]);
  const ys = sortedUnique([...layout.tracks.y, ...turns.map(({ y }) => y)]);
  const points = ys.flatMap((y, row) =>
    xs.map((x, column) => ({
      from: { x, y },
      nextX: xs[column + 1],
      nextY: ys[row + 1],
    })),
  );
  return {
    xs,
    ys,
    ports,
    isStepRightBlocked: points.map(
      ({ from, nextX }) =>
        nextX === undefined || isBlocked({ from, to: { x: nextX, y: from.y } }),
    ),
    isStepDownBlocked: points.map(
      ({ from, nextY }) =>
        nextY === undefined || isBlocked({ from, to: { x: from.x, y: nextY } }),
    ),
  };
};
