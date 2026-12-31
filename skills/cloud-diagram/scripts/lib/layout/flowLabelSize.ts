import type { FlowSpec } from "../spec/types.ts";
import { measure } from "../text.ts";
import { FONT_SIZE, STEP_GAP, STEP_SIZE, type Size } from "./sizes.ts";

export const flowLabelSize = (flow: FlowSpec): Size => {
  const text =
    flow.label === undefined
      ? { width: 0, height: 0 }
      : measure(flow.label, FONT_SIZE);
  const step = flow.step === undefined ? 0 : STEP_SIZE;
  const gap = step > 0 && text.width > 0 ? STEP_GAP : 0;
  return {
    width: step + gap + text.width,
    height: Math.max(step, text.height),
  };
};
