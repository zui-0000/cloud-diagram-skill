import type { Cloud } from "../../providers/cloud.ts";
import { overlaps } from "../geometry.ts";
import type { Drawing } from "../read/drawing.ts";
import { pairs } from "./shared.ts";

export const checkShapeNames = (
  { icons, groups }: Drawing,
  clouds: Cloud[],
): string[] =>
  [...icons, ...groups].flatMap(({ name, shapes }) =>
    shapes
      .filter((shape) => clouds.some((cloud) => cloud.isUnknownOwnShape(shape)))
      .map((shape) => `無いアイコン: ${name}（${shape}）`),
  );

export const checkIconPairs = ({ icons }: Drawing): string[] =>
  pairs(icons)
    .filter(([a, b]) => overlaps(a.rect, b.rect))
    .map(([a, b]) => `アイコンどうしが重なる: ${a.name} と ${b.name}`);
