import type { Cloud } from "../providers/cloud.ts";
import {
  type Rect,
  bottom,
  contains,
  crossesRect,
  inflate,
  overlaps,
  right,
  parallelOverlapLength,
  toSegments,
} from "./geometry.ts";
import type { Drawing, DrawnText } from "./readDrawio.ts";
import { countCrossings } from "./route.ts";

export interface CheckResult {
  problems: string[];
  needsVisualCheck: string[];
}

const MAX_ICONS = 15;
const TOUCHING = 1;
const LINE_GAP = 6;

const quote = ({ text }: DrawnText): string =>
  `「${text.replaceAll("\n", " ")}」`;

const pairs = <T>(items: T[]): [T, T][] =>
  items.flatMap((item, index) =>
    items.slice(index + 1).map((other): [T, T] => [item, other]),
  );

const edgesOf = ({ x, y, width, height }: Rect): Rect[] => [
  { x, y, width, height: 0 },
  { x, y: y + height, width, height: 0 },
  { x, y, width: 0, height },
  { x: x + width, y, width: 0, height },
];

export const checkDrawing = (
  drawing: Drawing,
  clouds: Cloud[],
): CheckResult => {
  const { icons, texts, groups, boxes, lines, parents } = drawing;
  const problems: string[] = [];
  const isInside = (id: string, ancestor: string): boolean => {
    const seen = new Set<string>();
    for (
      let current = parents.get(id);
      current !== undefined;
      current = parents.get(current)
    ) {
      if (current === ancestor) return true;
      if (seen.has(current)) return false;
      seen.add(current);
    }
    return false;
  };

  for (const { name, shapes } of [...icons, ...groups]) {
    const missing = shapes.filter((shape) =>
      clouds.some((cloud) => cloud.isUnknownOwnShape(shape)),
    );
    for (const shape of missing)
      problems.push(`無いアイコン: ${name}（${shape}）`);
  }

  const solidBoxes = boxes.filter(
    (box) =>
      ![...icons, ...groups, ...boxes].some(
        ({ rect }) => contains(box.rect, rect) && !contains(rect, box.rect),
      ),
  );

  const routes = lines.flatMap((line) => {
    if (!line.points) {
      problems.push(
        `道が書かれていない線: ${line.name}（曲がる点を書くまで、重なりを調べられない）`,
      );
      return [];
    }
    return [{ ...line, segments: toSegments(line.points) }];
  });

  for (const line of routes) {
    for (const text of texts) {
      const rect = inflate(text.rect, -TOUCHING);
      if (line.segments.some((segment) => crossesRect(segment, rect))) {
        problems.push(`線と文字が重なる: ${line.name} と ${quote(text)}`);
      }
    }
    for (const icon of icons) {
      const rect = inflate(icon.rect, -TOUCHING);
      if (line.segments.some((segment) => crossesRect(segment, rect))) {
        problems.push(`線がアイコンを貫く: ${line.name} と ${icon.name}`);
      }
    }
    for (const box of solidBoxes) {
      const rect = inflate(box.rect, -TOUCHING);
      if (line.segments.some((segment) => crossesRect(segment, rect))) {
        problems.push(`線が箱を貫く: ${line.name} と ${box.name}`);
      }
    }
    for (const group of groups) {
      const border = toSegments([
        { x: group.rect.x, y: group.rect.y },
        { x: right(group.rect), y: group.rect.y },
        { x: right(group.rect), y: bottom(group.rect) },
        { x: group.rect.x, y: bottom(group.rect) },
        { x: group.rect.x, y: group.rect.y },
      ]);
      const isAlong = line.segments.some((segment) =>
        border.some(
          (edge) => parallelOverlapLength(segment, edge, 4) > LINE_GAP,
        ),
      );
      if (isAlong)
        problems.push(`線が枠の線に重なる: ${line.name} と ${group.name}`);
      const badge = clouds
        .map((cloud) => cloud.findGroupBadge(group.shapes, group.rect))
        .find((rect) => rect !== undefined);
      if (
        badge &&
        line.segments.some((segment) => crossesRect(segment, badge))
      ) {
        problems.push(`線が枠の印に重なる: ${line.name} と ${group.name}`);
      }
    }
  }
  for (const [a, b] of pairs(routes)) {
    const isShared = a.segments.some((one) =>
      b.segments.some(
        (other) => parallelOverlapLength(one, other, LINE_GAP) > LINE_GAP,
      ),
    );
    if (isShared)
      problems.push(`線どうしが同じ道を通る: ${a.name} と ${b.name}`);
  }

  for (const [a, b] of pairs(texts)) {
    if (overlaps(inflate(a.rect, -TOUCHING), inflate(b.rect, -TOUCHING))) {
      problems.push(`文字どうしが重なる: ${quote(a)} と ${quote(b)}`);
    }
  }
  for (const text of texts) {
    for (const icon of icons) {
      const isOther = text.id !== icon.id;
      if (isOther && overlaps(inflate(text.rect, -TOUCHING), icon.rect)) {
        problems.push(`文字がアイコンに重なる: ${quote(text)} と ${icon.name}`);
      }
    }
    for (const group of groups) {
      if (
        edgesOf(group.rect).some((edge) =>
          overlaps(inflate(text.rect, -TOUCHING), inflate(edge, 0.5)),
        )
      ) {
        problems.push(`文字が枠の線に重なる: ${quote(text)} と ${group.name}`);
      }
    }
  }
  for (const [a, b] of pairs(icons)) {
    if (overlaps(a.rect, b.rect))
      problems.push(`アイコンどうしが重なる: ${a.name} と ${b.name}`);
  }
  for (const box of boxes) {
    const own = texts.find(({ id }) => id === box.id);
    if (!own) continue;
    const rect = inflate(own.rect, -TOUCHING);
    if (overlaps(box.rect, rect) && !contains(box.rect, rect))
      problems.push(`文字が箱からはみ出す: ${quote(own)}`);
  }
  for (const [index, box] of solidBoxes.entries()) {
    for (const other of [...icons, ...solidBoxes.slice(index + 1)]) {
      if (overlaps(inflate(box.rect, -TOUCHING), other.rect))
        problems.push(`箱が重なる: ${box.name} と ${other.name}`);
    }
    for (const text of texts) {
      const rect = inflate(text.rect, -TOUCHING);
      if (
        text.id !== box.id &&
        overlaps(box.rect, rect) &&
        !contains(box.rect, rect)
      )
        problems.push(`文字が箱の線に重なる: ${quote(text)} と ${box.name}`);
    }
  }
  for (const [a, b] of pairs(groups)) {
    const isNested = contains(a.rect, b.rect) || contains(b.rect, a.rect);
    if (overlaps(a.rect, b.rect) && !isNested)
      problems.push(`枠どうしが重なる: ${a.name} と ${b.name}`);
  }
  for (const group of groups) {
    for (const item of [
      ...icons.map(({ id, name, rect }) => ({ id, name, rect })),
      ...groups.map(({ id, name, rect }) => ({ id, name, rect })),
      ...boxes.map(({ id, name, rect }) => ({ id, name, rect })),
      ...texts.map((text) => ({
        id: text.id,
        name: quote(text),
        rect: text.rect,
      })),
    ]) {
      if (isInside(item.id, group.id) && !contains(group.rect, item.rect)) {
        problems.push(`枠からはみ出す: ${item.name}（枠は ${group.name}）`);
      }
    }
    for (const icon of icons) {
      const isStraddling =
        overlaps(icon.rect, group.rect) && !contains(group.rect, icon.rect);
      if (isStraddling && !isInside(icon.id, group.id)) {
        problems.push(
          `枠の線がアイコンに重なる: ${icon.name} と ${group.name}`,
        );
      }
    }
  }

  const needsVisualCheck: string[] = [];
  if (icons.length > MAX_ICONS) {
    needsVisualCheck.push(
      `アイコンが ${icons.length} 個ある。${MAX_ICONS} 個を超えたら、図を分ける`,
    );
  }
  const crossings = countCrossings(routes.map(({ points }) => points ?? []));
  if (crossings > 0)
    needsVisualCheck.push(
      `線が ${crossings} か所で交わる。画像で見て、読み取れるかを確かめる`,
    );
  return { problems: [...new Set(problems)], needsVisualCheck };
};
