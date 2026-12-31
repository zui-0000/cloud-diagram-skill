import {
  RIGHT_TO_LEFT,
  box,
  icon,
  line,
  model,
  problemsIn,
  vpc,
} from "../../__tests__/drawing.ts";

describe("箱の検査", () => {
  it("アイコンでない箱を貫く線と、箱の重なりを見つける", () => {
    const cells =
      icon("a", 0, 0) +
      box("x", 150, 0) +
      icon("b", 300, 0) +
      box("y", 180, 40) +
      line("l", "a", "b", RIGHT_TO_LEFT);
    expect(problemsIn(model(cells))).toStrictEqual([
      "線と文字が重なる: Amazon a → Amazon b と 「x」",
      "線が箱を貫く: Amazon a → Amazon b と x",
      "箱が重なる: x と y",
    ]);
  });

  it("中にアイコンを入れた箱は、枠とみて線を通す", () => {
    const region = box("r", 200, -50, "verticalAlign=top;").replace(
      'width="60" height="60"',
      'width="200" height="200"',
    );
    const cells =
      region +
      icon("a", 0, 0) +
      icon("b", 270, 0) +
      line("l", "a", "b", RIGHT_TO_LEFT);
    expect(problemsIn(model(cells))).toStrictEqual([]);
  });

  it("ぴったり重なった 2 つの箱を見つける", () => {
    expect(problemsIn(model(box("x", 0, 0) + box("y", 0, 0)))).toContain(
      "箱が重なる: x と y",
    );
  });

  it("箱に収まらない文字を見つける", () => {
    const cells = box("n", 0, 0).replace(
      'value="n"',
      `value="${"長い注釈。".repeat(20)}"`,
    );
    expect(problemsIn(model(cells))[0]).toContain("文字が箱からはみ出す");
  });

  it("箱の中で折り返して収まる日本語は、指摘しない", () => {
    const cells = box("ありがとうございます", 0, 0);
    expect(problemsIn(model(cells))).toStrictEqual([]);
  });

  it("グループ化しただけの、見えない入れ物は調べない", () => {
    const wrapper = box("w", 150, 0)
      .replace('value="w"', 'value=""')
      .replace("rounded=1;whiteSpace=wrap;html=1;", "group;");
    const cells =
      icon("a", 0, 0) +
      wrapper +
      icon("b", 300, 0) +
      line("l", "a", "b", RIGHT_TO_LEFT);
    expect(problemsIn(model(cells))).toStrictEqual([]);
  });

  it.each([
    "mxgraph.basic.rect",
    "mxgraph.flowchart.document",
    "mxgraph.bootstrap.rrect",
    "mxgraph.mockup.containers.window",
  ])("汎用の図形 %s は、アイコンでなく箱とみる", (shape) => {
    const frame = box("r", 0, 0, `shape=${shape};verticalAlign=top;`).replace(
      'width="60" height="60"',
      'width="300" height="300"',
    );
    expect(problemsIn(model(frame + icon("a", 120, 120)))).toStrictEqual([]);
    expect(
      problemsIn(
        model(
          icon("a", 0, 0) +
            icon("b", 300, 0) +
            box("r", 150, 0, `shape=${shape};`) +
            line("l", "a", "b", RIGHT_TO_LEFT),
        ),
      ),
    ).toContain("線が箱を貫く: Amazon a → Amazon b と r");
  });

  it.each(["", "shape=mxgraph.flowchart.document;"])(
    "枠からはみ出した箱（%s）を見つける",
    (more) => {
      const inside = box("b", 170, 50, more).replace(
        'parent="1"',
        'parent="g"',
      );
      expect(problemsIn(model(vpc("g", 0, 0) + inside))).toContain(
        "枠からはみ出す: b（枠は g）",
      );
    },
  );

  it("回した箱は、回したあとの形で調べる", () => {
    const rotated = `<mxCell id="r" value="" style="rounded=1;rotation=90;" vertex="1" parent="1"><mxGeometry x="100" y="70" width="200" height="20" as="geometry"/></mxCell>`;
    const cells =
      icon("a", 0, 0) +
      icon("b", 400, 0) +
      rotated +
      line("l", "a", "b", RIGHT_TO_LEFT);
    expect(problemsIn(model(cells))).toStrictEqual([
      "線が箱を貫く: Amazon a → Amazon b と r",
    ]);
  });
});
