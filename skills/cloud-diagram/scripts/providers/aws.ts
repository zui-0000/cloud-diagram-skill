import { readFileSync } from "node:fs";

import type { Rect } from "../lib/geometry.ts";
import { ownValue } from "../lib/ownValue.ts";
import type { Cloud, GroupStyle, IconStyle } from "./cloud.ts";

interface IconList {
  services: Record<string, string>;
  resources: Record<string, string>;
  shapes: string[];
}

const isIconList = (value: unknown): value is IconList =>
  typeof value === "object" &&
  value !== null &&
  "services" in value &&
  "resources" in value &&
  "shapes" in value;

const loadIcons = (): IconList => {
  const path = new URL("../../data/aws-icons.json", import.meta.url);
  const value: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (!isIconList(value)) throw new Error(`${path.pathname} の形が違う`);
  return value;
};

const { services, resources, shapes } = loadIcons();

const PREFIX = "mxgraph.aws4.";
const INK = "#232F3E";
const SERVICE_SIZE = 64;
const RESOURCE_SIZE = 48;

/** ステンシルではなく、draw.io のプログラムが描く形 */
const DRAWN_BY_CODE = [
  "resourceIcon",
  "productIcon",
  "group",
  "groupCenter",
  "group2",
];
const knownShapes = new Set([...shapes, ...DRAWN_BY_CODE]);

const ICONS_OUTSIDE_AWS: Record<string, IconStyle> = {
  github: {
    style: `shape=mxgraph.weblogos.github;fillColor=${INK};strokeColor=none;`,
    size: RESOURCE_SIZE,
  },
};

const findIcon = (name: string): IconStyle | undefined => {
  const service = ownValue(services, name);
  if (service) {
    return {
      style: `shape=${PREFIX}resourceIcon;resIcon=${PREFIX}${name};fillColor=${service};strokeColor=#ffffff;`,
      size: SERVICE_SIZE,
    };
  }
  const resource = ownValue(resources, name);
  if (resource) {
    return {
      style: `shape=${PREFIX}${name};fillColor=${resource};strokeColor=none;`,
      size: RESOURCE_SIZE,
    };
  }
  return ownValue(ICONS_OUTSIDE_AWS, name);
};

/** draw.io が、枠の大きさによらずに描く印の大きさ */
const GROUP_BADGE_SIZE = 25;

const group = (
  label: string,
  icon: string,
  stroke: string,
  font: string,
  more = "",
): GroupStyle => ({
  label,
  badgeSize: GROUP_BADGE_SIZE,
  style: `shape=${PREFIX}group;grIcon=${PREFIX}${icon};strokeColor=${stroke};fontColor=${font};fillColor=none;dashed=0;${more}`,
});

const groups: Record<string, GroupStyle> = {
  "aws-cloud": group("AWS Cloud", "group_aws_cloud_alt", INK, INK),
  account: group("AWS アカウント", "group_account", "#CD2264", "#CD2264"),
  region: group(
    "東京リージョン（ap-northeast-1）",
    "group_region",
    "#00A4A6",
    "#007C7E",
    "dashed=1;",
  ),
  vpc: group("VPC", "group_vpc2", "#8C4FFF", "#6B2FE0"),
  "public-subnet": group(
    "パブリックサブネット",
    "group_security_group",
    "#7AA116",
    "#4B6B08",
    "grStroke=0;fillColor=#F2F6E8;",
  ),
  "private-subnet": group(
    "プライベートサブネット",
    "group_security_group",
    "#00A4A6",
    "#007C7E",
    "grStroke=0;fillColor=#E6F6F7;",
  ),
  "availability-zone": {
    label: "アベイラビリティーゾーン",
    badgeSize: undefined,
    style: "fillColor=none;strokeColor=#147EBA;dashed=1;fontColor=#147EBA;",
  },
};

const isUnknownOwnShape = (shape: string): boolean =>
  shape.startsWith(PREFIX) && !knownShapes.has(shape.slice(PREFIX.length));

const findGroupBadge = (drawn: string[], group: Rect): Rect | undefined => {
  const hasBadge = drawn.some(
    (shape) =>
      shape.startsWith(PREFIX) &&
      !DRAWN_BY_CODE.includes(shape.slice(PREFIX.length)),
  );
  if (!hasBadge) return undefined;
  const isCentered = drawn.includes(`${PREFIX}groupCenter`);
  return {
    x: isCentered ? group.x + (group.width - GROUP_BADGE_SIZE) / 2 : group.x,
    y: group.y,
    width: GROUP_BADGE_SIZE,
    height: GROUP_BADGE_SIZE,
  };
};

const searchIcons = (word: string): string[] => {
  const words = word
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter(Boolean);
  const names = new Set([
    ...Object.keys(services),
    ...Object.keys(resources),
    ...Object.keys(ICONS_OUTSIDE_AWS),
  ]);
  return [...names].filter((name) =>
    words.every((part) => name.includes(part)),
  );
};

export const aws: Cloud = {
  findIcon,
  searchIcons,
  findGroupBadge,
  groups,
  isUnknownOwnShape,
};
