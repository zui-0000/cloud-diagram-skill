import type { Cloud, GroupStyle } from "../../providers/cloud.ts";
import { ownValue } from "../ownValue.ts";
import { type GroupSpec, SpecError } from "../spec/types.ts";
import { measure } from "../text.ts";
import { FONT_SIZE, GROUP_TITLE_SIDE, type Size } from "./sizes.ts";

const GAP_AFTER_BADGE = 7;

export const groupStyleOf = (group: GroupSpec, cloud: Cloud): GroupStyle => {
  const kind = ownValue(cloud.groups, group.kind);
  if (kind) return kind;
  throw new SpecError(
    `枠 ${group.id}: kind ${group.kind} は無い。使えるもの: ${Object.keys(cloud.groups).join("、")}`,
  );
};

export const titleLeftOf = (group: GroupSpec, cloud: Cloud): number => {
  const { badgeSize } = groupStyleOf(group, cloud);
  return badgeSize === undefined
    ? GROUP_TITLE_SIDE
    : badgeSize + GAP_AFTER_BADGE;
};

export const titleOf = (group: GroupSpec, cloud: Cloud): string =>
  group.label ?? groupStyleOf(group, cloud).label;

export const titleSizeOf = (group: GroupSpec, cloud: Cloud): Size =>
  measure(titleOf(group, cloud), FONT_SIZE);
