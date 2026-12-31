import { STEP_FONT_SIZE } from "../layout/sizes.ts";
import type { FlowSpec } from "../spec/types.ts";
import { FONT_FAMILY } from "../text.ts";

export const INK = "#232F3E";
export const QUIET = "#5A6C86";

// html=0 にすると、書き出した SVG の文字が、どのアプリでも出るふつうの文字になる
export const TEXT = `html=0;fontFamily=${FONT_FAMILY};spacing=0;`;
export const textStyle = (size: number, color: string, more = ""): string =>
  `text;${TEXT}strokeColor=none;fillColor=none;align=left;verticalAlign=middle;fontSize=${size};fontColor=${color};${more}`;
export const STEP_STYLE = `ellipse;aspect=fixed;${TEXT}fillColor=#000000;strokeColor=none;fontColor=#FFFFFF;fontStyle=1;fontSize=${STEP_FONT_SIZE};align=center;verticalAlign=middle;`;

export const LINE_STYLE: Record<FlowSpec["kind"], string> = {
  main: `strokeColor=${INK};strokeWidth=2;`,
  sub: "strokeColor=#8A97A8;strokeWidth=1.25;dashed=1;",
};
export const ARROW = "endArrow=block;endFill=1;endSize=5;";
