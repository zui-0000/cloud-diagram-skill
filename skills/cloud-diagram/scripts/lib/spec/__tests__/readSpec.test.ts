import { readSpec } from "../readSpec.ts";

const node = (id: string, at: number[]): object => ({
  id,
  icon: "s3",
  name: id,
  at,
});
const base = {
  title: "題",
  summary: "説明",
  nodes: [node("a", [1, 1]), node("b", [2, 1])],
};

describe("readSpec", () => {
  it("書かなかった欄は、既定の値になる", () => {
    const spec = readSpec({
      ...base,
      flows: [{ from: "a", to: "b", step: 1 }],
      steps: ["送る。"],
    });
    expect(spec.cloud).toBe("aws");
    expect(spec.flows).toStrictEqual([
      { from: "a", to: "b", step: 1, kind: "main" },
    ]);
  });

  it.each([
    ["知らない欄", { ...base, colour: "red" }, "知らない欄がある: colour"],
    [
      "同じ id",
      { ...base, nodes: [node("a", [1, 1]), node("a", [2, 1])] },
      "a が 2 回出てくる",
    ],
    [
      "同じマス",
      { ...base, nodes: [node("a", [1, 1]), node("b", [1, 1])] },
      "a と b が重なる",
    ],
    [
      "無い id への線",
      { ...base, flows: [{ from: "a", to: "z", kind: "sub" }] },
      "z が nodes に無い",
    ],
    [
      "整数でないマス",
      { ...base, nodes: [node("a", [0.5, 1])] },
      "at は [列, 行]",
    ],
    [
      "説明の無い番号",
      { ...base, flows: [{ from: "a", to: "b", step: 1 }] },
      "説明の無い番号がある: 1",
    ],
    [
      "図に出ない番号",
      { ...base, steps: ["開く"] },
      "図に出てこない番号がある: 1",
    ],
    [
      "2 つの枠に入るもの",
      {
        ...base,
        groups: [
          { id: "g", kind: "vpc", contains: ["a"] },
          { id: "h", kind: "vpc", contains: ["a"] },
        ],
      },
      "a は枠 g にも入っている",
    ],
    [
      "互いの中に入る枠",
      {
        ...base,
        groups: [
          { id: "g", kind: "vpc", contains: ["h"] },
          { id: "h", kind: "vpc", contains: ["g"] },
        ],
      },
      "互いの中に入っている",
    ],
  ])("%s は、どこが違うかを言って止まる", (_, value, message) => {
    expect(() => readSpec(value)).toThrow(message);
  });
});
