import { readFileSync } from "node:fs";

import { readDrawio } from "../read/readDrawio.ts";
import { readSpec } from "../spec/readSpec.ts";
import { writeDrawio } from "../write/writeDrawio.ts";
import { aws, problemsIn } from "./drawing.ts";

const examples = new URL("../../../../../examples/", import.meta.url);
const draw = (name: string): string =>
  writeDrawio(
    readSpec(
      JSON.parse(readFileSync(new URL(`${name}.json`, examples), "utf8")),
    ),
    aws,
  );

describe("見本の図", () => {
  it.each(["serverless", "ecs-request", "ecs-operation"])(
    "%s に、直すところが無い",
    (name) => {
      expect(problemsIn(draw(name))).toStrictEqual([]);
    },
  );

  it("同じ元からは、いつも同じ図ができる", () => {
    expect(draw("ecs-request")).toBe(draw("ecs-request"));
  });

  it.each([
    ["serverless", 15],
    ["ecs-request", 12],
    ["ecs-operation", 8],
  ])("配った %s の SVG にも、直すところが無い", (name, iconCount) => {
    const svg = readFileSync(new URL(`${name}.drawio.svg`, examples), "utf8");
    expect(problemsIn(svg)).toStrictEqual([]);
    expect(readDrawio(svg).icons).toHaveLength(iconCount);
  });
});
