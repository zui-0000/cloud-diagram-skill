import { type Rect, add, pointOnPath } from "../geometry.ts";
import { measure } from "../text.ts";
import { isGroup, isIcon, isPainted, shapesOf } from "./cellKinds.ts";
import { type Cell, numberOf, pointNamed, readCells } from "./cells.ts";
import type { DrawnBox, DrawnGroup, DrawnText, Drawing } from "./drawing.ts";
import { openDiagram } from "./openDiagram.ts";
import { Places } from "./places.ts";
import { boundsAfterRotation } from "./rotation.ts";
import { textRectOf } from "./textRect.ts";

const isShown = (cell: Cell, places: Places): boolean => {
  const parent = places.cell(cell.parent);
  if (!cell.isVisible) return false;
  return !parent || (!parent.isCollapsed && isShown(parent, places));
};

const edgeTextRect = (edge: Cell, places: Places): Rect | undefined => {
  const path = places.pathOf(edge);
  if (!path) return undefined;
  const { geometry } = edge;
  const middle = add(
    pointOnPath(path, numberOf(geometry, "x"), numberOf(geometry, "y")),
    pointNamed(geometry, "offset") ?? { x: 0, y: 0 },
  );
  const size = measure(edge.value, Number(edge.style.get("fontSize") ?? 11));
  return {
    x: middle.x - size.width / 2,
    y: middle.y - size.height / 2,
    ...size,
  };
};

const vertexTextRect = (cell: Cell, places: Places): Rect => {
  const box = places.boxOf(cell);
  return boundsAfterRotation(cell, box, textRectOf(cell, box));
};

const readText = (cell: Cell, places: Places): DrawnText[] => {
  const { id, value: text, parent } = cell;
  if (text === "" || places.isOnUnknownPath(cell)) return [];
  if (!cell.isEdge && !cell.isVertex) return [];
  const rect = cell.isEdge
    ? edgeTextRect(cell, places)
    : vertexTextRect(cell, places);
  return rect ? [{ id, text, rect, parent }] : [];
};

export const readDrawio = (content: string): Drawing => {
  const cells = readCells(openDiagram(content));
  const places = new Places(cells);
  const shown = [...cells.values()].filter((cell) => isShown(cell, places));
  const vertices = shown.filter((cell) => cell.isVertex);
  const edges = shown.filter((cell) => cell.isEdge);

  const nameOf = (id: string | undefined): string => {
    const child = vertices.find(
      ({ parent, value }) => parent === id && value !== "",
    );
    const name = places.cell(id)?.value || child?.value || id || "?";
    return name.replaceAll("\n", " ");
  };
  const toBox = (cell: Cell): DrawnBox => ({
    id: cell.id,
    name: nameOf(cell.id),
    rect: places.visibleBoxOf(cell),
    parent: cell.parent,
  });
  const toShape = (cell: Cell): DrawnGroup => ({
    ...toBox(cell),
    shapes: shapesOf(cell),
  });
  const isBox = (cell: Cell): boolean =>
    !isIcon(cell) &&
    !isGroup(cell) &&
    isPainted(cell) &&
    !places.isOnUnknownPath(cell);

  return {
    icons: vertices.filter(isIcon).map(toShape),
    groups: vertices.filter(isGroup).map(toShape),
    boxes: vertices.filter(isBox).map(toBox),
    texts: shown.flatMap((cell) => readText(cell, places)),
    lines: edges.map((edge) => ({
      name:
        edge.source === undefined && edge.target === undefined
          ? edge.id
          : `${nameOf(edge.source)} → ${nameOf(edge.target)}`,
      points: places.pathOf(edge),
    })),
    parents: new Map(
      shown
        .filter(({ isEdge }) => !isEdge)
        .map(({ id, parent }) => [id, parent]),
    ),
  };
};
