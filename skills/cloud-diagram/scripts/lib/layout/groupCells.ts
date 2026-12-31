import { type DiagramSpec, type NodeSpec, SpecError } from "../spec/types.ts";

export interface Span {
  start: number;
  end: number;
}

export interface GroupCells {
  id: string;
  columns: Span;
  rows: Span;
  depth: number;
  descendants: Set<string>;
}

const spanOf = (values: number[]): Span => ({
  start: Math.min(...values),
  end: Math.max(...values),
});

export const findGroupCells = (spec: DiagramSpec): Map<string, GroupCells> => {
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

export const checkGroupCells = (
  spec: DiagramSpec,
  cells: Map<string, GroupCells>,
): void => {
  for (const group of cells.values()) {
    checkNoStrangers(spec.nodes, group);
    for (const other of cells.values()) checkNoOverlap(group, other);
  }
};
