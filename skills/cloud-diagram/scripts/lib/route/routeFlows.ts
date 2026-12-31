import type { Layout } from "../layout/types.ts";
import { type FlowSpec, SpecError } from "../spec/types.ts";
import { type Path, findPath } from "./findPath.ts";
import { type Grid, buildGrid } from "./grid.ts";
import { type PlacedLabel, placeLabels } from "./placeLabels.ts";
import { createSeededRandom, shuffle } from "./shuffle.ts";

const ATTEMPTS = 60;
const UNPLACED_LABEL_COST = 2000;

export interface RoutedFlow extends Path {
  label: PlacedLabel | undefined;
}

interface Attempt {
  cost: number;
  flows: RoutedFlow[];
  unplaced: FlowSpec[];
}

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

const addLabels = (layout: Layout, paths: Path[]): Attempt => {
  const { labels, unplaced, cost } = placeLabels(layout, paths);
  return {
    cost:
      paths.reduce((total, path) => total + path.cost, 0) +
      cost +
      unplaced.length * UNPLACED_LABEL_COST,
    unplaced,
    flows: paths.map((path) => ({ ...path, label: labels.get(path.spec) })),
  };
};

/** 先に引いた線があとの線の邪魔をするので、引く順番を変えて何度も試し、いちばん安いものを選ぶ */
const findBestAttempt = (layout: Layout, flows: FlowSpec[]): Attempt => {
  const grid = buildGrid(layout);
  const random = createSeededRandom(20260731);
  const mainFirst = flows.toSorted(
    (a, b) => Number(a.kind === "sub") - Number(b.kind === "sub"),
  );
  let best: Attempt | undefined;
  const stuckNames = new Set<string>();
  for (let index = 0; index < ATTEMPTS; index++) {
    const order = index === 0 ? mainFirst : shuffle(flows, random);
    const { paths, stuck } = routeInOrder(grid, order);
    if (stuck) {
      stuckNames.add(nameOf(stuck));
      continue;
    }
    const attempt = addLabels(layout, paths);
    if (!best || attempt.cost < best.cost) best = attempt;
  }
  if (best) return best;
  throw new SpecError(
    `線の通り道が無い: ${[...stuckNames].join("、")}。at を離すか、線を減らすか、図を分ける`,
  );
};

export const routeFlows = (layout: Layout, flows: FlowSpec[]): RoutedFlow[] => {
  const best = findBestAttempt(layout, flows);
  if (best.unplaced.length > 0) {
    throw new SpecError(
      `線の文字を置く場所が無い: ${best.unplaced.map(nameOf).join("、")}。文字を短くするか、at を離す`,
    );
  }
  return best.flows.toSorted(
    (a, b) => flows.indexOf(a.spec) - flows.indexOf(b.spec),
  );
};
