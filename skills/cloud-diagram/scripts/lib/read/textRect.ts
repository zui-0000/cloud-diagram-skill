import { type Rect, bottom, centerOf, right } from "../geometry.ts";
import { measure, wrapAnywhere } from "../text.ts";
import { isSwimlane } from "./cellKinds.ts";
import type { Cell } from "./cells.ts";
import { rotateRect } from "./rotation.ts";

/** 上にそろえた html=0 の文字は、draw.io が少し下げて描く */
const PLAIN_TEXT_DROP = 3;

const textRectInside = (cell: Cell, box: Rect): Rect => {
  const fontSize = Number(cell.style.get("fontSize") ?? 12);
  const isText = cell.style.has("text");
  const spacing = (side: string): number =>
    Number(cell.style.get("spacing") ?? 2) +
    Number(cell.style.get(`spacing${side}`) ?? 0);
  const isWrapped = cell.style.get("whiteSpace") === "wrap";
  const innerWidth = box.width - spacing("Left") - spacing("Right");
  const size = measure(
    isWrapped ? wrapAnywhere(cell.value, innerWidth, fontSize) : cell.value,
    fontSize,
  );
  const align = cell.style.get("align") ?? (isText ? "left" : "center");
  const verticalAlign =
    cell.style.get("verticalAlign") ?? (isText ? "top" : "middle");
  const x = {
    left: box.x + spacing("Left"),
    right: right(box) - spacing("Right") - size.width,
    center: box.x + (box.width - size.width) / 2,
  }[align];
  const y = {
    top:
      box.y +
      spacing("Top") +
      (cell.style.get("html") === "1" ? 0 : PLAIN_TEXT_DROP),
    bottom: bottom(box) - spacing("Bottom") - size.height,
    middle: box.y + (box.height - size.height) / 2,
  }[verticalAlign];
  const outside = {
    bottom: { y: bottom(box) + spacing("Top") },
    top: { y: box.y - spacing("Bottom") - size.height },
    middle: {},
  }[cell.style.get("verticalLabelPosition") ?? "middle"];
  const beside = {
    right: { x: right(box) + spacing("Left") },
    left: { x: box.x - spacing("Right") - size.width },
    center: {},
  }[cell.style.get("labelPosition") ?? "center"];
  return { x: x ?? box.x, y: y ?? box.y, ...size, ...outside, ...beside };
};

const DEFAULT_TITLE_BAR_SIZE = 23;

const swimlaneTitleRectOf = (cell: Cell, box: Rect): Rect => {
  const barSize = Number(cell.style.get("startSize") ?? DEFAULT_TITLE_BAR_SIZE);
  if (cell.style.get("horizontal") !== "0")
    return textRectInside(cell, { ...box, height: barSize });
  const bar = { ...box, width: barSize };
  const center = centerOf(bar);
  const unrotatedBar = {
    x: center.x - bar.height / 2,
    y: center.y - bar.width / 2,
    width: bar.height,
    height: bar.width,
  };
  return rotateRect(center, -90, textRectInside(cell, unrotatedBar));
};

export const textRectOf = (cell: Cell, box: Rect): Rect =>
  isSwimlane(cell) ? swimlaneTitleRectOf(cell, box) : textRectInside(cell, box);
