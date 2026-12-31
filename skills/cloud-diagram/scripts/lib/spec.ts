export interface NodeSpec {
  id: string;
  icon: string;
  name: string;
  role?: string;
  at: [column: number, row: number];
}

export interface NoteSpec {
  text: string;
  at: [column: number, row: number];
}

export interface GroupSpec {
  id: string;
  kind: string;
  label?: string;
  contains: string[];
}

export interface FlowSpec {
  from: string;
  to: string;
  label?: string;
  step?: number;
  kind: "main" | "sub";
}

export interface DiagramSpec {
  cloud: string;
  title: string;
  summary: string;
  nodes: NodeSpec[];
  groups: GroupSpec[];
  flows: FlowSpec[];
  notes: NoteSpec[];
  steps: string[];
  subLabel: string;
}

export class SpecError extends Error {}

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const fail = (where: string, message: string): never => {
  throw new SpecError(`${where}: ${message}`);
};

const readFields = (
  value: unknown,
  where: string,
  allowed: string[],
): Fields => {
  if (!isFields(value)) return fail(where, "オブジェクトで書く");
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length > 0)
    fail(where, `知らない欄がある: ${unknown.join("、")}`);
  return value;
};

const readText = (fields: Fields, key: string, where: string): string => {
  const value = fields[key];
  return typeof value === "string" && value.trim() !== ""
    ? value
    : fail(where, `${key} に文字を書く`);
};

const readOptionalText = (
  fields: Fields,
  key: string,
  where: string,
): string | undefined =>
  fields[key] === undefined ? undefined : readText(fields, key, where);

const readList = (fields: Fields, key: string, where: string): unknown[] => {
  const value = fields[key] ?? [];
  return Array.isArray(value) ? value : fail(where, `${key} は配列で書く`);
};

const readTexts = (fields: Fields, key: string, where: string): string[] =>
  readList(fields, key, where).map((value) =>
    typeof value === "string" && value.trim() !== ""
      ? value
      : fail(where, `${key} は文字の配列で書く`),
  );

const isPositiveInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1;

const readAt = (fields: Fields, where: string): [number, number] => {
  const at = fields["at"];
  if (Array.isArray(at) && at.length === 2) {
    const [column, row]: unknown[] = at;
    if (isPositiveInteger(column) && isPositiveInteger(row))
      return [column, row];
  }
  return fail(where, "at は [列, 行] を 1 から始まる整数で書く");
};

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

const checkReferences = (spec: DiagramSpec): void => {
  const nodeIds = new Set(spec.nodes.map((node) => node.id));
  const ids = new Set<string>();
  for (const { id } of [...spec.nodes, ...spec.groups]) {
    if (ids.has(id)) fail("id", `${id} が 2 回出てくる`);
    ids.add(id);
  }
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
  for (const flow of spec.flows) {
    for (const id of [flow.from, flow.to]) {
      if (!nodeIds.has(id))
        fail(`線 ${flow.from} → ${flow.to}`, `${id} が nodes に無い`);
    }
    if (flow.from === flow.to)
      fail(`線 ${flow.from} → ${flow.to}`, "同じものどうしはつなげない");
  }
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

const checkSteps = (spec: DiagramSpec): void => {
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
