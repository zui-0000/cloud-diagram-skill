import {
  RIGHT_TO_LEFT,
  icon,
  line,
  model,
  problemsIn,
} from "../../__tests__/drawing.ts";
import { readDrawio } from "../readDrawio.ts";

describe("図形の場所", () => {
  it("つなぐ位置の無い斜めの直線は、箱の中心どうしを結ぶ", () => {
    const cells =
      icon("a", 0, 0) +
      icon("b", 300, 300) +
      line("l", "a", "b", "").replace("orthogonalEdgeStyle", "none");
    expect(readDrawio(model(cells)).lines[0]?.points).toStrictEqual([
      { x: 60, y: 60 },
      { x: 300, y: 300 },
    ]);
  });

  it("道が分からない線の文字は、場所を決めつけない", () => {
    const label = (id: string, parent: string): string =>
      `<mxCell id="${id}" value="${id}" style="edgeLabel;" vertex="1" connectable="0" parent="${parent}"><mxGeometry relative="1" as="geometry"/></mxCell>`;
    const cells =
      icon("a", 0, 0) +
      icon("b", 300, 200) +
      line("l", "a", "b", RIGHT_TO_LEFT) +
      line("m", "b", "a", RIGHT_TO_LEFT) +
      label("保存する", "l") +
      label("読み込む", "m");
    expect(
      readDrawio(model(cells)).texts.map(({ text }) => text),
    ).toStrictEqual(["Amazon a", "Amazon b"]);
  });

  it("折りたたんだ枠の中身は調べない", () => {
    const folded =
      '<mxCell id="f" value="枠" style="swimlane;" vertex="1" collapsed="1" parent="1"><mxGeometry width="80" height="30" as="geometry"/></mxCell>' +
      icon("b", 20, 40).replace('parent="1"', 'parent="f"');
    expect(problemsIn(model(folded))).toStrictEqual([]);
  });

  it("隠したレイヤーの中身は調べない", () => {
    const hidden =
      '<mxCell id="h" parent="0" visible="0"/>' +
      icon("b", 0, 0).replace('parent="1"', 'parent="h"');
    expect(problemsIn(model(icon("a", 0, 0) + hidden))).toStrictEqual([]);
  });

  it("折り返す箱の文字は、折り返した大きさで測る", () => {
    const wrapped = `<mxCell id="b" value="${"画面のファイルを置く。".repeat(4)}" style="rounded=1;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry width="120" height="100" as="geometry"/></mxCell>`;
    const rect = readDrawio(model(wrapped)).texts[0]?.rect;
    expect(rect?.width).toBeLessThanOrEqual(120);
    expect(rect?.height).toBeGreaterThan(40);
  });
});
