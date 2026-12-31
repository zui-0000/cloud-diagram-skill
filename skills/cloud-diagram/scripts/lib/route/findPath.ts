import {
  type Point,
  type Segment,
  parallelOverlapLength,
  toSegments,
} from "../geometry.ts";
import type { FlowSpec } from "../spec/types.ts";
import { DIRECTIONS, OPPOSITE, directionOf } from "./directions.ts";
import type { Grid } from "./grid.ts";
import { crossingCount, simplify } from "./pathShape.ts";
import { type Port, costOfPort, isSamePlace } from "./ports.ts";
import { PriorityQueue } from "./PriorityQueue.ts";

const LINE_GAP = 10;
const BEND_COST = 45;
const CROSS_COST = 90;
const END = -1;

export interface Path {
  spec: FlowSpec;
  from: Port;
  to: Port;
  points: Point[];
  cost: number;
}

interface Goal {
  port: Port;
  cost: number;
}

/** 格子の上で、いちばん安い道をダイクストラ法で探す。状態は「マス × 向き」を 1 つの番号にしたもの */
class PathSearch {
  private readonly grid: Grid;
  private readonly lines: Segment[];
  private readonly queue = new PriorityQueue();
  private readonly best = new Map<number, number>();
  private readonly cameFrom = new Map<number, number>();
  private readonly starts = new Map<number, Port>();
  private readonly goals = new Map<number, Goal>();
  private last: { state: number; port: Port } | undefined;

  constructor(grid: Grid, lines: Segment[]) {
    this.grid = grid;
    this.lines = lines;
  }

  addStart(port: Port): void {
    const state = this.stateOf(port.firstTurn, directionOf(port.side));
    this.starts.set(state, port);
    this.visit(state, costOfPort("from", port));
  }

  addGoal(port: Port): void {
    const facing = directionOf(OPPOSITE[port.side]);
    this.goals.set(this.stateOf(port.firstTurn, facing), {
      port,
      cost: costOfPort("to", port),
    });
  }

  run(): Omit<Path, "spec"> | undefined {
    for (
      let item = this.queue.pop();
      item !== undefined && item.state !== END;
      item = this.queue.pop()
    ) {
      if (item.cost > this.bestOf(item.state)) continue;
      this.finishAt(item.state, item.cost);
      this.expand(item.state, item.cost);
    }
    return this.last && this.trace(this.last);
  }

  private stateOf({ x, y }: Point, facing: number): number {
    const { xs, ys } = this.grid;
    return (ys.indexOf(y) * xs.length + xs.indexOf(x)) * 4 + facing;
  }

  private pointAt(cell: number): Point {
    const { xs, ys } = this.grid;
    return {
      x: xs[cell % xs.length] ?? 0,
      y: ys[Math.floor(cell / xs.length)] ?? 0,
    };
  }

  private bestOf(state: number): number {
    return this.best.get(state) ?? Infinity;
  }

  private visit(state: number, cost: number): void {
    this.best.set(state, cost);
    this.queue.push(cost, state);
  }

  private finishAt(state: number, cost: number): void {
    const goal = this.goals.get(state);
    if (!goal || cost + goal.cost >= this.bestOf(END)) return;
    this.visit(END, cost + goal.cost);
    this.last = { state, port: goal.port };
  }

  private expand(state: number, costSoFar: number): void {
    const cell = Math.floor(state / 4);
    const facing = state % 4;
    const from = this.pointAt(cell);
    for (const [next, { dx, dy }] of DIRECTIONS.entries()) {
      const isTurningBack =
        DIRECTIONS[facing]?.dx === -dx && DIRECTIONS[facing]?.dy === -dy;
      if (isTurningBack || this.isBlocked(cell, dx, dy)) continue;
      const nextCell = cell + dx + dy * this.grid.xs.length;
      const step = { from, to: this.pointAt(nextCell) };
      if (this.isOnOtherLine(step)) continue;
      const cost =
        costSoFar +
        Math.abs(step.to.x - from.x) +
        Math.abs(step.to.y - from.y) +
        (next === facing ? 0 : BEND_COST) +
        crossingCount(step, this.lines) * CROSS_COST;
      const nextState = nextCell * 4 + next;
      if (cost >= this.bestOf(nextState)) continue;
      this.cameFrom.set(nextState, state);
      this.visit(nextState, cost);
    }
  }

  private isBlocked(cell: number, dx: number, dy: number): boolean {
    const { xs, isStepRightBlocked, isStepDownBlocked } = this.grid;
    if (dx < 0 && cell % xs.length === 0) return true;
    if (dy < 0 && cell < xs.length) return true;
    const lower = Math.min(cell, cell + dx + dy * xs.length);
    const isStepBlocked = dx !== 0 ? isStepRightBlocked : isStepDownBlocked;
    return isStepBlocked[lower] === true;
  }

  private isOnOtherLine(step: Segment): boolean {
    return this.lines.some(
      (line) => parallelOverlapLength(step, line, LINE_GAP) > 0,
    );
  }

  private trace(last: {
    state: number;
    port: Port;
  }): Omit<Path, "spec"> | undefined {
    const states = [last.state];
    for (
      let state = this.cameFrom.get(last.state);
      state !== undefined;
      state = this.cameFrom.get(state)
    ) {
      states.unshift(state);
    }
    const from = this.starts.get(states[0] ?? END);
    if (!from) return undefined;
    const middle = states.map((state) => this.pointAt(Math.floor(state / 4)));
    return {
      from,
      to: last.port,
      points: simplify([from.lineEnd, ...middle, last.port.lineEnd]),
      cost: this.bestOf(END),
    };
  }
}

export const findPath = (
  grid: Grid,
  flow: FlowSpec,
  done: Path[],
): Path | undefined => {
  const lines = done.flatMap(({ points }) => toSegments(points));
  const usedPorts = done.flatMap((path) => [path.from, path.to]);
  const isFree = (port: Port): boolean => {
    const stub = { from: port.lineEnd, to: port.firstTurn };
    return (
      !usedPorts.some((used) => isSamePlace(used, port)) &&
      !lines.some((line) => parallelOverlapLength(stub, line, LINE_GAP) > 0)
    );
  };
  const freePortsOf = (id: string): Port[] =>
    (grid.ports.get(id) ?? []).filter(isFree);

  const search = new PathSearch(grid, lines);
  for (const port of freePortsOf(flow.from)) search.addStart(port);
  for (const port of freePortsOf(flow.to)) search.addGoal(port);
  const found = search.run();
  return found && { spec: flow, ...found };
};
