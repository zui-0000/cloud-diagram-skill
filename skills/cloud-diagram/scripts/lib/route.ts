import {
  type Point,
  type Rect,
  type Segment,
  bottom,
  crossEachOther,
  crossesRect,
  inflate,
  right,
  parallelOverlapLength,
  toSegments,
} from "./geometry.ts";
import type { Layout, PlacedNode } from "./layout.ts";
import { type PlacedLabel, placeLabels } from "./placeLabels.ts";
import { type FlowSpec, SpecError } from "./spec.ts";

type Side = "left" | "right" | "top" | "bottom";

export interface Port {
  side: Side;
  offsetFromCenter: number;
  lineEnd: Point;
  firstTurn: Point;
}

export interface RoutedFlow {
  spec: FlowSpec;
  from: Port;
  to: Port;
  points: Point[];
  label: PlacedLabel | undefined;
}

const STUB = 12;
const CLEARANCE = 9;
const LINE_GAP = 10;
const BEND_COST = 45;
const CROSS_COST = 90;
const OFFSETS = [0, -14, 14];
const GAP_BELOW_LABEL = 5;
const ATTEMPTS = 60;
const UNPLACED_LABEL_COST = 2000;

const SIDE_COST: Record<"from" | "to", Record<Side, number>> = {
  from: { right: 0, bottom: 40, top: 40, left: 60 },
  to: { left: 0, top: 40, bottom: 40, right: 60 },
};

const portsOf = ({ icon, nameAndRoleRect }: PlacedNode): Port[] =>
  OFFSETS.flatMap((offset): Port[] => {
    const x = icon.x + icon.width / 2 + offset;
    const y = icon.y + icon.height / 2 + offset;
    const below = bottom(nameAndRoleRect) + GAP_BELOW_LABEL;
    return [
      {
        side: "right",
        offsetFromCenter: offset,
        lineEnd: { x: right(icon), y },
        firstTurn: { x: right(icon) + STUB, y },
      },
      {
        side: "left",
        offsetFromCenter: offset,
        lineEnd: { x: icon.x, y },
        firstTurn: { x: icon.x - STUB, y },
      },
      {
        side: "top",
        offsetFromCenter: offset,
        lineEnd: { x, y: icon.y },
        firstTurn: { x, y: icon.y - STUB },
      },
      {
        side: "bottom",
        offsetFromCenter: offset,
        lineEnd: { x, y: below },
        firstTurn: { x, y: below + STUB },
      },
    ];
  });

const DIRECTIONS: { side: Side; dx: number; dy: number }[] = [
  { side: "right", dx: 1, dy: 0 },
  { side: "left", dx: -1, dy: 0 },
  { side: "bottom", dx: 0, dy: 1 },
  { side: "top", dx: 0, dy: -1 },
];

const OPPOSITE: Record<Side, Side> = {
  left: "right",
  right: "left",
  top: "bottom",
  bottom: "top",
};

const directionOf = (side: Side): number =>
  DIRECTIONS.findIndex((direction) => direction.side === side);

class PriorityQueue {
  private readonly items: { cost: number; state: number }[] = [];

  push(cost: number, state: number): void {
    const items = this.items;
    let index = items.push({ cost, state }) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if ((items[parent]?.cost ?? 0) <= cost) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  pop(): { cost: number; state: number } | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (top === undefined || last === undefined || items.length === 0)
      return top;
    items[0] = last;
    let index = 0;
    for (;;) {
      const costAt = (at: number): number => items[at]?.cost ?? Infinity;
      const left = index * 2 + 1;
      const child = costAt(left + 1) < costAt(left) ? left + 1 : left;
      if (costAt(child) >= costAt(index)) return top;
      this.swap(index, child);
      index = child;
    }
  }

  private swap(a: number, b: number): void {
    const [first, second] = [this.items[a], this.items[b]];
    if (first && second) {
      this.items[a] = second;
      this.items[b] = first;
    }
  }
}

const borderSegments = ({ x, y, width, height }: Rect): Segment[] => {
  const corners = [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
    { x, y },
  ];
  return toSegments(corners);
};

interface Grid {
  xs: number[];
  ys: number[];
  isStepRightBlocked: boolean[];
  isStepDownBlocked: boolean[];
  ports: Map<string, Port[]>;
}

const buildGrid = (layout: Layout): Grid => {
  const obstacles = [
    ...layout.nodes.flatMap(({ icon, nameAndRoleRect }) => [
      inflate(icon, CLEARANCE),
      inflate(nameAndRoleRect, 4),
    ]),
    ...layout.notes.map(({ rect }) => inflate(rect, CLEARANCE)),
    ...layout.groups.flatMap(({ title, badge }) => [
      inflate(title, 4),
      ...(badge ? [inflate(badge, 4)] : []),
    ]),
  ];
  const borders = layout.groups.flatMap(({ rect }) => borderSegments(rect));
  const hits = (segment: Segment): boolean =>
    obstacles.some((rect) => crossesRect(segment, rect)) ||
    borders.some((border) => parallelOverlapLength(segment, border, 6) > 0);

  const ports = new Map(
    layout.nodes.map((node) => [
      node.spec.id,
      portsOf(node).filter(
        ({ lineEnd, firstTurn }) =>
          !obstacles.some((rect) => {
            const isOwn = [
              inflate(node.icon, CLEARANCE),
              inflate(node.nameAndRoleRect, 4),
            ].some(
              (own) =>
                own.x === rect.x &&
                own.y === rect.y &&
                own.width === rect.width,
            );
            return (
              !isOwn && crossesRect({ from: lineEnd, to: firstTurn }, rect)
            );
          }),
      ),
    ]),
  );
  const firstTurns = [...ports.values()]
    .flat()
    .map(({ firstTurn }) => firstTurn);
  const unique = (values: number[]): number[] =>
    [...new Set(values)].sort((a, b) => a - b);
  const xs = unique([...layout.tracks.x, ...firstTurns.map(({ x }) => x)]);
  const ys = unique([...layout.tracks.y, ...firstTurns.map(({ y }) => y)]);

  const isStepRightBlocked: boolean[] = [];
  const isStepDownBlocked: boolean[] = [];
  for (const [row, y] of ys.entries()) {
    for (const [column, x] of xs.entries()) {
      const nextX = xs[column + 1];
      const nextY = ys[row + 1];
      isStepRightBlocked.push(
        nextX === undefined || hits({ from: { x, y }, to: { x: nextX, y } }),
      );
      isStepDownBlocked.push(
        nextY === undefined || hits({ from: { x, y }, to: { x, y: nextY } }),
      );
    }
  }
  return { xs, ys, isStepRightBlocked, isStepDownBlocked, ports };
};

const isInHalfOpenRange = (value: number, a: number, b: number): boolean =>
  value >= Math.min(a, b) && value < Math.max(a, b);

const crossingCount = (segment: Segment, lines: Segment[]): number =>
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

const isSamePlace = (a: Port, b: Port): boolean =>
  Math.hypot(a.lineEnd.x - b.lineEnd.x, a.lineEnd.y - b.lineEnd.y) < LINE_GAP;

const simplify = (points: Point[]): Point[] =>
  points.filter((point, index) => {
    const before = points[index - 1];
    const after = points[index + 1];
    if (!before || !after) return true;
    const isStraight =
      (before.x === point.x && point.x === after.x) ||
      (before.y === point.y && point.y === after.y);
    return !isStraight;
  });

type Path = Omit<RoutedFlow, "label"> & { cost: number };

const findPath = (
  grid: Grid,
  flow: FlowSpec,
  done: Path[],
): Path | undefined => {
  const { xs, ys } = grid;
  const lines = done.flatMap(({ points }) => toSegments(points));
  const usedPorts = done.flatMap((path) => [path.from, path.to]);
  const isFree = (port: Port): boolean =>
    !usedPorts.some((used) => isSamePlace(used, port)) &&
    !lines.some(
      (line) =>
        parallelOverlapLength(
          { from: port.lineEnd, to: port.firstTurn },
          line,
          LINE_GAP,
        ) > 0,
    );
  const indexOf = ({ x, y }: Point): number =>
    ys.indexOf(y) * xs.length + xs.indexOf(x);
  const costOf = (end: "from" | "to", port: Port): number =>
    SIDE_COST[end][port.side] + (port.offsetFromCenter === 0 ? 0 : 8);

  const best = new Map<number, number>();
  const cameFrom = new Map<number, number>();
  const starts = new Map<number, Port>();
  const goals = new Map<number, { port: Port; cost: number }>();
  const queue = new PriorityQueue();
  for (const port of (grid.ports.get(flow.from) ?? []).filter(isFree)) {
    const state = indexOf(port.firstTurn) * 4 + directionOf(port.side);
    const cost = costOf("from", port);
    starts.set(state, port);
    best.set(state, cost);
    queue.push(cost, state);
  }
  for (const port of (grid.ports.get(flow.to) ?? []).filter(isFree)) {
    const state =
      indexOf(port.firstTurn) * 4 + directionOf(OPPOSITE[port.side]);
    goals.set(state, { port, cost: costOf("to", port) });
  }

  const END = -1;
  let last: { state: number; port: Port } | undefined;
  for (let item = queue.pop(); item !== undefined; item = queue.pop()) {
    if (item.state === END) break;
    if (item.cost > (best.get(item.state) ?? Infinity)) continue;
    const goal = goals.get(item.state);
    if (goal && item.cost + goal.cost < (best.get(END) ?? Infinity)) {
      best.set(END, item.cost + goal.cost);
      queue.push(item.cost + goal.cost, END);
      last = { state: item.state, port: goal.port };
    }
    const cell = Math.floor(item.state / 4);
    const facing = item.state % 4;
    const column = cell % xs.length;
    const row = Math.floor(cell / xs.length);
    for (const [next, { dx, dy }] of DIRECTIONS.entries()) {
      const isTurningBack =
        DIRECTIONS[facing]?.dx === -dx && DIRECTIONS[facing]?.dy === -dy;
      if (isTurningBack) continue;
      const nextCell = cell + dx + dy * xs.length;
      const lower = Math.min(cell, nextCell);
      const isBlocked =
        (dx < 0 && column === 0) ||
        (dy < 0 && row === 0) ||
        (dx !== 0
          ? grid.isStepRightBlocked[lower]
          : grid.isStepDownBlocked[lower]);
      if (isBlocked) continue;
      const from = { x: xs[column] ?? 0, y: ys[row] ?? 0 };
      const to = { x: xs[column + dx] ?? 0, y: ys[row + dy] ?? 0 };
      const step = { from, to };
      if (lines.some((line) => parallelOverlapLength(step, line, LINE_GAP) > 0))
        continue;
      const cost =
        item.cost +
        Math.abs(to.x - from.x) +
        Math.abs(to.y - from.y) +
        (next === facing ? 0 : BEND_COST) +
        crossingCount(step, lines) * CROSS_COST;
      const state = nextCell * 4 + next;
      if (cost < (best.get(state) ?? Infinity)) {
        best.set(state, cost);
        cameFrom.set(state, item.state);
        queue.push(cost, state);
      }
    }
  }
  if (!last) return undefined;

  const points: Point[] = [last.port.lineEnd];
  let state: number | undefined = last.state;
  let first = state;
  while (state !== undefined) {
    const cell = Math.floor(state / 4);
    points.unshift({
      x: xs[cell % xs.length] ?? 0,
      y: ys[Math.floor(cell / xs.length)] ?? 0,
    });
    first = state;
    state = cameFrom.get(state);
  }
  const from = starts.get(first);
  if (!from) return undefined;
  points.unshift(from.lineEnd);
  return {
    spec: flow,
    from,
    to: last.port,
    points: simplify(points),
    cost: best.get(END) ?? 0,
  };
};

const createSeededRandom = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
};

const shuffle = <T>(items: T[], random: () => number): T[] =>
  items
    .map((item) => ({ item, key: random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ item }) => item);

const nameOf = (flow: FlowSpec): string => `${flow.from} → ${flow.to}`;

const routeInOrder = (
  grid: Grid,
  order: FlowSpec[],
): { paths: Path[]; stuck: FlowSpec | undefined } => {
  const paths: Path[] = [];
  for (const flow of order) {
    const path = findPath(grid, flow, paths);
    if (!path) return { paths, stuck: flow };
    paths.push(path);
  }
  return { paths, stuck: undefined };
};

export const routeFlows = (layout: Layout, flows: FlowSpec[]): RoutedFlow[] => {
  const grid = buildGrid(layout);
  const random = createSeededRandom(20260731);
  const mainFirst = flows.toSorted(
    (a, b) => Number(a.kind === "sub") - Number(b.kind === "sub"),
  );
  let best:
    | { cost: number; flows: RoutedFlow[]; unplaced: FlowSpec[] }
    | undefined;
  const stuckNames = new Set<string>();

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const order = attempt === 0 ? mainFirst : shuffle(flows, random);
    const { paths, stuck } = routeInOrder(grid, order);
    if (stuck) {
      stuckNames.add(nameOf(stuck));
      continue;
    }
    const { labels, unplaced, cost: labelCost } = placeLabels(layout, paths);
    const cost =
      paths.reduce((total, path) => total + path.cost, 0) +
      labelCost +
      unplaced.length * UNPLACED_LABEL_COST;
    if (best && best.cost <= cost) continue;
    best = {
      cost,
      unplaced,
      flows: flows.flatMap((flow) => {
        const path = paths.find(({ spec }) => spec === flow);
        return path ? [{ ...path, label: labels.get(flow) }] : [];
      }),
    };
  }

  if (!best) {
    throw new SpecError(
      `線の通り道が無い: ${[...stuckNames].join("、")}。at を離すか、線を減らすか、図を分ける`,
    );
  }
  if (best.unplaced.length > 0) {
    throw new SpecError(
      `線の文字を置く場所が無い: ${best.unplaced.map(nameOf).join("、")}。文字を短くするか、at を離す`,
    );
  }
  return best.flows;
};

export const countCrossings = (paths: Point[][]): number => {
  const lines = paths.map(toSegments);
  return lines.reduce(
    (total, line, index) =>
      total +
      lines
        .slice(index + 1)
        .flat()
        .reduce(
          (sum, other) =>
            sum + line.filter((one) => crossEachOther(one, other)).length,
          0,
        ),
    0,
  );
};
