import {
  RIGHT_TO_LEFT,
  icon,
  line,
  model,
  problemsIn,
  vpc,
} from "../../__tests__/drawing.ts";
import { readDrawio } from "../../read/readDrawio.ts";

describe("枠の検査", () => {
  const lane = (more = ""): string =>
    `<mxCell id="lane" value="レーン" style="swimlane;${more}" vertex="1" parent="1"><mxGeometry width="300" height="300" as="geometry"/></mxCell>`;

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

  it("グループ化した中のアイコンが、枠からはみ出したら見つける", () => {
    const wrapper =
      '<mxCell id="w" value="" style="group;" vertex="1" parent="g"><mxGeometry x="250" y="50" width="80" height="80" as="geometry"/></mxCell>';
    const inside = icon("a", 0, 0).replace('parent="1"', 'parent="w"');
    expect(problemsIn(model(vpc("g", 0, 0) + wrapper + inside))).toContain(
      "枠からはみ出す: Amazon a（枠は g）",
    );
  });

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
});
