#!/usr/bin/env node
import { readFileSync } from "node:fs";

import { checkDrawing } from "./lib/check/checkDrawing.ts";
import { printCheck } from "./lib/printCheck.ts";
import { readDrawio } from "./lib/read/readDrawio.ts";
import { clouds } from "./providers/index.ts";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("使い方: check.ts <図.drawio.svg か 図.drawio>...");
  process.exitCode = 2;
}
for (const file of files) {
  try {
    const drawing = readDrawio(readFileSync(file, "utf8"));
    const result = checkDrawing(drawing, Object.values(clouds));
    printCheck(file, result);
    if (result.problems.length > 0) process.exitCode = 1;
  } catch (error) {
    console.error(
      `${file}: 調べられなかった。${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  }
}
