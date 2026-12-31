#!/usr/bin/env node
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";

import { checkDrawing } from "./lib/check/checkDrawing.ts";
import { exportDiagram } from "./lib/exportDiagram.ts";
import { ownValue } from "./lib/ownValue.ts";
import { printCheck } from "./lib/printCheck.ts";
import { readDrawio } from "./lib/read/readDrawio.ts";
import { readSpec } from "./lib/spec/readSpec.ts";
import { SpecError } from "./lib/spec/types.ts";
import { writeDrawio } from "./lib/write/writeDrawio.ts";
import { clouds } from "./providers/index.ts";

const USAGE = "使い方: draw.ts <図の元.json> [--out <フォルダ>]";

const main = (): number => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { out: { type: "string", default: "." } },
  });
  const [input] = positionals;
  if (input === undefined || positionals.length > 1) {
    console.error(USAGE);
    return 2;
  }
  const spec = readSpec(JSON.parse(readFileSync(input, "utf8")));
  const cloud = ownValue(clouds, spec.cloud);
  if (!cloud) {
    throw new SpecError(
      `cloud ${spec.cloud} は無い。使えるもの: ${Object.keys(clouds).join("、")}`,
    );
  }

  const work = mkdtempSync(join(tmpdir(), "cloud-diagram-"));
  try {
    const drawio = join(work, "diagram.drawio");
    writeFileSync(drawio, writeDrawio(spec, cloud));
    const outputs = {
      svg: join(work, "diagram.svg"),
      png: join(work, "diagram.png"),
    };
    exportDiagram(drawio, outputs);

    const exportedDrawing = readDrawio(readFileSync(outputs.svg, "utf8"));
    const result = checkDrawing(exportedDrawing, [cloud]);
    const name = basename(input).replace(/\.json$/, "");
    printCheck(name, result);
    if (result.problems.length > 0) return 1;

    mkdirSync(values.out, { recursive: true });
    copyFileSync(outputs.svg, join(values.out, `${name}.drawio.svg`));
    copyFileSync(outputs.png, join(values.out, `${name}.png`));
    console.log(`書き出した: ${join(values.out, name)}.drawio.svg と .png`);
    return 0;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

try {
  process.exitCode = main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
