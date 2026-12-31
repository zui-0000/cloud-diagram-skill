import type { CheckResult } from "./check/checkDrawing.ts";

export const printCheck = (
  name: string,
  { problems, needsVisualCheck }: CheckResult,
): void => {
  console.log(`${name}: 直すところ ${problems.length} 件`);
  for (const problem of problems) console.log(`- ${problem}`);
  for (const item of needsVisualCheck) console.log(`（見て決める）${item}`);
};
