import { FONT_SIZE } from "../layout/sizes.ts";
import type { Layout, PlacedNode } from "../layout/types.ts";
import type { GroupSpec } from "../spec/types.ts";
import { relativeTo, vertex } from "./cells.ts";
import { INK, QUIET, textStyle } from "./styles.ts";

const writeNameAndRole = (node: PlacedNode): string[] => {
  const { spec, icon, name, nameRect, role, roleRect } = node;
  const id = `node-${spec.id}`;
  const cells = [
    vertex(
      `name-${spec.id}`,
      name,
      textStyle(FONT_SIZE, INK, "align=center;fontStyle=1;"),
      relativeTo(nameRect, icon),
      id,
    ),
  ];
  if (roleRect) {
    cells.push(
      vertex(
        `role-${spec.id}`,
        role,
        textStyle(FONT_SIZE, QUIET, "align=center;"),
        relativeTo(roleRect, icon),
        id,
      ),
    );
  }
  return cells;
};

export const writeNodes = (layout: Layout, groups: GroupSpec[]): string[] =>
  layout.nodes.flatMap((node) => {
    const { spec, iconStyle, icon } = node;
    const parentId = groups.find(({ contains }) =>
      contains.includes(spec.id),
    )?.id;
    const parent = layout.groups.find(({ id }) => id === parentId);
    return [
      vertex(
        `node-${spec.id}`,
        "",
        `sketch=0;outlineConnect=0;aspect=fixed;${iconStyle.style}`,
        relativeTo(icon, parent?.rect ?? { x: 0, y: 0 }),
        parent ? `group-${parent.id}` : "1",
      ),
      ...writeNameAndRole(node),
    ];
  });
