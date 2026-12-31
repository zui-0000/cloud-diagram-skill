import type { Cloud } from "../../providers/cloud.ts";
import {
  borderSegments,
  parallelOverlapLength,
  toSegments,
} from "../geometry.ts";
import type { DrawnBox, DrawnGroup, Drawing } from "../read/drawing.ts";
import { type Route, pairs, passes, quote, shrink } from "./shared.ts";

const LINE_GAP = 6;

export const findRoutes = ({ lines }: Drawing): Route[] =>
  lines.flatMap((line) =>
    line.points ? [{ ...line, segments: toSegments(line.points) }] : [],
  );

export const checkUnknownPaths = ({ lines }: Drawing): string[] =>
  lines
    .filter(({ points }) => !points)
    .map(
      ({ name }) =>
        `道が書かれていない線: ${name}（曲がる点を書くまで、重なりを調べられない）`,
    );

const checkLineAndGroup = (
  route: Route,
  group: DrawnGroup,
  clouds: Cloud[],
): string[] => {
  const problems: string[] = [];
  const isAlongBorder = route.segments.some((segment) =>
    borderSegments(group.rect).some(
      (edge) => parallelOverlapLength(segment, edge, 4) > LINE_GAP,
    ),
  );
  if (isAlongBorder)
    problems.push(`線が枠の線に重なる: ${route.name} と ${group.name}`);
  const badge = clouds
    .map((cloud) => cloud.findGroupBadge(group.shapes, group.rect))
    .find((rect) => rect !== undefined);
  if (badge && passes(route, badge))
    problems.push(`線が枠の印に重なる: ${route.name} と ${group.name}`);
  return problems;
};

export const checkLines = (
  routes: Route[],
  { texts, icons, groups }: Drawing,
  solidBoxes: DrawnBox[],
  clouds: Cloud[],
): string[] =>
  routes.flatMap((route) => [
    ...texts
      .filter(({ rect }) => passes(route, shrink(rect)))
      .map((text) => `線と文字が重なる: ${route.name} と ${quote(text)}`),
    ...icons
      .filter(({ rect }) => passes(route, shrink(rect)))
      .map((icon) => `線がアイコンを貫く: ${route.name} と ${icon.name}`),
    ...solidBoxes
      .filter(({ rect }) => passes(route, shrink(rect)))
      .map((box) => `線が箱を貫く: ${route.name} と ${box.name}`),
    ...groups.flatMap((group) => checkLineAndGroup(route, group, clouds)),
  ]);

export const checkSharedPaths = (routes: Route[]): string[] =>
  pairs(routes)
    .filter(([a, b]) =>
      a.segments.some((one) =>
        b.segments.some(
          (other) => parallelOverlapLength(one, other, LINE_GAP) > LINE_GAP,
        ),
      ),
    )
    .map(([a, b]) => `線どうしが同じ道を通る: ${a.name} と ${b.name}`);
