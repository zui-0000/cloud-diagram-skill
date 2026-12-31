import { box, icon, model, problemsIn } from "../../__tests__/drawing.ts";
import { readDrawio } from "../../read/readDrawio.ts";

describe("アイコンの検査", () => {
  it("重なった文字と、無いアイコンを見つける", () => {
    const cells =
      icon("first", 0, 0) + icon("second", 65, 0, "no_such_service");
    expect(problemsIn(model(cells))).toStrictEqual([
      "無いアイコン: Amazon second（mxgraph.aws4.no_such_service）",
      "文字どうしが重なる: 「Amazon first」 と 「Amazon second」",
    ]);
  });

  it("画像で置いたアイコンの重なりも見つける", () => {
    const image = "image;image=x.svg;verticalLabelPosition=bottom;";
    expect(
      problemsIn(model(box("a", 0, 0, image) + box("b", 20, 20, image))),
    ).toContain("アイコンどうしが重なる: a と b");
  });

  it("名前を右に置いたアイコンは、指摘しない", () => {
    const cells = icon("a", 0, 0).replace(
      "verticalLabelPosition=bottom;verticalAlign=top;",
      "labelPosition=right;verticalLabelPosition=middle;align=left;verticalAlign=middle;",
    );
    expect(problemsIn(model(cells))).toStrictEqual([]);
    expect(readDrawio(model(cells)).texts[0]?.rect.x).toBe(62);
  });

  it("名前を中に書くアイコンは、指摘しない", () => {
    const product = box(
      "Amazon S3",
      0,
      0,
      "shape=mxgraph.aws4.productIcon;prIcon=mxgraph.aws4.s3;verticalAlign=bottom;",
    );
    expect(problemsIn(model(product))).toStrictEqual([]);
  });
});
