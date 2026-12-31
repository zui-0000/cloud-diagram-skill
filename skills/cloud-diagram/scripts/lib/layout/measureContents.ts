import type { Cloud, IconStyle } from "../../providers/cloud.ts";
import {
  type DiagramSpec,
  type NodeSpec,
  type NoteSpec,
  SpecError,
} from "../spec/types.ts";
import { measure, wrap } from "../text.ts";
import { findIconStyle } from "./findIconStyle.ts";
import type { GroupCells } from "./groupCells.ts";
import type { GroupOnAxis } from "./placeAxis.ts";
import { FONT_SIZE, type Size } from "./sizes.ts";

const NAME_WIDTH = 170;
const NOTE_WIDTH = 170;
const NOTE_PADDING = 10;

export interface MeasuredNode {
  spec: NodeSpec;
  iconStyle: IconStyle;
  name: string;
  nameSize: Size;
  role: string;
  roleSize: Size;
}

export interface MeasuredNote {
  at: NoteSpec["at"];
  text: string;
  size: Size;
}

/** 置き場所を決める前の、図に置くものとその大きさ */
export interface Contents {
  spec: DiagramSpec;
  cloud: Cloud;
  groupCells: Map<string, GroupCells>;
  nodes: MeasuredNode[];
  notes: MeasuredNote[];
}

const measureNode = (spec: NodeSpec, cloud: Cloud): MeasuredNode => {
  const iconStyle = findIconStyle(cloud, spec);
  const name = wrap(spec.name, NAME_WIDTH, FONT_SIZE);
  const role =
    spec.role === undefined ? "" : wrap(spec.role, NAME_WIDTH, FONT_SIZE);
  if (name.split("\n").length > 2) {
    throw new SpecError(`${spec.id}: name が 3 行になる。短くする`);
  }
  return {
    spec,
    iconStyle,
    name,
    nameSize: measure(name, FONT_SIZE),
    role,
    roleSize: role === "" ? { width: 0, height: 0 } : measure(role, FONT_SIZE),
  };
};

const measureNote = ({ at, text }: NoteSpec): MeasuredNote => {
  const wrapped = wrap(text, NOTE_WIDTH, FONT_SIZE);
  const { width, height } = measure(wrapped, FONT_SIZE);
  return {
    at,
    text: wrapped,
    size: {
      width: width + NOTE_PADDING * 2,
      height: height + NOTE_PADDING * 2,
    },
  };
};

export const measureContents = (
  spec: DiagramSpec,
  cloud: Cloud,
  groupCells: Map<string, GroupCells>,
): Contents => ({
  spec,
  cloud,
  groupCells,
  nodes: spec.nodes.map((node) => measureNode(node, cloud)),
  notes: spec.notes.map(measureNote),
});

export const groupsOn = (
  axis: "columns" | "rows",
  { groupCells }: Contents,
): GroupOnAxis[] =>
  [...groupCells.values()].map((group) => ({
    id: group.id,
    span: group[axis],
    depth: group.depth,
  }));

/** いちばん右の列（0）か、いちばん下の行（1）の番号 */
export const lastIndexOf = (axis: 0 | 1, { spec }: Contents): number =>
  Math.max(...[...spec.nodes, ...spec.notes].map(({ at }) => at[axis]));
