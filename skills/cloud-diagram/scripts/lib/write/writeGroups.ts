import { FONT_SIZE } from "../layout/sizes.ts";
import type { Layout } from "../layout/types.ts";
import { relativeTo, vertex } from "./cells.ts";
import { TEXT } from "./styles.ts";

export const writeGroups = ({ groups }: Layout): string[] =>
  groups.map(({ id, parent, label, style, rect, title }) => {
    const outer = groups.find((group) => group.id === parent);
    return vertex(
      `group-${id}`,
      label,
      `${style}${TEXT}container=1;collapsible=0;recursiveResize=0;outlineConnect=0;pointerEvents=0;align=left;verticalAlign=top;spacingLeft=${title.x - rect.x};spacingTop=5;fontSize=${FONT_SIZE};fontStyle=1;`,
      relativeTo(rect, outer?.rect ?? { x: 0, y: 0 }),
      outer ? `group-${outer.id}` : "1",
    );
  });
