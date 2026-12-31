import { inflateRawSync } from "node:zlib";

/** 頭には、要素・数 3 種類・文字列の 5 つの大きさが、4 バイトずつ並ぶ */
const HEADER_SIZE = 20;
const SIZE_OFFSETS_BEFORE_TEXTS = [0, 4, 8, 12];
const CLOSE_TAG = 255;
const TEXT_VALUE = 0;

/** いちばん下の 1 ビットは、中に要素があるかの印 */
const elementIndexOf = (tag: number): number => tag >> 1;

/**
 * draw.io の stencils.min.js から、図形の名前だけを読む。
 * 中身は要素・数・文字列に分けて圧縮してあり、並びは stencils.min.js の中の decode 関数で決まっている。数は形の座標なので読まない
 *
 * @param stencil stencils.min.js に詰められている、元の定義の名前（aws4.xml など）
 */
export const readShapeNames = (source: string, stencil: string): string[] => {
  const packed = source.split(`f['${stencil}'] = '`)[1]?.split("'")[0];
  if (!packed) throw new Error(`draw.io の図形の定義に ${stencil} が無い`);

  const data = inflateRawSync(Buffer.from(packed, "base64"));
  const sizes = SIZE_OFFSETS_BEFORE_TEXTS.map((offset) =>
    data.readUInt32BE(offset),
  );
  const [tagsSize = 0] = sizes;
  const tags = data.subarray(HEADER_SIZE, HEADER_SIZE + tagsSize).values();
  const texts = data
    .subarray(HEADER_SIZE + sizes.reduce((total, size) => total + size, 0))
    .toString("utf8")
    .split("\0")
    .values();

  const nextByte = (): number => {
    const { value } = tags.next();
    if (value === undefined) throw new Error(`${stencil} が途中で終わっている`);
    return value;
  };
  const nextText = (): string => {
    const { value } = texts.next();
    if (value === undefined) throw new Error(`${stencil} の文字列が足りない`);
    return value;
  };
  /** 要素と属性の名前は、初めて出てきたときだけ文字列で書かれ、あとは番号で指される */
  const nameAt = (names: string[], index: number): string => {
    if (index === names.length) names.push(nextText());
    const name = names[index];
    if (name === undefined)
      throw new Error(
        `${stencil} の並びが読めない。図形の定義の書き方が違う版かもしれない`,
      );
    return name;
  };

  const elements: string[] = [];
  const attributes: string[] = [];
  const shapes: string[] = [];
  for (const tag of tags) {
    if (tag === CLOSE_TAG) continue;
    const element = nameAt(elements, elementIndexOf(tag));
    const count = nextByte();
    for (let i = 0; i < count; i++) {
      const attribute = nameAt(attributes, nextByte());
      const isText = nextByte() === TEXT_VALUE;
      if (!isText) continue;
      const text = nextText();
      if (element === "shape" && attribute === "name") shapes.push(text);
    }
  }
  return shapes;
};
