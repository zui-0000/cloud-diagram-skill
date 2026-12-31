import { type Point, bottom, right } from "../geometry.ts";
import type { PlacedNode } from "../layout/types.ts";

export type Side = "left" | "right" | "top" | "bottom";

export interface Port {
  side: Side;
  offsetFromCenter: number;
  lineEnd: Point;
  firstTurn: Point;
}

const STUB = 12;
const PORT_GAP = 10;
const OFFSETS = [0, -14, 14];
const GAP_BELOW_LABEL = 5;
const OFF_CENTER_COST = 8;

const SIDE_COST: Record<"from" | "to", Record<Side, number>> = {
  from: { right: 0, bottom: 40, top: 40, left: 60 },
  to: { left: 0, top: 40, bottom: 40, right: 60 },
};

export const portsOf = ({ icon, nameAndRoleRect }: PlacedNode): Port[] =>
  OFFSETS.flatMap((offset): Port[] => {
    const x = icon.x + icon.width / 2 + offset;
    const y = icon.y + icon.height / 2 + offset;
    const below = bottom(nameAndRoleRect) + GAP_BELOW_LABEL;
    return [
      {
        side: "right",
        offsetFromCenter: offset,
        lineEnd: { x: right(icon), y },
        firstTurn: { x: right(icon) + STUB, y },
      },
      {
        side: "left",
        offsetFromCenter: offset,
        lineEnd: { x: icon.x, y },
        firstTurn: { x: icon.x - STUB, y },
      },
      {
        side: "top",
        offsetFromCenter: offset,
        lineEnd: { x, y: icon.y },
        firstTurn: { x, y: icon.y - STUB },
      },
      {
        side: "bottom",
        offsetFromCenter: offset,
        lineEnd: { x, y: below },
        firstTurn: { x, y: below + STUB },
      },
    ];
  });

export const costOfPort = (end: "from" | "to", port: Port): number =>
  SIDE_COST[end][port.side] +
  (port.offsetFromCenter === 0 ? 0 : OFF_CENTER_COST);

export const isSamePlace = (a: Port, b: Port): boolean =>
  Math.hypot(a.lineEnd.x - b.lineEnd.x, a.lineEnd.y - b.lineEnd.y) < PORT_GAP;
