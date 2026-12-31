import type { Side } from "./ports.ts";

export const DIRECTIONS: { side: Side; dx: number; dy: number }[] = [
  { side: "right", dx: 1, dy: 0 },
  { side: "left", dx: -1, dy: 0 },
  { side: "bottom", dx: 0, dy: 1 },
  { side: "top", dx: 0, dy: -1 },
];

export const OPPOSITE: Record<Side, Side> = {
  left: "right",
  right: "left",
  top: "bottom",
  bottom: "top",
};

export const directionOf = (side: Side): number =>
  DIRECTIONS.findIndex((direction) => direction.side === side);
