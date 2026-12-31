import { checkReferences, checkSteps } from "./checkSpec.ts";
import {
  fail,
  isPositiveInteger,
  readAt,
  readFields,
  readList,
  readOptionalText,
  readText,
  readTexts,
} from "./readFields.ts";
import type {
  DiagramSpec,
  FlowSpec,
  GroupSpec,
  NodeSpec,
  NoteSpec,
} from "./types.ts";

const readNode = (value: unknown, index: number): NodeSpec => {
  const where = `nodes[${index}]`;
  const fields = readFields(value, where, ["id", "icon", "name", "role", "at"]);
  const role = readOptionalText(fields, "role", where);
  const name = readText(fields, "name", where);
  if (name.split("\n").length > 2) fail(where, "name は 2 行までにする");
  return {
    id: readText(fields, "id", where),
    icon: readText(fields, "icon", where),
    name,
    ...(role === undefined ? {} : { role }),
    at: readAt(fields, where),
  };
};

const readGroup = (value: unknown, index: number): GroupSpec => {
  const where = `groups[${index}]`;
  const fields = readFields(value, where, ["id", "kind", "label", "contains"]);
  const label = readOptionalText(fields, "label", where);
  const contains = readTexts(fields, "contains", where);
  if (contains.length === 0)
    fail(where, "contains に、中に入れるものの id を書く");
  return {
    id: readText(fields, "id", where),
    kind: readText(fields, "kind", where),
    ...(label === undefined ? {} : { label }),
    contains,
  };
};

const readFlow = (value: unknown, index: number): FlowSpec => {
  const where = `flows[${index}]`;
  const fields = readFields(value, where, [
    "from",
    "to",
    "label",
    "step",
    "kind",
  ]);
  const label = readOptionalText(fields, "label", where);
  const step = fields["step"];
  const kind = fields["kind"] ?? "main";
  if (step !== undefined && !isPositiveInteger(step))
    return fail(where, "step は 1 以上の整数で書く");
  if (kind !== "main" && kind !== "sub")
    return fail(where, "kind は main か sub にする");
  if (kind === "main" && step === undefined)
    return fail(
      where,
      "main の線には step を付ける。補助の線なら kind を sub にする",
    );
  return {
    from: readText(fields, "from", where),
    to: readText(fields, "to", where),
    ...(label === undefined ? {} : { label }),
    ...(step === undefined ? {} : { step }),
    kind,
  };
};

const readNote = (value: unknown, index: number): NoteSpec => {
  const where = `notes[${index}]`;
  const fields = readFields(value, where, ["text", "at"]);
  return { text: readText(fields, "text", where), at: readAt(fields, where) };
};

export const readSpec = (value: unknown): DiagramSpec => {
  const fields = readFields(value, "図", [
    "cloud",
    "title",
    "summary",
    "nodes",
    "groups",
    "flows",
    "notes",
    "steps",
    "subLabel",
  ]);
  const spec: DiagramSpec = {
    cloud: readOptionalText(fields, "cloud", "図") ?? "aws",
    title: readText(fields, "title", "図"),
    summary: readText(fields, "summary", "図"),
    nodes: readList(fields, "nodes", "図").map(readNode),
    groups: readList(fields, "groups", "図").map(readGroup),
    flows: readList(fields, "flows", "図").map(readFlow),
    notes: readList(fields, "notes", "図").map(readNote),
    steps: readTexts(fields, "steps", "図"),
    subLabel: readOptionalText(fields, "subLabel", "図") ?? "補助",
  };
  if (spec.nodes.length === 0) fail("図", "nodes が空");
  checkReferences(spec);
  checkSteps(spec);
  return spec;
};
