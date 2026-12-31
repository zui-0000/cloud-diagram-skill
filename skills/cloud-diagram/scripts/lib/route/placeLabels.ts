import {
  type Point,
  type Rect,
  type Segment,
  crossesRect,
  edgesOf,
  inflate,
  lengthOf,
  overlaps,
  toSegments,
} from "../geometry.ts";
import { flowLabelSize } from "../layout/flowLabelSize.ts";
import type { Size } from "../layout/sizes.ts";
import type { Layout } from "../layout/types.ts";
import type { FlowSpec } from "../spec/types.ts";

export type PlacedLabel = Rect;

interface LabeledPath {
  spec: FlowSpec;
  points: Point[];
}

interface Candidate {
  rect: Rect;
  cost: number;
}

const AWAY_FROM_LINE = 5;
const FRACTIONS = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8];

const candidatesOn = (segment: Segment, { width, height }: Size): Candidate[] =>
  FRACTIONS.flatMap((fraction) => {
    const x = segment.from.x + (segment.to.x - segment.from.x) * fraction;
    const y = segment.from.y + (segment.to.y - segment.from.y) * fraction;
    const isHorizontal = segment.from.y === segment.to.y;
    const sides = isHorizontal
      ? [
          { x: x - width / 2, y: y - AWAY_FROM_LINE - height },
          { x: x - width / 2, y: y + AWAY_FROM_LINE },
        ]
      : [
          { x: x + AWAY_FROM_LINE + 1, y: y - height / 2 },
          { x: x - AWAY_FROM_LINE - 1 - width, y: y - height / 2 },
        ];
    const overhang = Math.max(
      0,
      (isHorizontal ? width : height) - lengthOf(segment),
    );
    return sides.map((corner, index) => ({
      rect: { x: Math.round(corner.x), y: Math.round(corner.y), width, height },
      cost:
        Math.abs(fraction - 0.5) * 30 +
        index * 6 +
        overhang +
        (isHorizontal ? 0 : 10) -
        Math.min(lengthOf(segment), 200) * 0.05,
    }));
  });

const findTaken = ({ nodes, notes, groups }: Layout): Rect[] => [
  ...[
    ...nodes.flatMap(({ icon, nameAndRoleRect }) => [icon, nameAndRoleRect]),
    ...notes.map(({ rect }) => rect),
    ...groups.flatMap(({ title, badge }) => (badge ? [title, badge] : [title])),
  ].map((rect) => inflate(rect, 4)),
  ...groups.flatMap(({ rect }) =>
    edgesOf(rect).map((edge) => inflate(edge, 3)),
  ),
];

/** 長い文字ほど置ける場所が少ないので、先に置く */
const labeledWidestFirst = (paths: LabeledPath[]): LabeledPath[] =>
  paths
    .filter(({ spec }) => spec.label !== undefined || spec.step !== undefined)
    .toSorted(
      (a, b) => flowLabelSize(b.spec).width - flowLabelSize(a.spec).width,
    );

export const placeLabels = (
  layout: Layout,
  paths: LabeledPath[],
): {
  labels: Map<FlowSpec, PlacedLabel>;
  unplaced: FlowSpec[];
  cost: number;
} => {
  const lines = paths.flatMap(({ points }) => toSegments(points));
  const taken = findTaken(layout);
  const isFree = ({ rect }: Candidate): boolean =>
    !taken.some((other) => overlaps(rect, other)) &&
    !lines.some((line) => crossesRect(line, inflate(rect, 2)));

  const labels = new Map<FlowSpec, PlacedLabel>();
  const unplaced: FlowSpec[] = [];
  let cost = 0;
  for (const { spec, points } of labeledWidestFirst(paths)) {
    const [best] = toSegments(points)
      .flatMap((segment) => candidatesOn(segment, flowLabelSize(spec)))
      .filter(isFree)
      .sort((a, b) => a.cost - b.cost);
    if (!best) {
      unplaced.push(spec);
      continue;
    }
    labels.set(spec, best.rect);
    taken.push(inflate(best.rect, 4));
    cost += best.cost;
  }
  return { labels, unplaced, cost };
};
