import { type Point, type Rect, add, pointOnPath } from "../geometry.ts";
import { type Cell, numberOf, pointNamed } from "./cells.ts";
import { boundsAfterRotation } from "./rotation.ts";
import { tracePath } from "./tracePath.ts";

const ORIGIN: Point = { x: 0, y: 0 };

/** 箱の場所と線の道。線の上の文字は線の道から、線の道は箱の場所から決まるので、一緒に求める */
export class Places {
  private readonly cells: Map<string, Cell>;
  private readonly boxes = new Map<string, Rect>();
  private readonly paths = new Map<string, Point[] | undefined>();

  constructor(cells: Map<string, Cell>) {
    this.cells = cells;
  }

  cell(id: string | undefined): Cell | undefined {
    return id === undefined ? undefined : this.cells.get(id);
  }

  originOf(id: string): Point {
    const cell = this.cell(id);
    return cell?.isVertex ? this.boxOf(cell) : ORIGIN;
  }

  boxOf(cell: Cell): Rect {
    const known = this.boxes.get(cell.id);
    if (known) return known;
    const box = {
      ...this.cornerOf(cell),
      width: numberOf(cell.geometry, "width"),
      height: numberOf(cell.geometry, "height"),
    };
    this.boxes.set(cell.id, box);
    return box;
  }

  visibleBoxOf(cell: Cell): Rect {
    return boundsAfterRotation(cell, this.boxOf(cell), this.boxOf(cell));
  }

  pathOf(edge: Cell): Point[] | undefined {
    if (!this.paths.has(edge.id))
      this.paths.set(edge.id, tracePath(edge, this));
    return this.paths.get(edge.id);
  }

  isOnUnknownPath(cell: Cell): boolean {
    const parent = this.cell(cell.parent);
    return parent?.isEdge === true && !this.pathOf(parent);
  }

  private cornerOf({ geometry, parent: parentId }: Cell): Point {
    const x = numberOf(geometry, "x");
    const y = numberOf(geometry, "y");
    const offset = pointNamed(geometry, "offset") ?? ORIGIN;
    const parent = this.cell(parentId);
    if (parent?.isEdge)
      return add(pointOnPath(this.pathOf(parent) ?? [], x, y), offset);
    if (parent?.isVertex && geometry?.attributes.get("relative") === "1") {
      const outer = this.boxOf(parent);
      return add(
        { x: outer.x + outer.width * x, y: outer.y + outer.height * y },
        offset,
      );
    }
    return add(this.originOf(parentId), { x, y });
  }
}
