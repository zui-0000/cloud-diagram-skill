export interface Element {
  tag: string;
  attributes: Map<string, string>;
  children: Element[];
  text: string;
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

export const decode = (text: string): string =>
  text.replace(
    /&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,
    (whole, hex, decimal, name) => {
      if (typeof hex === "string")
        return String.fromCodePoint(Number.parseInt(hex, 16));
      if (typeof decimal === "string")
        return String.fromCodePoint(Number(decimal));
      return ENTITIES[String(name)] ?? whole;
    },
  );

export const parseXml = (xml: string): Element => {
  const root: Element = {
    tag: "",
    attributes: new Map(),
    children: [],
    text: "",
  };
  const stack = [root];
  const pattern =
    /<!--[\s\S]*?-->|<[!?][^>]*>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  for (const [
    ,
    closing,
    tag,
    attributes = "",
    selfClosing,
    text,
  ] of xml.matchAll(pattern)) {
    const parent = stack.at(-1);
    if (!parent) break;
    if (text !== undefined) parent.text += decode(text);
    if (closing !== undefined) {
      if (parent.tag !== closing)
        throw new Error(`XML が壊れている: </${closing}>`);
      stack.pop();
    }
    if (tag === undefined) continue;
    const element: Element = {
      tag,
      attributes: new Map(),
      children: [],
      text: "",
    };
    for (const [, name = "", double, single] of attributes.matchAll(
      /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
    )) {
      element.attributes.set(name, decode(double ?? single ?? ""));
    }
    parent.children.push(element);
    if (!selfClosing) stack.push(element);
  }
  if (stack.length !== 1) throw new Error("XML が途中で終わっている");
  return root;
};

export const findAll = (element: Element, tag: string): Element[] =>
  element.children.flatMap((child) => [
    ...(child.tag === tag ? [child] : []),
    ...findAll(child, tag),
  ]);
