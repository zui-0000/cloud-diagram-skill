import { type Rect, contains, overlaps } from "../geometry.ts";
import type { DrawnBox, Drawing } from "../read/drawing.ts";
import { quote, shrink } from "./shared.ts";

const sticksOut = (box: Rect, rect: Rect): boolean =>
  overlaps(box, rect) && !contains(box, rect);

/** ほかのものを囲んでいる箱は、枠として使われているので外す */
export const findSolidBoxes = ({ icons, groups, boxes }: Drawing): DrawnBox[] =>
  boxes.filter(
    (box) =>
      ![...icons, ...groups, ...boxes].some(
        ({ rect }) => contains(box.rect, rect) && !contains(rect, box.rect),
      ),
  );

export const checkBoxes = (
  { icons, texts, boxes }: Drawing,
  solidBoxes: DrawnBox[],
): string[] => [
  ...boxes.flatMap((box) => {
    const own = texts.find(({ id }) => id === box.id);
    return own && sticksOut(box.rect, shrink(own.rect))
      ? [`文字が箱からはみ出す: ${quote(own)}`]
      : [];
  }),
  ...solidBoxes.flatMap((box, index) => [
    ...[...icons, ...solidBoxes.slice(index + 1)]
      .filter((other) => overlaps(shrink(box.rect), other.rect))
      .map((other) => `箱が重なる: ${box.name} と ${other.name}`),
    ...texts
      .filter(
        (text) => text.id !== box.id && sticksOut(box.rect, shrink(text.rect)),
      )
      .map((text) => `文字が箱の線に重なる: ${quote(text)} と ${box.name}`),
  ]),
];
