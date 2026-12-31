import { titleSizeOf } from "./groupTitle.ts";
import { type Contents, groupsOn, lastIndexOf } from "./measureContents.ts";
import { type Axis, placeAxis } from "./placeAxis.ts";
import { GROUP_TITLE_TOP, LABEL_GAP, ROW_GAP, SLOT } from "./sizes.ts";

const GROUP_TITLE_MIN_HEIGHT = 40;
const GAP_BELOW_GROUP_TITLE = 14;

const rowHeight = (row: number, { nodes, notes }: Contents): number =>
  Math.max(
    SLOT,
    ...nodes
      .filter(({ spec }) => spec.at[1] === row)
      .map(
        ({ nameSize, roleSize }) =>
          SLOT + LABEL_GAP + nameSize.height + roleSize.height,
      ),
    ...notes.filter(({ at }) => at[1] === row).map(({ size }) => size.height),
  );

const topPaddingForTitle = (id: string, { spec, cloud }: Contents): number => {
  const group = spec.groups.find((other) => other.id === id);
  const height = group ? titleSizeOf(group, cloud).height : 0;
  return Math.max(
    GROUP_TITLE_MIN_HEIGHT,
    GROUP_TITLE_TOP + height + GAP_BELOW_GROUP_TITLE,
  );
};

export const placeRows = (contents: Contents): Axis =>
  placeAxis({
    count: lastIndexOf(1, contents),
    groups: groupsOn("rows", contents),
    sizeOf: (row) => rowHeight(row, contents),
    channelOf: () => ROW_GAP,
    openPaddingOf: (id) => topPaddingForTitle(id, contents),
  });
