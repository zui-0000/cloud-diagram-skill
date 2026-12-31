import { type Point, type Rect, bottom, union } from "../geometry.ts";
import type { GroupSpec } from "../spec/types.ts";
import {
  groupStyleOf,
  titleLeftOf,
  titleOf,
  titleSizeOf,
} from "./groupTitle.ts";
import type {
  Contents,
  MeasuredNode,
  MeasuredNote,
} from "./measureContents.ts";
import type { Axis } from "./placeAxis.ts";
import { GROUP_TITLE_TOP, LABEL_GAP, SLOT, type Size } from "./sizes.ts";
import type { PlacedGroup, PlacedNode, PlacedNote } from "./types.ts";

export interface Axes {
  columns: Axis;
  rows: Axis;
}

const topCenterOf = (
  [column, row]: [number, number],
  { columns, rows }: Axes,
): Point => {
  const { start, end } = columns.cellSpans.get(column) ?? { start: 0, end: 0 };
  return {
    x: Math.round((start + end) / 2),
    y: rows.cellSpans.get(row)?.start ?? 0,
  };
};

const centeredAt = (x: number, y: number, { width, height }: Size): Rect => ({
  x: x - width / 2,
  y,
  width,
  height,
});

export const placeNode = (node: MeasuredNode, axes: Axes): PlacedNode => {
  const { spec, iconStyle, name, nameSize, role, roleSize } = node;
  const { x, y } = topCenterOf(spec.at, axes);
  const { size } = iconStyle;
  const icon = centeredAt(x, y + (SLOT - size) / 2, {
    width: size,
    height: size,
  });
  const nameRect = centeredAt(x, y + SLOT + LABEL_GAP, nameSize);
  const roleRect = role ? centeredAt(x, bottom(nameRect), roleSize) : undefined;
  return {
    spec,
    iconStyle,
    icon,
    name,
    nameRect,
    role,
    roleRect,
    nameAndRoleRect: union(roleRect ? [nameRect, roleRect] : [nameRect]),
  };
};

export const placeNote = (
  { at, text, size }: MeasuredNote,
  axes: Axes,
): PlacedNote => {
  const { x, y } = topCenterOf(at, axes);
  return {
    text,
    rect: {
      x: Math.round(x - size.width / 2),
      y: Math.max(y, Math.round(y + SLOT / 2 - size.height / 2)),
      ...size,
    },
  };
};

const placeGroup = (
  group: GroupSpec,
  { spec, cloud }: Contents,
  { columns, rows }: Axes,
): PlacedGroup => {
  const { id } = group;
  const x = columns.groupStarts.get(id) ?? 0;
  const y = rows.groupStarts.get(id) ?? 0;
  const { style, badgeSize } = groupStyleOf(group, cloud);
  return {
    id,
    parent: spec.groups.find((other) => other.contains.includes(id))?.id,
    label: titleOf(group, cloud),
    style,
    rect: {
      x,
      y,
      width: (columns.groupEnds.get(id) ?? 0) - x,
      height: (rows.groupEnds.get(id) ?? 0) - y,
    },
    badge:
      badgeSize === undefined
        ? undefined
        : { x, y, width: badgeSize, height: badgeSize },
    title: {
      x: x + titleLeftOf(group, cloud),
      y: y + GROUP_TITLE_TOP,
      ...titleSizeOf(group, cloud),
    },
  };
};

export const placeGroupsOutermostFirst = (
  contents: Contents,
  axes: Axes,
): PlacedGroup[] => {
  const depthOf = ({ id }: GroupSpec): number =>
    contents.groupCells.get(id)?.depth ?? 0;
  return contents.spec.groups
    .toSorted((a, b) => depthOf(a) - depthOf(b))
    .map((group) => placeGroup(group, contents, axes));
};
