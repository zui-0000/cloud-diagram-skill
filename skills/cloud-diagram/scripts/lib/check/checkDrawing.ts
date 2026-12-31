import type { Cloud } from "../../providers/cloud.ts";
import { countCrossings } from "../geometry.ts";
import type { Drawing } from "../read/drawing.ts";
import { checkBoxes, findSolidBoxes } from "./checkBoxes.ts";
import { checkGroups } from "./checkGroups.ts";
import { checkIconPairs, checkShapeNames } from "./checkIcons.ts";
import {
  checkLines,
  checkSharedPaths,
  checkUnknownPaths,
  findRoutes,
} from "./checkLines.ts";
import { checkTexts } from "./checkTexts.ts";
import type { Route } from "./shared.ts";

export interface CheckResult {
  problems: string[];
  needsVisualCheck: string[];
}

const MAX_ICONS = 15;

const findVisualChecks = ({ icons }: Drawing, routes: Route[]): string[] => {
  const notices: string[] = [];
  if (icons.length > MAX_ICONS)
    notices.push(
      `アイコンが ${icons.length} 個ある。${MAX_ICONS} 個を超えたら、図を分ける`,
    );
  const crossings = countCrossings(routes.map(({ points }) => points ?? []));
  if (crossings > 0)
    notices.push(
      `線が ${crossings} か所で交わる。画像で見て、読み取れるかを確かめる`,
    );
  return notices;
};

export const checkDrawing = (
  drawing: Drawing,
  clouds: Cloud[],
): CheckResult => {
  const routes = findRoutes(drawing);
  const solidBoxes = findSolidBoxes(drawing);
  const problems = [
    ...checkShapeNames(drawing, clouds),
    ...checkUnknownPaths(drawing),
    ...checkLines(routes, drawing, solidBoxes, clouds),
    ...checkSharedPaths(routes),
    ...checkTexts(drawing),
    ...checkIconPairs(drawing),
    ...checkBoxes(drawing, solidBoxes),
    ...checkGroups(drawing),
  ];
  return {
    problems: [...new Set(problems)],
    needsVisualCheck: findVisualChecks(drawing, routes),
  };
};
