import type { Span } from "./groupCells.ts";
import { GROUP_PADDING } from "./sizes.ts";

const TRACK_STEP = 12;

/** 列か行の、片方の向きの置き場所。tracks は線を通せる位置 */
export interface Axis {
  cellSpans: Map<number, Span>;
  groupStarts: Map<string, number>;
  groupEnds: Map<string, number>;
  tracks: number[];
}

export interface GroupOnAxis {
  id: string;
  span: Span;
  depth: number;
}

interface AxisSizes {
  count: number;
  groups: GroupOnAxis[];
  sizeOf: (index: number) => number;
  channelOf: (index: number) => number;
  openPaddingOf: (groupId: string) => number;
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

class AxisBuilder {
  readonly axis: Axis = {
    cellSpans: new Map(),
    groupStarts: new Map(),
    groupEnds: new Map(),
    tracks: [],
  };
  private at = 0;
  private readonly sizes: AxisSizes;

  constructor(sizes: AxisSizes) {
    this.sizes = sizes;
  }

  closeGroupsEndingAt(index: number): void {
    const innermostFirst = matchingGroupsOutermostFirst(
      this.sizes.groups,
      (span) => span.end === index,
    ).reverse();
    for (const siblings of innermostFirst) {
      this.axis.tracks.push(this.at + GROUP_PADDING / 2);
      this.at += GROUP_PADDING;
      for (const { id } of siblings) this.axis.groupEnds.set(id, this.at);
    }
  }

  addChannel(index: number): void {
    const width = this.sizes.channelOf(index);
    for (
      let track = this.at + TRACK_STEP;
      track <= this.at + width - TRACK_STEP;
      track += TRACK_STEP
    ) {
      this.axis.tracks.push(track);
    }
    this.at += width;
  }

  openGroupsStartingAt(index: number): void {
    const { groups, openPaddingOf } = this.sizes;
    const outermostFirst = matchingGroupsOutermostFirst(
      groups,
      (span) => span.start === index,
    );
    for (const siblings of outermostFirst) {
      for (const { id } of siblings) this.axis.groupStarts.set(id, this.at);
      this.at += Math.max(...siblings.map(({ id }) => openPaddingOf(id)));
      this.axis.tracks.push(this.at - GROUP_PADDING / 2);
    }
  }

  addCell(index: number): void {
    const start = this.at;
    this.at += this.sizes.sizeOf(index);
    this.axis.cellSpans.set(index, { start, end: this.at });
  }
}

export const placeAxis = (sizes: AxisSizes): Axis => {
  const { count } = sizes;
  const builder = new AxisBuilder(sizes);
  for (let index = 1; index <= count; index++) {
    builder.closeGroupsEndingAt(index - 1);
    builder.addChannel(index);
    builder.openGroupsStartingAt(index);
    builder.addCell(index);
  }
  builder.closeGroupsEndingAt(count);
  builder.addChannel(count + 1);
  return builder.axis;
};
