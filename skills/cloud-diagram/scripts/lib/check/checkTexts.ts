import { edgesOf, inflate, overlaps } from "../geometry.ts";
import type { Drawing } from "../read/drawing.ts";
import { pairs, quote, shrink } from "./shared.ts";

export const checkTexts = ({ texts, icons, groups }: Drawing): string[] => [
  ...pairs(texts)
    .filter(([a, b]) => overlaps(shrink(a.rect), shrink(b.rect)))
    .map(([a, b]) => `文字どうしが重なる: ${quote(a)} と ${quote(b)}`),
  ...texts.flatMap((text) => [
    ...icons
      .filter(
        (icon) => text.id !== icon.id && overlaps(shrink(text.rect), icon.rect),
      )
      .map((icon) => `文字がアイコンに重なる: ${quote(text)} と ${icon.name}`),
    ...groups
      .filter((group) =>
        edgesOf(group.rect).some((edge) =>
          overlaps(shrink(text.rect), inflate(edge, 0.5)),
        ),
      )
      .map((group) => `文字が枠の線に重なる: ${quote(text)} と ${group.name}`),
  ]),
];
