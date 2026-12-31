import type { Rect } from "../lib/geometry.ts";

export interface IconStyle {
  style: string;
  size: number;
}

export interface GroupStyle {
  label: string;
  badgeSize: number | undefined;
  style: string;
}

export interface Cloud {
  findIcon: (name: string) => IconStyle | undefined;
  searchIcons: (word: string) => string[];
  findGroupBadge: (shapes: string[], group: Rect) => Rect | undefined;
  groups: Record<string, GroupStyle>;
  isUnknownOwnShape: (shape: string) => boolean;
}
