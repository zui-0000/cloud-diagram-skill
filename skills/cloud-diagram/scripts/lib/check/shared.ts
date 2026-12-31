import { type Rect, type Segment, crossesRect, inflate } from "../geometry.ts";
import type { DrawnLine, DrawnText } from "../read/drawing.ts";

const TOUCHING = 1;

export interface Route extends DrawnLine {
  segments: Segment[];
}

/** 触れているだけのものを、重なりに数えないようにする */
export const shrink = (rect: Rect): Rect => inflate(rect, -TOUCHING);

export const quote = ({ text }: DrawnText): string =>
  `「${text.replaceAll("\n", " ")}」`;

export const pairs = <T>(items: T[]): [T, T][] =>
  items.flatMap((item, index) =>
    items.slice(index + 1).map((other): [T, T] => [item, other]),
  );

export const passes = (route: Route, rect: Rect): boolean =>
  route.segments.some((segment) => crossesRect(segment, rect));
