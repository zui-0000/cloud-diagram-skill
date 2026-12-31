import { deflateRawSync } from "node:zlib";

import { readShapeNames } from "../readShapeNames.ts";

const TEXT = 0;
const NUMBER = 1;
const CLOSE_TAG = 255;
const openTag = (element: number): number => element << 1;
const emptyTag = (element: number): number => (element << 1) | 1;

const pack = (tags: number[], texts: string[]): string => {
  const numbers = Buffer.from([7, 7, 7]);
  const streams = [
    Buffer.from(tags),
    Buffer.alloc(0),
    Buffer.alloc(0),
    numbers,
    Buffer.from(texts.join("\0")),
  ];
  const header = Buffer.alloc(20);
  streams.forEach((stream, i) => header.writeUInt32BE(stream.length, i * 4));
  const packed = deflateRawSync(Buffer.concat([header, ...streams]));
  return `f['other.xml'] = 'AAAA';\nf['aws4.xml'] = '${packed.toString("base64")}';\n`;
};

/** <shapes name="aws4"><shape name="api gateway" w="7"><path name="線"/></shape><shape w="7" name="lambda"/></shapes> */
const tags = [
  ...[openTag(0), 1, 0, TEXT],
  ...[openTag(1), 2, 0, TEXT, 1, NUMBER],
  ...[emptyTag(2), 1, 0, TEXT],
  CLOSE_TAG,
  ...[emptyTag(1), 2, 1, NUMBER, 0, TEXT],
  CLOSE_TAG,
];
const texts = [
  "shapes",
  "name",
  "aws4",
  "shape",
  "api gateway",
  "w",
  "path",
  "線",
  "lambda",
];

describe("readShapeNames", () => {
  it("図形の名前だけを、書かれた順に読む", () => {
    expect(readShapeNames(pack(tags, texts), "aws4.xml")).toStrictEqual([
      "api gateway",
      "lambda",
    ]);
  });

  it("無いファイルは、名前を言って止まる", () => {
    expect(() => readShapeNames(pack(tags, texts), "aws5.xml")).toThrow(
      "aws5.xml が無い",
    );
  });

  it.each([
    ["属性の途中で切れている", tags.slice(0, 3), texts],
    ["文字列が足りない", tags, texts.slice(0, -1)],
    ["まだ出ていない番号を指している", [openTag(5), 0], texts],
  ])("%s ときは、読めた分だけを返さずに止まる", (_, brokenTags, someTexts) => {
    expect(() =>
      readShapeNames(pack(brokenTags, someTexts), "aws4.xml"),
    ).toThrow("aws4.xml");
  });
});
