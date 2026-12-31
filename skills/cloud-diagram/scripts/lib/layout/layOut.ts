import type { Cloud } from "../../providers/cloud.ts";
import { contains, overlaps, union } from "../geometry.ts";
import { type DiagramSpec, SpecError } from "../spec/types.ts";
import { checkGroupCells, findGroupCells } from "./groupCells.ts";
import { measureContents } from "./measureContents.ts";
import { placeColumns } from "./placeColumns.ts";
import {
  placeGroupsOutermostFirst,
  placeNode,
  placeNote,
} from "./placeContents.ts";
import { placeRows } from "./placeRows.ts";
import type { Layout, PlacedGroup, PlacedNote } from "./types.ts";

const checkNotesOffBorders = (
  notes: PlacedNote[],
  groups: PlacedGroup[],
): void => {
  for (const { id, rect } of groups) {
    const covered = notes.find(
      (note) => overlaps(note.rect, rect) && !contains(rect, note.rect),
    );
    if (covered)
      throw new SpecError(
        `注釈「${covered.text}」が枠 ${id} の線に重なる。at を変える`,
      );
  }
};

export const layOut = (spec: DiagramSpec, cloud: Cloud): Layout => {
  const groupCells = findGroupCells(spec);
  checkGroupCells(spec, groupCells);
  const contents = measureContents(spec, cloud, groupCells);
  const axes = { columns: placeColumns(contents), rows: placeRows(contents) };
  const nodes = contents.nodes.map((node) => placeNode(node, axes));
  const notes = contents.notes.map((note) => placeNote(note, axes));
  const groups = placeGroupsOutermostFirst(contents, axes);
  checkNotesOffBorders(notes, groups);
  return {
    nodes,
    groups,
    notes,
    tracks: { x: axes.columns.tracks, y: axes.rows.tracks },
    bounds: union([
      ...nodes.flatMap(({ icon, nameAndRoleRect }) => [icon, nameAndRoleRect]),
      ...groups.map(({ rect }) => rect),
      ...notes.map(({ rect }) => rect),
    ]),
  };
};
