import type { Point, Rect } from "../geometry.ts";

export const escapeXml = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("\n", "&#10;");

const geometry = ({ x, y, width, height }: Rect): string =>
  `<mxGeometry x="${x}" y="${y}" width="${width}" height="${height}" as="geometry"/>`;

export const vertex = (
  id: string,
  value: string,
  style: string,
  rect: Rect,
  parent = "1",
): string =>
  `<mxCell id="${escapeXml(id)}" value="${escapeXml(value)}" style="${escapeXml(style)}" vertex="1" parent="${escapeXml(parent)}">${geometry(rect)}</mxCell>`;

export const relativeTo = (rect: Rect, origin: Point): Rect => ({
  ...rect,
  x: rect.x - origin.x,
  y: rect.y - origin.y,
});
