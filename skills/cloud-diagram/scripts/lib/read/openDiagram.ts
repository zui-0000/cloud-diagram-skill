import { inflateRawSync } from "node:zlib";

import { type Element, findAll, parseXml } from "./xml.ts";

export const openDiagram = (content: string): Element => {
  const document = parseXml(content);
  const embedded = document.children
    .find(({ tag }) => tag === "svg")
    ?.attributes.get("content");
  if (embedded !== undefined) return openDiagram(embedded);
  const models = findAll(document, "mxGraphModel");
  const diagrams = findAll(document, "diagram");
  if (models.length > 1 || diagrams.length > 1)
    throw new Error("ページが 2 つ以上ある。1 ページずつに分ける");
  if (models[0]) return models[0];
  const compressed = diagrams[0]?.text.trim();
  if (!compressed) throw new Error("draw.io の図のデータが入っていない");
  const xml = inflateRawSync(Buffer.from(compressed, "base64")).toString(
    "utf8",
  );
  return openDiagram(decodeURIComponent(xml));
};
