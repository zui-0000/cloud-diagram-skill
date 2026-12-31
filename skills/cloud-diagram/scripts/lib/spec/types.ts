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
