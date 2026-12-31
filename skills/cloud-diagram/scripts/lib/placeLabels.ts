import {
  type Point,
  type Rect,
  type Segment,
  crossesRect,
  inflate,
  lengthOf,
  overlaps,
  toSegments,
} from "./geometry.ts";
import { type Layout, flowLabelSize } from "./layout.ts";
import type { FlowSpec } from "./spec.ts";

export type PlacedLabel = Rect;

interface LabeledPath {
  spec: FlowSpec;
  points: Point[];
}

const AWAY_FROM_LINE = 5;
const FRACTIONS = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8];

const candidatesOn = (
  segment: Segment,
  { width, height }: { width: number; height: number },
): { rect: Rect; cost: number }[] =>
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

export const placeLabels = (
  layout: Layout,
  paths: LabeledPath[],
): {
  labels: Map<FlowSpec, PlacedLabel>;
  unplaced: FlowSpec[];
  cost: number;
} => {
  const lines = paths.flatMap(({ points }) => toSegments(points));
  const borders = layout.groups.flatMap(({ rect }) => {
    const { x, y, width, height } = rect;
    return [
      { x, y, width, height: 0 },
      { x, y: y + height, width, height: 0 },
      { x, y, width: 0, height },
      { x: x + width, y, width: 0, height },
    ].map((edge) => inflate(edge, 3));
  });
  const taken = [
    ...layout.nodes.flatMap(({ icon, nameAndRoleRect }) => [
      inflate(icon, 4),
      inflate(nameAndRoleRect, 4),
    ]),
    ...layout.notes.map(({ rect }) => inflate(rect, 4)),
    ...layout.groups.flatMap(({ title, badge }) => [
      inflate(title, 4),
      ...(badge ? [inflate(badge, 4)] : []),
    ]),
    ...borders,
  ];
  const labels = new Map<FlowSpec, PlacedLabel>();
  const unplaced: FlowSpec[] = [];
  let cost = 0;
  const widestFirst = paths
    .filter(({ spec }) => spec.label !== undefined || spec.step !== undefined)
    .toSorted(
      (a, b) => flowLabelSize(b.spec).width - flowLabelSize(a.spec).width,
    );
  for (const { spec, points } of widestFirst) {
    const size = flowLabelSize(spec);
    const [best] = toSegments(points)
      .flatMap((segment) => candidatesOn(segment, size))
      .filter(
        ({ rect }) =>
          !taken.some((other) => overlaps(rect, other)) &&
          !lines.some((line) => crossesRect(line, inflate(rect, 2))),
      )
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
