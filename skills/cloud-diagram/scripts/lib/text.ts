export const FONT_FAMILY =
  "Hiragino Sans, Noto Sans JP, Noto Sans CJK JP, Yu Gothic UI, Meiryo, sans-serif";

/** draw.io が html=0 の文字を並べる行の高さ */
const LINE_HEIGHT = 1.2;

const estimateWidthRatio = (character: string): number => {
  if (
    /[\u00d7\u00f7\u1100-\u115f\u2014\u2015\u2025\u2026\u203b\u2190-\u22ff\u2460-\u24ff\u25a0-\u266f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6\u{20000}-\u{3ffff}]/u.test(
      character,
    )
  )
    return 1;
  if (/\p{Extended_Pictographic}/u.test(character) && !/\d/.test(character))
    return 1;
  if (/[MW@%]/.test(character)) return 0.95;
  if (/[A-Z]/.test(character)) return 0.74;
  if (/[mw]/.test(character)) return 0.88;
  if (/[iljI.,:;'|!]/.test(character)) return 0.34;
  if (/[\s()[\]{}/ftr-]/.test(character)) return 0.42;
  return 0.63;
};

export const measureLine = (line: string, fontSize: number): number =>
  Array.from(line).reduce(
    (total, character) => total + estimateWidthRatio(character),
    0,
  ) * fontSize;

export const measure = (
  text: string,
  fontSize: number,
): { width: number; height: number } => {
  const lines = text.split("\n");
  return {
    width: Math.ceil(
      Math.max(...lines.map((line) => measureLine(line, fontSize))),
    ),
    height: Math.ceil(lines.length * fontSize * LINE_HEIGHT),
  };
};

const segmenter = new Intl.Segmenter("ja", { granularity: "word" });

const CANNOT_START = /^[、。，．・：；）」』】〉》！？ー)\]},.:;!?%]/;
const CANNOT_END = /[（「『【〈《([{]$/;
const SUFFIX = /^[者先用中後前別側内外上下化性的時]$/;
const PARTICLE = /^[ぁ-ん]{1,3}$/;

const splitIntoPhrases = (text: string): string[] => {
  const phrases: string[] = [];
  for (const { segment } of segmenter.segment(text)) {
    const last = phrases.at(-1);
    const joins =
      last !== undefined &&
      !last.endsWith(" ") &&
      (segment === " " ||
        CANNOT_START.test(segment) ||
        CANNOT_END.test(last) ||
        (SUFFIX.test(segment) && /\p{Script=Han}$/u.test(last)) ||
        (PARTICLE.test(segment) && !/[、。]$/.test(last)) ||
        (/^[\w.+/-]+$/.test(segment) && /[\w.+/:-]$/.test(last)));
    if (joins) phrases[phrases.length - 1] = last + segment;
    else phrases.push(segment);
  }
  return phrases;
};

const wrapPieces = (
  pieces: string[],
  maxWidth: number,
  fontSize: number,
): string => {
  const lines = [""];
  for (const piece of pieces) {
    const current = lines[lines.length - 1] ?? "";
    const isTooWide =
      measureLine((current + piece).trimEnd(), fontSize) > maxWidth;
    if (current !== "" && isTooWide) lines.push(piece);
    else lines[lines.length - 1] = current + piece;
  }
  return lines.map((line) => line.trim()).join("\n");
};

/** draw.io が図形の中で折り返すときと同じ。全角の文字は、言葉の途中でも折る */
export const wrapAnywhere = (
  text: string,
  maxWidth: number,
  fontSize: number,
): string =>
  text
    .split("\n")
    .map((paragraph) =>
      wrapPieces(
        paragraph.match(/[\u0021-\u024f]+|[^\u0021-\u024f]/gu) ?? [],
        maxWidth,
        fontSize,
      ),
    )
    .join("\n");

export const wrap = (
  text: string,
  maxWidth: number,
  fontSize: number,
): string =>
  text
    .split("\n")
    .map((paragraph) =>
      wrapPieces(splitIntoPhrases(paragraph), maxWidth, fontSize),
    )
    .join("\n");
