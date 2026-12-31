import {
  RIGHT_TO_LEFT,
  aws,
  icon,
  line,
  model,
  problemsIn,
} from "../../__tests__/drawing.ts";
import { readDrawio } from "../../read/readDrawio.ts";
import { checkDrawing } from "../checkDrawing.ts";

describe("線の検査", () => {
  it("まっすぐ並べてつないだだけなら、指摘しない", () => {
    const cells =
      icon("a", 0, 0) + icon("b", 300, 0) + line("l", "a", "b", RIGHT_TO_LEFT);
    expect(problemsIn(model(cells))).toStrictEqual([]);
  });

  it("名前を貫く線を見つける", () => {
    const cells =
      icon("a", 0, 0) +
      icon("b", 0, 300) +
      line("l", "a", "b", "exitX=0.5;exitY=1;entryX=0.5;entryY=0;");
    expect(problemsIn(model(cells))).toStrictEqual([
      "線と文字が重なる: Amazon a → Amazon b と 「Amazon a」",
    ]);
  });

  it("途中のアイコンを貫く線を見つける", () => {
    const cells =
      icon("a", 0, 0) +
      icon("b", 200, 0) +
      icon("c", 400, 0) +
      line("l", "a", "c", RIGHT_TO_LEFT);
    expect(problemsIn(model(cells))).toStrictEqual([
      "線がアイコンを貫く: Amazon a → Amazon c と Amazon b",
    ]);
  });

  it("同じ道を通る 2 本の線を見つける", () => {
    const cells =
      icon("a", 0, 0) +
      icon("b", 300, 0) +
      icon("c", 300, 200) +
      line("l", "a", "b", RIGHT_TO_LEFT) +
      line(
        "m",
        "a",
        "c",
        RIGHT_TO_LEFT,
        '<mxPoint x="180" y="30"/><mxPoint x="180" y="230"/>',
      );
    expect(problemsIn(model(cells))).toStrictEqual([
      "線どうしが同じ道を通る: Amazon a → Amazon b と Amazon a → Amazon c",
    ]);
  });

  it("曲がり方が書かれていない線は、調べられないと言う", () => {
    const cells =
      icon("a", 0, 0) +
      icon("b", 300, 200) +
      line("l", "a", "b", RIGHT_TO_LEFT);
    expect(problemsIn(model(cells))[0]).toContain(
      "道が書かれていない線: Amazon a → Amazon b",
    );
  });

  it("線の上に載った文字を見つける", () => {
    const labeled = line("l", "a", "b", RIGHT_TO_LEFT).replace(
      'id="l"',
      'id="l" value="保存する"',
    );
    expect(
      problemsIn(model(icon("a", 0, 0) + icon("b", 300, 0) + labeled)),
    ).toStrictEqual(["線と文字が重なる: Amazon a → Amazon b と 「保存する」"]);
  });

  it("線の横にずらした文字は、指摘しない", () => {
    const labeled = line("l", "a", "b", RIGHT_TO_LEFT)
      .replace('id="l"', 'id="l" value="保存する"')
      .replace("<mxGeometry", '<mxGeometry y="-15"');
    expect(
      problemsIn(model(icon("a", 0, 0) + icon("b", 300, 0) + labeled)),
    ).toStrictEqual([]);
  });

  it("少しだけ傾いた線でも、同じ道を通れば見つける", () => {
    const via = (y: string): string =>
      `exitX=1;exitY=${y};entryX=0;entryY=0.5;`;
    const cells =
      icon("a", 0, 0) +
      icon("b", 300, 0) +
      icon("c", 300, 200) +
      line("l", "a", "b", via("0.5001"), '<mxPoint x="180" y="30"/>') +
      line(
        "m",
        "a",
        "c",
        via("0.5002"),
        '<mxPoint x="180" y="30"/><mxPoint x="180" y="230"/>',
      );
    expect(
      problemsIn(model(cells.replaceAll("orthogonalEdgeStyle", "none"))),
    ).toStrictEqual([
      "線どうしが同じ道を通る: Amazon a → Amazon b と Amazon a → Amazon c",
    ]);
  });

  it("上から出て上に入る線は、曲がり方が分からないと言う", () => {
    const cells =
      icon("a", 0, 0) +
      icon("b", 300, 0) +
      line("l", "a", "b", "exitX=0.5;exitY=0;entryX=0.5;entryY=0;");
    expect(problemsIn(model(cells))[0]).toContain("道が書かれていない線");
  });

  it("曲がる点が少しずれていても、道が分かる", () => {
    const cells =
      icon("a", 0, 0) +
      icon("b", 300, 200) +
      line(
        "l",
        "a",
        "b",
        RIGHT_TO_LEFT,
        '<mxPoint x="180" y="30"/><mxPoint x="180" y="230.2"/>',
      );
    expect(problemsIn(model(cells))).toStrictEqual([]);
  });

  it("線の交わりと、多すぎるアイコンは、見て決めるものとして知らせる", () => {
    const free = (id: string, from: string, to: string): string =>
      `<mxCell id="${id}" style="edgeStyle=none;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint ${from} as="sourcePoint"/><mxPoint ${to} as="targetPoint"/></mxGeometry></mxCell>`;
    const icons = Array.from({ length: 16 }, (_, index) =>
      icon(`i${index}`, index * 200, 0),
    ).join("");
    const cells =
      icons +
      free("l", 'x="0" y="300"', 'x="100" y="300"') +
      free("m", 'x="50" y="250"', 'x="50" y="350"');
    const result = checkDrawing(readDrawio(model(cells)), [aws]);
    expect(result.problems).toStrictEqual([]);
    expect(result.needsVisualCheck).toStrictEqual([
      expect.stringContaining("アイコンが 16 個"),
      expect.stringContaining("線が 1 か所で交わる"),
    ]);
  });

  it("番号の丸の端を通る線を見つける", () => {
    const step =
      '<mxCell id="s" value="1" style="ellipse;html=0;fillColor=#000000;" vertex="1" connectable="0" parent="l"><mxGeometry relative="1" width="22" height="22" as="geometry"><mxPoint x="-11" y="-3" as="offset"/></mxGeometry></mxCell>';
    const cells =
      icon("a", 0, 0) +
      icon("b", 300, 0) +
      line("l", "a", "b", RIGHT_TO_LEFT) +
      step;
    expect(problemsIn(model(cells))).toContain(
      "線が箱を貫く: Amazon a → Amazon b と 1",
    );
  });
});
