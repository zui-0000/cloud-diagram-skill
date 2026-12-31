import type { Cloud, GroupStyle, IconStyle } from "../providers/cloud.ts";
import {
  type Rect,
  bottom,
  contains,
  overlaps,
  right,
  union,
} from "./geometry.ts";
import { ownValue } from "./ownValue.ts";
import {
  type DiagramSpec,
  type FlowSpec,
  type GroupSpec,
  type NodeSpec,
  SpecError,
} from "./spec.ts";
import { measure, wrap } from "./text.ts";

export const FONT_SIZE = 12;
export const STEP_SIZE = 18;
export const STEP_FONT_SIZE = 11;
export const STEP_GAP = 5;

const SLOT = 64;
const LABEL_GAP = 6;
const NAME_WIDTH = 170;
const COLUMN_GAP = 60;
const ROW_GAP = 52;
const GROUP_PADDING = 24;
const GROUP_TITLE_MIN_HEIGHT = 40;
const GROUP_TITLE_TOP = 8;
const GROUP_TITLE_SIDE = 8;
const GAP_AFTER_BADGE = 7;
const GAP_BELOW_GROUP_TITLE = 14;
const TRACK_STEP = 12;
const VERTICAL_LABEL_MARGIN = 10;
const NOTE_WIDTH = 170;
const NOTE_PADDING = 10;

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

interface Span {
  start: number;
  end: number;
}

interface GroupCells {
  id: string;
  columns: Span;
  rows: Span;
  depth: number;
  descendants: Set<string>;
}

export const flowLabelSize = (
  flow: FlowSpec,
): { width: number; height: number } => {
  const text =
    flow.label === undefined
      ? { width: 0, height: 0 }
      : measure(flow.label, FONT_SIZE);
  const step = flow.step === undefined ? 0 : STEP_SIZE;
  const gap = step > 0 && text.width > 0 ? STEP_GAP : 0;
  return {
    width: step + gap + text.width,
    height: Math.max(step, text.height),
  };
};

const spanOf = (values: number[]): Span => ({
  start: Math.min(...values),
  end: Math.max(...values),
});

const findGroupCells = (spec: DiagramSpec): Map<string, GroupCells> => {
  const nodes = new Map(spec.nodes.map((node) => [node.id, node]));
  const groups = new Map(spec.groups.map((group) => [group.id, group]));
  const nodesIn = (id: string): NodeSpec[] => {
    const node = nodes.get(id);
    return node ? [node] : (groups.get(id)?.contains ?? []).flatMap(nodesIn);
  };
  const idsIn = (id: string): string[] =>
    (groups.get(id)?.contains ?? []).flatMap((child) => [
      child,
      ...idsIn(child),
    ]);
  const depthOf = (id: string): number => {
    const parent = spec.groups.find((group) => group.contains.includes(id));
    return parent ? depthOf(parent.id) + 1 : 0;
  };
  return new Map(
    spec.groups.map(({ id }) => {
      const members = nodesIn(id);
      return [
        id,
        {
          id,
          columns: spanOf(members.map((node) => node.at[0])),
          rows: spanOf(members.map((node) => node.at[1])),
          depth: depthOf(id),
          descendants: new Set(idsIn(id)),
        },
      ];
    }),
  );
};

const checkNoStrangers = (nodes: NodeSpec[], group: GroupCells): void => {
  const stranger = nodes.find(
    ({ id, at: [column, row] }) =>
      !group.descendants.has(id) &&
      column >= group.columns.start &&
      column <= group.columns.end &&
      row >= group.rows.start &&
      row <= group.rows.end,
  );
  if (stranger) {
    throw new SpecError(
      `枠 ${group.id} の範囲に、入れていない ${stranger.id}（[${stranger.at.join(", ")}]）がある。at を変えるか、contains に足す`,
    );
  }
};

const checkNoOverlap = (group: GroupCells, other: GroupCells): void => {
  const isNested =
    group.descendants.has(other.id) || other.descendants.has(group.id);
  const isApart =
    other.columns.start > group.columns.end ||
    group.columns.start > other.columns.end ||
    other.rows.start > group.rows.end ||
    group.rows.start > other.rows.end;
  if (other !== group && !isNested && !isApart) {
    throw new SpecError(
      `枠 ${group.id} と ${other.id} が重なる。中のものの at を変える`,
    );
  }
};

interface Axis {
  cellSpans: Map<number, Span>;
  groupStarts: Map<string, number>;
  groupEnds: Map<string, number>;
  tracks: number[];
}

interface GroupOnAxis {
  id: string;
  span: Span;
  depth: number;
}

const matchingGroupsOutermostFirst = (
  groups: GroupOnAxis[],
  matches: (span: Span) => boolean,
): GroupOnAxis[][] => {
  const byDepth = Map.groupBy(
    groups.filter(({ span }) => matches(span)),
    ({ depth }) => depth,
  );
  return [...byDepth].sort(([a], [b]) => a - b).map(([, siblings]) => siblings);
};

const placeAxis = (
  count: number,
  sizeOf: (index: number) => number,
  channelOf: (index: number) => number,
  groups: GroupOnAxis[],
  openPaddingOf: (groupId: string) => number,
): Axis => {
  const axis: Axis = {
    cellSpans: new Map(),
    groupStarts: new Map(),
    groupEnds: new Map(),
    tracks: [],
  };
  let at = 0;
  const closeGroupsEndingAt = (index: number): void => {
    const innermostFirst = matchingGroupsOutermostFirst(
      groups,
      (span) => span.end === index,
    ).reverse();
    for (const siblings of innermostFirst) {
      axis.tracks.push(at + GROUP_PADDING / 2);
      at += GROUP_PADDING;
      for (const group of siblings) axis.groupEnds.set(group.id, at);
    }
  };
  const addChannel = (width: number): void => {
    for (
      let track = at + TRACK_STEP;
      track <= at + width - TRACK_STEP;
      track += TRACK_STEP
    ) {
      axis.tracks.push(track);
    }
    at += width;
  };
  const openGroupsStartingAt = (index: number): void => {
    const outermostFirst = matchingGroupsOutermostFirst(
      groups,
      (span) => span.start === index,
    );
    for (const siblings of outermostFirst) {
      for (const group of siblings) axis.groupStarts.set(group.id, at);
      at += Math.max(...siblings.map((group) => openPaddingOf(group.id)));
      axis.tracks.push(at - GROUP_PADDING / 2);
    }
  };
  const addCell = (index: number): void => {
    const size = sizeOf(index);
    axis.cellSpans.set(index, { start: at, end: at + size });
    at += size;
  };

  for (let index = 1; index <= count; index++) {
    closeGroupsEndingAt(index - 1);
    addChannel(channelOf(index));
    openGroupsStartingAt(index);
    addCell(index);
  }
  closeGroupsEndingAt(count);
  addChannel(channelOf(count + 1));
  return axis;
};

const measureNode = (
  node: NodeSpec,
): { name: string; nameSize: Size; role: string; roleSize: Size } => {
  const name = wrap(node.name, NAME_WIDTH, FONT_SIZE);
  const role =
    node.role === undefined ? "" : wrap(node.role, NAME_WIDTH, FONT_SIZE);
  if (name.split("\n").length > 2) {
    throw new SpecError(`${node.id}: name が 3 行になる。短くする`);
  }
  return {
    name,
    nameSize: measure(name, FONT_SIZE),
    role,
    roleSize: role === "" ? { width: 0, height: 0 } : measure(role, FONT_SIZE),
  };
};

interface Size {
  width: number;
  height: number;
}

const measureNote = (text: string): { text: string; size: Size } => {
  const wrapped = wrap(text, NOTE_WIDTH, FONT_SIZE);
  const size = measure(wrapped, FONT_SIZE);
  return {
    text: wrapped,
    size: {
      width: size.width + NOTE_PADDING * 2,
      height: size.height + NOTE_PADDING * 2,
    },
  };
};

const findSimilarIcons = (cloud: Cloud, wrongName: string): string[] => {
  const words = wrongName
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter((word) => word.length > 1 && !["aws", "amazon"].includes(word));
  const matchedWords = (name: string): number =>
    words.filter((word) => name.includes(word)).length;
  const found = new Set(words.flatMap((word) => cloud.searchIcons(word)));
  return [...found].sort(
    (a, b) => matchedWords(b) - matchedWords(a) || a.length - b.length,
  );
};

const findIconStyle = (cloud: Cloud, node: NodeSpec): IconStyle => {
  const icon = cloud.findIcon(node.icon);
  if (icon) return icon;
  const similar = findSimilarIcons(cloud, node.icon).slice(0, 8);
  throw new SpecError(
    `${node.id}: アイコン ${node.icon} は無い${similar.length > 0 ? `。近いもの: ${similar.join("、")}` : ""}`,
  );
};

const groupStyleOf = (group: GroupSpec, cloud: Cloud): GroupStyle => {
  const kind = ownValue(cloud.groups, group.kind);
  if (kind) return kind;
  throw new SpecError(
    `枠 ${group.id}: kind ${group.kind} は無い。使えるもの: ${Object.keys(cloud.groups).join("、")}`,
  );
};

const titleLeftOf = (group: GroupSpec, cloud: Cloud): number => {
  const { badgeSize } = groupStyleOf(group, cloud);
  return badgeSize === undefined
    ? GROUP_TITLE_SIDE
    : badgeSize + GAP_AFTER_BADGE;
};

const titleOf = (group: GroupSpec, cloud: Cloud): string =>
  group.label ?? groupStyleOf(group, cloud).label;

export const layOut = (spec: DiagramSpec, cloud: Cloud): Layout => {
  const cells = findGroupCells(spec);
  for (const group of cells.values()) {
    checkNoStrangers(spec.nodes, group);
    for (const other of cells.values()) checkNoOverlap(group, other);
  }

  const measured = spec.nodes.map((node) => ({
    node,
    iconStyle: findIconStyle(cloud, node),
    ...measureNode(node),
  }));
  const notes = spec.notes.map((note) => ({
    at: note.at,
    ...measureNote(note.text),
  }));
  const all = [...spec.nodes, ...spec.notes];
  const columnCount = Math.max(...all.map(({ at }) => at[0]));
  const rowCount = Math.max(...all.map(({ at }) => at[1]));

  const widthForGroupTitle = (group: GroupSpec): number => {
    const columns = cells.get(group.id)?.columns;
    if (!columns) return 0;
    const title = measure(titleOf(group, cloud), FONT_SIZE).width;
    const otherColumns = (columns.end - columns.start) * (SLOT + COLUMN_GAP);
    return (
      titleLeftOf(group, cloud) +
      title +
      GROUP_TITLE_SIDE -
      GROUP_PADDING * 2 -
      otherColumns
    );
  };
  const nodeById = new Map(spec.nodes.map((node) => [node.id, node]));
  const widthForVerticalLabel = (flow: FlowSpec): number => {
    const roomBesideLine = flowLabelSize(flow).width + VERTICAL_LABEL_MARGIN;
    return (roomBesideLine - GROUP_PADDING) * 2;
  };
  const widthOf = (column: number): number =>
    Math.max(
      SLOT,
      ...spec.flows
        .filter(({ from, to }) =>
          [from, to].every((id) => nodeById.get(id)?.at[0] === column),
        )
        .map(widthForVerticalLabel),
      ...spec.groups
        .filter(({ id }) => cells.get(id)?.columns.end === column)
        .map(widthForGroupTitle),
      ...measured
        .filter(({ node }) => node.at[0] === column)
        .map(({ nameSize, roleSize }) =>
          Math.max(nameSize.width, roleSize.width),
        ),
      ...notes
        .filter(({ at }) => at[0] === column)
        .map(({ size }) => size.width),
    );
  const heightOf = (row: number): number =>
    Math.max(
      SLOT,
      ...measured
        .filter(({ node }) => node.at[1] === row)
        .map(
          ({ nameSize, roleSize }) =>
            SLOT + LABEL_GAP + nameSize.height + roleSize.height,
        ),
      ...notes.filter(({ at }) => at[1] === row).map(({ size }) => size.height),
    );

  const groupsOn = (axis: "columns" | "rows"): GroupOnAxis[] =>
    [...cells.values()].map((group) => ({
      id: group.id,
      span: group[axis],
      depth: group.depth,
    }));

  const labelRoom = (column: number): number => {
    const crossing = [...cells.values()].some(
      ({ columns }) => columns.start === column || columns.end === column - 1,
    );
    const rooms = spec.flows.map((flow) => {
      const from = nodeById.get(flow.from)?.at;
      const to = nodeById.get(flow.to)?.at;
      const { width } = flowLabelSize(flow);
      if (!from || !to || width === 0 || from[1] !== to[1]) return 0;
      const isNextTo =
        Math.abs(from[0] - to[0]) === 1 && Math.max(from[0], to[0]) === column;
      if (!isNextTo) return 0;
      const beside = crossing
        ? 0
        : (widthOf(column) + widthOf(column - 1)) / 2 - SLOT;
      return width + 28 - beside;
    });
    return Math.max(...rooms, 0);
  };

  const leftPaddingClearingTitle = (id: string): number => {
    const cell = cells.get(id);
    const group = spec.groups.find((other) => other.id === id);
    if (!cell || !group) return GROUP_PADDING;
    const { start: column } = cell.columns;
    const isEnteredFromAbove = spec.flows.some((flow) => {
      const from = nodeById.get(flow.from)?.at;
      const to = nodeById.get(flow.to)?.at;
      if (!from || !to || from[0] !== column || to[0] !== column) return false;
      return (
        Math.min(from[1], to[1]) < cell.rows.start &&
        cell.descendants.has(from[1] < to[1] ? flow.to : flow.from)
      );
    });
    if (!isEnteredFromAbove) return GROUP_PADDING;
    const title = measure(titleOf(group, cloud), FONT_SIZE).width;
    const inner = new Set(
      [...cells.values()]
        .filter(
          (other) =>
            cell.descendants.has(other.id) && other.columns.start === column,
        )
        .map(({ depth }) => depth),
    ).size;
    const toCenter = widthOf(column) / 2 + inner * GROUP_PADDING;
    return Math.max(
      GROUP_PADDING,
      titleLeftOf(group, cloud) + title + 12 - toCenter,
    );
  };

  const topPaddingForTitle = (id: string): number => {
    const group = spec.groups.find((other) => other.id === id);
    const height = group ? measure(titleOf(group, cloud), FONT_SIZE).height : 0;
    return Math.max(
      GROUP_TITLE_MIN_HEIGHT,
      GROUP_TITLE_TOP + height + GAP_BELOW_GROUP_TITLE,
    );
  };

  const isOuter = (index: number, count: number): boolean =>
    index === 1 || index === count + 1;
  const columns = placeAxis(
    columnCount,
    widthOf,
    (index) =>
      isOuter(index, columnCount)
        ? COLUMN_GAP
        : Math.max(COLUMN_GAP, labelRoom(index)),
    groupsOn("columns"),
    leftPaddingClearingTitle,
  );
  const rows = placeAxis(
    rowCount,
    heightOf,
    () => ROW_GAP,
    groupsOn("rows"),
    topPaddingForTitle,
  );

  const spanAt = (axis: Axis, index: number): Span =>
    axis.cellSpans.get(index) ?? { start: 0, end: 0 };
  const centerOf = ([column]: [number, number]): number => {
    const { start, end } = spanAt(columns, column);
    return Math.round((start + end) / 2);
  };
  const topOf = ([, row]: [number, number]): number => spanAt(rows, row).start;

  const placedNodes = measured.map(
    ({ node, iconStyle, name, nameSize, role, roleSize }) => {
      const center = centerOf(node.at);
      const top = topOf(node.at);
      const inset = (SLOT - iconStyle.size) / 2;
      const nameRect = {
        x: center - nameSize.width / 2,
        y: top + SLOT + LABEL_GAP,
        width: nameSize.width,
        height: nameSize.height,
      };
      const roleRect = role
        ? {
            x: center - roleSize.width / 2,
            y: bottom(nameRect),
            width: roleSize.width,
            height: roleSize.height,
          }
        : undefined;
      return {
        spec: node,
        iconStyle,
        icon: {
          x: center - iconStyle.size / 2,
          y: top + inset,
          width: iconStyle.size,
          height: iconStyle.size,
        },
        name,
        nameRect,
        role,
        roleRect,
        nameAndRoleRect: union(roleRect ? [nameRect, roleRect] : [nameRect]),
      };
    },
  );

  const placedNotes = notes.map(({ at, text, size }) => ({
    text,
    rect: {
      x: Math.round(centerOf(at) - size.width / 2),
      y: Math.max(
        topOf(at),
        Math.round(topOf(at) + SLOT / 2 - size.height / 2),
      ),
      ...size,
    },
  }));

  const placedGroups = [...spec.groups]
    .sort(
      (a, b) => (cells.get(a.id)?.depth ?? 0) - (cells.get(b.id)?.depth ?? 0),
    )
    .map((group) => {
      const x = columns.groupStarts.get(group.id) ?? 0;
      const y = rows.groupStarts.get(group.id) ?? 0;
      const label = titleOf(group, cloud);
      const size = measure(label, FONT_SIZE);
      const { style, badgeSize } = groupStyleOf(group, cloud);
      return {
        id: group.id,
        parent: spec.groups.find((other) => other.contains.includes(group.id))
          ?.id,
        label,
        style,
        rect: {
          x,
          y,
          width: (columns.groupEnds.get(group.id) ?? 0) - x,
          height: (rows.groupEnds.get(group.id) ?? 0) - y,
        },
        badge:
          badgeSize === undefined
            ? undefined
            : { x, y, width: badgeSize, height: badgeSize },
        title: {
          x: x + titleLeftOf(group, cloud),
          y: y + GROUP_TITLE_TOP,
          width: size.width,
          height: size.height,
        },
      };
    });

  for (const { id, rect } of placedGroups) {
    const covered = placedNotes.find(
      (note) => overlaps(note.rect, rect) && !contains(rect, note.rect),
    );
    if (covered)
      throw new SpecError(
        `注釈「${covered.text}」が枠 ${id} の線に重なる。at を変える`,
      );
  }

  const everything = [
    ...placedNodes.flatMap(({ icon, nameAndRoleRect }) => [
      icon,
      nameAndRoleRect,
    ]),
    ...placedGroups.map(({ rect }) => rect),
    ...placedNotes.map(({ rect }) => rect),
  ];
  const tight = union(everything);
  return {
    nodes: placedNodes,
    groups: placedGroups,
    notes: placedNotes,
    tracks: { x: columns.tracks, y: rows.tracks },
    bounds: {
      x: tight.x,
      y: tight.y,
      width: right(tight) - tight.x,
      height: bottom(tight) - tight.y,
    },
  };
};
