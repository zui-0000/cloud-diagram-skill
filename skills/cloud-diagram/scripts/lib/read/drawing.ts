import type { Point, Rect } from "../geometry.ts";

export interface DrawnIcon {
  id: string;
  name: string;
  shapes: string[];
  rect: Rect;
  parent: string;
}

export interface DrawnText {
  id: string;
  text: string;
  rect: Rect;
  parent: string;
}

export interface DrawnGroup {
  id: string;
  name: string;
  shapes: string[];
  rect: Rect;
  parent: string;
}

export interface DrawnBox {
  id: string;
  name: string;
  rect: Rect;
  parent: string;
}

export interface DrawnLine {
  name: string;
  points: Point[] | undefined;
}

export interface Drawing {
  icons: DrawnIcon[];
  texts: DrawnText[];
  groups: DrawnGroup[];
  boxes: DrawnBox[];
  lines: DrawnLine[];
  parents: Map<string, string>;
}
