import { fail } from "./readFields.ts";
import type { DiagramSpec } from "./types.ts";

const collectIds = (spec: DiagramSpec): Set<string> => {
  const ids = new Set<string>();
  for (const { id } of [...spec.nodes, ...spec.groups]) {
    if (ids.has(id)) fail("id", `${id} が 2 回出てくる`);
    ids.add(id);
  }
  return ids;
};

const collectParents = (
  spec: DiagramSpec,
  ids: Set<string>,
): Map<string, string> => {
  const parents = new Map<string, string>();
  for (const group of spec.groups) {
    for (const child of group.contains) {
      if (!ids.has(child))
        fail(`枠 ${group.id}`, `contains の ${child} が無い`);
      const parent = parents.get(child);
      if (parent !== undefined) {
        fail(
          `枠 ${group.id}`,
          `${child} は枠 ${parent} にも入っている。いちばん内側の枠にだけ書く`,
        );
      }
      parents.set(child, group.id);
    }
  }
  return parents;
};

const checkNoLoop = (spec: DiagramSpec, parents: Map<string, string>): void => {
  for (const group of spec.groups) {
    const seen = new Set([group.id]);
    for (
      let parent = parents.get(group.id);
      parent !== undefined;
      parent = parents.get(parent)
    ) {
      if (seen.has(parent))
        fail(`枠 ${group.id}`, "枠どうしが、互いの中に入っている");
      seen.add(parent);
    }
  }
};

const checkFlowEnds = (spec: DiagramSpec): void => {
  const nodeIds = new Set(spec.nodes.map((node) => node.id));
  for (const flow of spec.flows) {
    for (const id of [flow.from, flow.to]) {
      if (!nodeIds.has(id))
        fail(`線 ${flow.from} → ${flow.to}`, `${id} が nodes に無い`);
    }
    if (flow.from === flow.to)
      fail(`線 ${flow.from} → ${flow.to}`, "同じものどうしはつなげない");
  }
};

const checkNoSharedCell = (spec: DiagramSpec): void => {
  const cells = new Map<string, string>();
  for (const { at, name } of [
    ...spec.nodes.map((node) => ({ at: node.at, name: node.id })),
    ...spec.notes.map((note) => ({
      at: note.at,
      name: `注釈「${note.text}」`,
    })),
  ]) {
    const cell = at.join(",");
    const other = cells.get(cell);
    if (other !== undefined)
      fail("at", `[${cell}] で ${other} と ${name} が重なる`);
    cells.set(cell, name);
  }
};

export const checkReferences = (spec: DiagramSpec): void => {
  checkNoLoop(spec, collectParents(spec, collectIds(spec)));
  checkFlowEnds(spec);
  checkNoSharedCell(spec);
};

export const checkSteps = (spec: DiagramSpec): void => {
  const used = new Set(
    spec.flows.flatMap((flow) => (flow.step === undefined ? [] : [flow.step])),
  );
  const numbers = spec.steps.map((_, index) => index + 1);
  const unused = numbers.filter((number) => !used.has(number));
  const unexplained = [...used].filter((number) => number > spec.steps.length);
  if (unused.length > 0)
    fail("steps", `図に出てこない番号がある: ${unused.join("、")}`);
  if (unexplained.length > 0)
    fail("steps", `説明の無い番号がある: ${unexplained.join("、")}`);
};
