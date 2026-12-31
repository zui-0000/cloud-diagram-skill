import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";

import { clouds } from "../../providers/index.ts";
import { checkDrawing } from "../checkDrawing.ts";
import { readDrawio } from "../readDrawio.ts";
import { readSpec } from "../spec.ts";
import { writeDrawio } from "../writeDrawio.ts";

const aws = clouds["aws"];
if (!aws) throw new Error("aws が無い");

const problemsIn = (content: string): string[] =>
  checkDrawing(readDrawio(content), [aws]).problems;

const examples = new URL("../../../../../examples/", import.meta.url);
const draw = (name: string): string =>
  writeDrawio(
    readSpec(
      JSON.parse(readFileSync(new URL(`${name}.json`, examples), "utf8")),
    ),
    aws,
  );

const model = (cells: string): string =>
  `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cells}</root></mxGraphModel>`;
const icon = (id: string, x: number, y: number, name = "s3"): string =>
  `<mxCell id="${id}" value="Amazon ${id}" style="shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.${name};verticalLabelPosition=bottom;verticalAlign=top;fontSize=12;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="60" height="60" as="geometry"/></mxCell>`;
const line = (
  id: string,
  from: string,
  to: string,
  style: string,
  points = "",
): string =>
  `<mxCell id="${id}" style="edgeStyle=orthogonalEdgeStyle;${style}" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"><Array as="points">${points}</Array></mxGeometry></mxCell>`;
const RIGHT_TO_LEFT = "exitX=1;exitY=0.5;entryX=0;entryY=0.5;";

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

describe("わざと壊した図", () => {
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

  it("重なった文字と、無いアイコンを見つける", () => {
    const cells =
      icon("first", 0, 0) + icon("second", 65, 0, "no_such_service");
    expect(problemsIn(model(cells))).toStrictEqual([
      "無いアイコン: Amazon second（mxgraph.aws4.no_such_service）",
      "文字どうしが重なる: 「Amazon first」 と 「Amazon second」",
    ]);
  });

  it("枠からはみ出したアイコンと、枠の印を通る線を見つける", () => {
    const group = `<mxCell id="g" value="VPC" style="shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.group_vpc2;container=1;align=left;verticalAlign=top;spacingLeft=30;" vertex="1" parent="1"><mxGeometry x="200" y="20" width="200" height="200" as="geometry"/></mxCell>`;
    const inside = icon("b", 160, 80).replace('parent="1"', 'parent="g"');
    const through = line("l", "a", "c", RIGHT_TO_LEFT);
    const problems = problemsIn(
      model(group + icon("a", 0, 0) + icon("c", 500, 0) + inside + through),
    );
    expect(problems).toContain("枠からはみ出す: Amazon b（枠は VPC）");
    expect(problems).toContain(
      "線が枠の印に重なる: Amazon a → Amazon c と VPC",
    );
  });
});

describe("手で描いた図", () => {
  const vpc = (id: string, x: number, y: number, icon = "group_vpc2"): string =>
    `<mxCell id="${id}" value="${id}" style="shape=mxgraph.aws4.group;grIcon=mxgraph.aws4.${icon};align=left;verticalAlign=top;spacingLeft=30;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="200" height="200" as="geometry"/></mxCell>`;

  it("半分だけ重なった枠を見つける", () => {
    expect(problemsIn(model(vpc("g", 0, 0) + vpc("h", 150, 50)))).toContain(
      "枠どうしが重なる: g と h",
    );
  });

  it("枠の印の名前の間違いを見つける", () => {
    expect(problemsIn(model(vpc("g", 0, 0, "nope")))).toStrictEqual([
      "無いアイコン: g（mxgraph.aws4.nope）",
    ]);
  });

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

  const box = (id: string, x: number, y: number, more = ""): string =>
    `<mxCell id="${id}" value="${id}" style="rounded=1;whiteSpace=wrap;html=1;${more}" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="60" height="60" as="geometry"/></mxCell>`;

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

  it("名前を中に書くアイコンは、指摘しない", () => {
    const product = box(
      "Amazon S3",
      0,
      0,
      "shape=mxgraph.aws4.productIcon;prIcon=mxgraph.aws4.s3;verticalAlign=bottom;",
    );
    expect(problemsIn(model(product))).toStrictEqual([]);
  });

  it("印がまん中にある枠は、まん中の印だけを調べる", () => {
    const group = vpc("g", 100, 100, "group_auto_scaling_group").replace(
      "mxgraph.aws4.group;",
      "mxgraph.aws4.groupCenter;",
    );
    const downAt = (x: number): string =>
      `<mxCell id="l" style="edgeStyle=none;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="${x}" y="0" as="sourcePoint"/><mxPoint x="${x}" y="280" as="targetPoint"/></mxGeometry></mxCell>`;
    const badgeProblem = "線が枠の印に重なる: l と g";
    expect(problemsIn(model(group + downAt(200)))).toContain(badgeProblem);
    expect(problemsIn(model(group + downAt(104)))).not.toContain(badgeProblem);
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

  it("グループ化した中のアイコンが、枠からはみ出したら見つける", () => {
    const wrapper =
      '<mxCell id="w" value="" style="group;" vertex="1" parent="g"><mxGeometry x="250" y="50" width="80" height="80" as="geometry"/></mxCell>';
    const inside = icon("a", 0, 0).replace('parent="1"', 'parent="w"');
    expect(problemsIn(model(vpc("g", 0, 0) + wrapper + inside))).toContain(
      "枠からはみ出す: Amazon a（枠は g）",
    );
  });

  const lane = (more = ""): string =>
    `<mxCell id="lane" value="レーン" style="swimlane;${more}" vertex="1" parent="1"><mxGeometry width="300" height="300" as="geometry"/></mxCell>`;

  it.each([
    ["上", "", 150, 11.5],
    ["左", "horizontal=0;startSize=30;", 15, 150],
  ])("題の帯が%sにある枠は、題を帯の中で調べる", (_side, more, x, y) => {
    const cells = lane(more) + icon("a", 120, 120);
    expect(problemsIn(model(cells))).toStrictEqual([]);
    const title = readDrawio(model(cells)).texts[0]?.rect;
    expect((title?.x ?? 0) + (title?.width ?? 0) / 2).toBeCloseTo(x);
    expect((title?.y ?? 0) + (title?.height ?? 0) / 2).toBeCloseTo(y);
  });

  it("題の帯に重なったアイコンを見つける", () => {
    expect(problemsIn(model(lane() + icon("a", 120, 0)))).toContain(
      "文字がアイコンに重なる: 「レーン」 と Amazon a",
    );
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

  it("枠の外へ出る線の文字は、枠の外にあってよい", () => {
    const toOutside = line("l", "a", "b", RIGHT_TO_LEFT).replace(
      'parent="1"',
      'parent="g"',
    );
    const label =
      '<mxCell id="t" value="送る" style="edgeLabel;" vertex="1" connectable="0" parent="l"><mxGeometry relative="1" as="geometry"><mxPoint x="60" y="-20" as="offset"/></mxGeometry></mxCell>';
    const cells =
      vpc("g", 0, 0) +
      icon("a", 70, 70).replace('parent="1"', 'parent="g"') +
      icon("b", 400, 70) +
      toOutside +
      label;
    expect(problemsIn(model(cells))).toStrictEqual([]);
  });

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

describe("readDrawio", () => {
  const plain = model(icon("a", 0, 0));

  it("圧縮された図でも、2 ページ以上あれば読めないと言う", () => {
    const packed = deflateRawSync(encodeURIComponent(plain)).toString("base64");
    const page = `<diagram>${packed}</diagram>`;
    expect(() => readDrawio(`<mxfile>${page}${page}</mxfile>`)).toThrow(
      "ページが 2 つ以上ある",
    );
  });

  it.each([
    ["Amazon S3<div>画面を置く</div>", "Amazon S3\n画面を置く"],
    ["<div>Amazon S3</div><div>画面を置く</div>", "Amazon S3\n画面を置く"],
    ["Amazon S3<div><br></div><div>画面</div>", "Amazon S3\n\n画面"],
    ["<p>Amazon S3<br></p><p>画面</p>", "Amazon S3\n画面"],
  ])("draw.io で改行した文字 %s を、行に分けて読む", (html, expected) => {
    const escaped = html.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const content = plain
      .replace("Amazon a", escaped)
      .replace("fontSize", "html=1;fontSize");
    expect(readDrawio(content).texts[0]?.text).toBe(expected);
  });

  it("圧縮された図も読む", () => {
    const packed = deflateRawSync(encodeURIComponent(plain)).toString("base64");
    const drawing = readDrawio(`<mxfile><diagram>${packed}</diagram></mxfile>`);
    expect(drawing).toStrictEqual(readDrawio(plain));
  });

  it("図のデータが無い SVG は、読めないと言う", () => {
    expect(() => readDrawio("<svg><g/></svg>")).toThrow(
      "図のデータが入っていない",
    );
  });

  it("HTML で書かれた文字は、タグを外して読む", () => {
    const html = plain
      .replace("Amazon a", "Amazon&lt;br&gt;&lt;b&gt;S3&lt;/b&gt;")
      .replace("fontSize", "html=1;fontSize");
    expect(readDrawio(html).texts[0]?.text).toBe("Amazon\nS3");
  });
});

describe("置けない図", () => {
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
