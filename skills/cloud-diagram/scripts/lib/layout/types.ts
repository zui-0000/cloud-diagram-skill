import type { IconStyle } from "../../providers/cloud.ts";
import type { Rect } from "../geometry.ts";
import type { NodeSpec } from "../spec/types.ts";

export interface PlacedNode {
  spec: NodeSpec;
  iconStyle: IconStyle;
  icon: Rect;
  name: string;
  nameRect: Rect;
  role: string;
  roleRect: Rect | undefined;
  nameAndRoleRect: Rect;
}

export interface PlacedGroup {
  id: string;
  parent: string | undefined;
  label: string;
  style: string;
  rect: Rect;
  title: Rect;
  badge: Rect | undefined;
}

export interface PlacedNote {
  text: string;
  rect: Rect;
}

export interface Layout {
  nodes: PlacedNode[];
  groups: PlacedGroup[];
  notes: PlacedNote[];
  tracks: { x: number[]; y: number[] };
  bounds: Rect;
}
