import { aws, problemsIn } from "../../__tests__/drawing.ts";
import { readDrawio } from "../../read/readDrawio.ts";
import { readSpec } from "../../spec/readSpec.ts";
import { writeDrawio } from "../writeDrawio.ts";

describe("writeDrawio", () => {
  const node = (id: string, at: number[], icon = "s3"): object => ({
    id,
    icon,
    name: id,
    at,
  });
  const drawSpec = (value: object): string =>
    writeDrawio(readSpec({ title: "題", summary: "説明", ...value }), aws);

  it("無いアイコンには、近い名前を挙げる", () => {
    expect(() => drawSpec({ nodes: [node("a", [1, 1], "lambda_x")] })).toThrow(
      /近いもの: .*lambda/,
    );
  });

  it.each([
    ["aws_lambda", "lambda"],
    ["ecs_fargate", "fargate"],
  ])("%s と書いたら、%s を挙げる", (wrong, expected) => {
    expect(() => drawSpec({ nodes: [node("a", [1, 1], wrong)] })).toThrow(
      new RegExp(`(?:近いもの: |、)${expected}(?:、|$)`),
    );
  });

  it.each([2, 4])("枠の中の縦の線（%i 行目まで）にも、文字を置ける", (row) => {
    const nodes = [node("u", [1, 1]), node("a", [2, 1]), node("b", [2, row])];
    const groups = [{ id: "g", kind: "aws-cloud", contains: ["a", "b"] }];
    const flows = [{ from: "a", to: "b", step: 1, label: "長めの処理を頼む" }];
    const steps = ["頼む。"];
    expect(problemsIn(drawSpec({ nodes, groups, flows, steps }))).toStrictEqual(
      [],
    );
  });

  it("補助の線だけの図にも、その説明を出す", () => {
    const nodes = [node("a", [1, 1]), node("b", [2, 1])];
    const flows = [{ from: "a", to: "b", kind: "sub" }];
    const { texts } = readDrawio(
      drawSpec({ nodes, flows, subLabel: "証明書" }),
    );
    const shown = texts.map(({ text }) => text);
    expect(shown).toContain("証明書");
    expect(shown).not.toContain("主な流れ");
  });

  it("入れていないものが枠の範囲にあれば、止まる", () => {
    const nodes = [node("a", [1, 1]), node("b", [2, 1]), node("c", [3, 1])];
    const groups = [{ id: "g", kind: "vpc", contains: ["a", "c"] }];
    expect(() => drawSpec({ nodes, groups })).toThrow("入れていない b");
  });

  it.each(["private-subnet", "availability-zone", "region"])(
    "アイコン 1 つだけの枠 %s も、枠の名前が収まる幅になる",
    (kind) => {
      const nodes = [node("a", [1, 1]), node("b", [2, 1])];
      const groups = [{ id: "g", kind, contains: ["b"] }];
      expect(problemsIn(drawSpec({ nodes, groups }))).toStrictEqual([]);
    },
  );

  it("長い注釈は、枠にも下のアイコンにも重ならない", () => {
    const nodes = [node("a", [1, 1]), node("b", [2, 2])];
    const groups = [{ id: "g", kind: "vpc", contains: ["a", "b"] }];
    const notes = [{ text: "長い注釈を書く。".repeat(25), at: [2, 1] }];
    expect(problemsIn(drawSpec({ nodes, groups, notes }))).toStrictEqual([]);
  });

  it("枠の名前が 3 行でも、中のアイコンに重ならない", () => {
    const nodes = [node("a", [1, 1])];
    const groups = [
      { id: "g", kind: "vpc", label: "一\n二\n三", contains: ["a"] },
    ];
    expect(problemsIn(drawSpec({ nodes, groups }))).toStrictEqual([]);
  });

  it("番号の無い main の線は、止まる", () => {
    const nodes = [node("a", [1, 1]), node("b", [2, 1])];
    const flows = [{ from: "a", to: "b" }];
    expect(() => drawSpec({ nodes, flows })).toThrow("step を付ける");
  });

  it("無い枠の種類には、使えるものを挙げる", () => {
    const nodes = [node("a", [1, 1])];
    const groups = [{ id: "g", kind: "constructor", contains: ["a"] }];
    expect(() => drawSpec({ nodes, groups })).toThrow("使えるもの: aws-cloud");
  });

  it("id の付け方が似ていても、別のものとして書く", () => {
    const drawing = readDrawio(
      drawSpec({ nodes: [node("db", [1, 1]), node("db-name", [2, 1])] }),
    );
    expect(drawing.icons).toHaveLength(2);
    expect(drawing.texts.map(({ text }) => text)).toStrictEqual(
      expect.arrayContaining(["db", "db-name"]),
    );
  });

  it("上から入る線は、枠の名前を避けてまっすぐ下りる", () => {
    const nodes = [node("a", [1, 1]), node("b", [1, 2])];
    const groups = [{ id: "g", kind: "private-subnet", contains: ["b"] }];
    const drawing = readDrawio(
      drawSpec({ nodes, groups, flows: [{ from: "a", to: "b", kind: "sub" }] }),
    );
    expect(drawing.lines[0]?.points).toHaveLength(2);
  });
});
