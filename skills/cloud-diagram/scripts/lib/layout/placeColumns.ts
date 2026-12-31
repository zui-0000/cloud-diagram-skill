import type { FlowSpec, GroupSpec, NodeSpec } from "../spec/types.ts";
import { flowLabelSize } from "./flowLabelSize.ts";
import type { GroupCells } from "./groupCells.ts";
import { titleLeftOf, titleSizeOf } from "./groupTitle.ts";
import { type Contents, groupsOn, lastIndexOf } from "./measureContents.ts";
import { type Axis, placeAxis } from "./placeAxis.ts";
import { COLUMN_GAP, GROUP_PADDING, GROUP_TITLE_SIDE, SLOT } from "./sizes.ts";

const VERTICAL_LABEL_MARGIN = 10;
const HORIZONTAL_LABEL_MARGIN = 28;
const GAP_BETWEEN_TITLE_AND_LINE = 12;

interface FlowEnds {
  flow: FlowSpec;
  from: NodeSpec["at"];
  to: NodeSpec["at"];
}

const findFlowEnds = ({ spec }: Contents): FlowEnds[] => {
  const positions = new Map(spec.nodes.map(({ id, at }) => [id, at]));
  return spec.flows.flatMap((flow) => {
    const from = positions.get(flow.from);
    const to = positions.get(flow.to);
    return from && to ? [{ flow, from, to }] : [];
  });
};

const widthForVerticalLabel = (flow: FlowSpec): number => {
  const roomBesideLine = flowLabelSize(flow).width + VERTICAL_LABEL_MARGIN;
  return (roomBesideLine - GROUP_PADDING) * 2;
};

const widthForGroupTitle = (
  group: GroupSpec,
  { cloud, groupCells }: Contents,
): number => {
  const columns = groupCells.get(group.id)?.columns;
  if (!columns) return 0;
  const otherColumns = (columns.end - columns.start) * (SLOT + COLUMN_GAP);
  return (
    titleLeftOf(group, cloud) +
    titleSizeOf(group, cloud).width +
    GROUP_TITLE_SIDE -
    GROUP_PADDING * 2 -
    otherColumns
  );
};

const columnWidth = (
  column: number,
  contents: Contents,
  flows: FlowEnds[],
): number =>
  Math.max(
    SLOT,
    ...flows
      .filter(({ from, to }) => from[0] === column && to[0] === column)
      .map(({ flow }) => widthForVerticalLabel(flow)),
    ...contents.spec.groups
      .filter(({ id }) => contents.groupCells.get(id)?.columns.end === column)
      .map((group) => widthForGroupTitle(group, contents)),
    ...contents.nodes
      .filter(({ spec }) => spec.at[0] === column)
      .flatMap(({ nameSize, roleSize }) => [nameSize.width, roleSize.width]),
    ...contents.notes
      .filter(({ at }) => at[0] === column)
      .map(({ size }) => size.width),
  );

/** 左の列との間に、横の線の文字を置くために要る幅 */
const roomForLabels = (
  column: number,
  { groupCells }: Contents,
  flows: FlowEnds[],
  widthOf: (column: number) => number,
): number => {
  const hasGroupBorder = [...groupCells.values()].some(
    ({ columns }) => columns.start === column || columns.end === column - 1,
  );
  const besideIcons = hasGroupBorder
    ? 0
    : (widthOf(column) + widthOf(column - 1)) / 2 - SLOT;
  const rooms = flows
    .filter(
      ({ from, to }) =>
        from[1] === to[1] &&
        Math.abs(from[0] - to[0]) === 1 &&
        Math.max(from[0], to[0]) === column,
    )
    .map(({ flow }) => flowLabelSize(flow).width)
    .filter((width) => width > 0)
    .map((width) => width + HORIZONTAL_LABEL_MARGIN - besideIcons);
  return Math.max(...rooms, 0);
};

const isEnteredFromAbove = (
  { columns, rows, descendants }: GroupCells,
  flows: FlowEnds[],
): boolean =>
  flows.some(
    ({ flow, from, to }) =>
      from[0] === columns.start &&
      to[0] === columns.start &&
      Math.min(from[1], to[1]) < rows.start &&
      descendants.has(from[1] < to[1] ? flow.to : flow.from),
  );

/** 上から枠に入る線が枠の名前を貫かないように、枠の左を広げる */
const leftPaddingClearingTitle = (
  id: string,
  { spec, cloud, groupCells }: Contents,
  flows: FlowEnds[],
  widthOf: (column: number) => number,
): number => {
  const cells = groupCells.get(id);
  const group = spec.groups.find((other) => other.id === id);
  if (!cells || !group || !isEnteredFromAbove(cells, flows))
    return GROUP_PADDING;
  const column = cells.columns.start;
  const innerDepths = new Set(
    [...groupCells.values()]
      .filter(
        (other) =>
          cells.descendants.has(other.id) && other.columns.start === column,
      )
      .map(({ depth }) => depth),
  );
  const toCenter = widthOf(column) / 2 + innerDepths.size * GROUP_PADDING;
  const titleRight =
    titleLeftOf(group, cloud) + titleSizeOf(group, cloud).width;
  return Math.max(
    GROUP_PADDING,
    titleRight + GAP_BETWEEN_TITLE_AND_LINE - toCenter,
  );
};

export const placeColumns = (contents: Contents): Axis => {
  const count = lastIndexOf(0, contents);
  const flows = findFlowEnds(contents);
  const widthOf = (column: number): number =>
    columnWidth(column, contents, flows);
  return placeAxis({
    count,
    groups: groupsOn("columns", contents),
    sizeOf: widthOf,
    channelOf: (index) =>
      index === 1 || index === count + 1
        ? COLUMN_GAP
        : Math.max(COLUMN_GAP, roomForLabels(index, contents, flows, widthOf)),
    openPaddingOf: (id) =>
      leftPaddingClearingTitle(id, contents, flows, widthOf),
  });
};
