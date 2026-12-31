import { contains, overlaps } from "../geometry.ts";
import type { Drawing } from "../read/drawing.ts";
import { pairs, quote } from "./shared.ts";

const isInside = (
  id: string,
  ancestor: string,
  parents: Map<string, string>,
): boolean => {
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

export const checkGroups = (drawing: Drawing): string[] => {
  const { icons, texts, groups, boxes, parents } = drawing;
  const items = [
    ...icons,
    ...groups,
    ...boxes,
    ...texts.map((text) => ({ ...text, name: quote(text) })),
  ];
  return [
    ...pairs(groups)
      .filter(
        ([a, b]) =>
          overlaps(a.rect, b.rect) &&
          !contains(a.rect, b.rect) &&
          !contains(b.rect, a.rect),
      )
      .map(([a, b]) => `枠どうしが重なる: ${a.name} と ${b.name}`),
    ...groups.flatMap((group) => [
      ...items
        .filter(
          ({ id, rect }) =>
            isInside(id, group.id, parents) && !contains(group.rect, rect),
        )
        .map(({ name }) => `枠からはみ出す: ${name}（枠は ${group.name}）`),
      ...icons
        .filter(
          ({ id, rect }) =>
            overlaps(rect, group.rect) &&
            !contains(group.rect, rect) &&
            !isInside(id, group.id, parents),
        )
        .map(
          ({ name }) => `枠の線がアイコンに重なる: ${name} と ${group.name}`,
        ),
    ]),
  ];
};
