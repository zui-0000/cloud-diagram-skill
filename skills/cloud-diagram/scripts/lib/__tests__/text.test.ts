import { measureLine, wrap, wrapAnywhere } from "../text.ts";

describe("measureLine", () => {
  it("全角の文字は、文字の大きさと同じ幅で数える", () => {
    expect(measureLine("画面を配る", 12)).toBe(60);
  });

  it.each(["※", "…", "―", "■", "●", "△", "×", "𠮷"])(
    "全角で出る文字 %s も、全角の幅で数える",
    (symbol) => {
      expect(measureLine(symbol, 12)).toBe(12);
    },
  );

  it("半角の文字は、全角より狭く数える", () => {
    expect(measureLine("Lambda", 12)).toBeLessThan(
      measureLine("ラムダラムダ", 12),
    );
  });
});

describe("wrapAnywhere", () => {
  it("全角の文字は、言葉の途中でも幅で折る", () => {
    expect(wrapAnywhere("ありがとうございます", 72, 12)).toBe(
      "ありがとうご\nざいます",
    );
  });

  it("英語の言葉は、途中で折らない", () => {
    expect(wrapAnywhere("Amazon CloudFront", 80, 12)).toBe(
      "Amazon\nCloudFront",
    );
  });
});

describe("wrap", () => {
  it.each([
    "はじめて登録した新しい利用者を確かめる",
    "届いたメールを読んでから担当者に知らせる",
  ])("「%s」を、「者」の前で改行しない", (text) => {
    for (let width = 60; width <= 240; width += 6)
      expect(wrap(text, width, 12)).not.toContain("\n者");
  });

  it("幅に収まる文は、改行しない", () => {
    expect(wrap("画面を配る", 100, 12)).toBe("画面を配る");
  });

  it("元からある改行を残す", () => {
    expect(wrap("Amazon CloudWatch\nLogs", 300, 12)).toBe(
      "Amazon CloudWatch\nLogs",
    );
  });

  it("英語の言葉の途中で改行しない", () => {
    const lines = wrap("GitHub Actions が CloudFront に置く", 90, 12).split(
      "\n",
    );
    expect(lines.join(" ")).toContain("Actions");
    expect(lines.every((line) => !/^(?:tions|Front)/.test(line))).toBe(true);
  });

  it("URL の途中で改行しない", () => {
    const url = "https://example.com/abcdefghijklmnopqrstuvw";
    expect(wrap(url, 170, 12)).toBe(url);
  });

  it("助詞と句読点を、行の頭に置かない", () => {
    const text =
      "混み具合を見て、動いているコンテナに振り分ける。結果を（画面へ）返す。";
    for (let width = 60; width <= 240; width += 12) {
      for (const line of wrap(text, width, 12).split("\n")) {
        expect(line).not.toMatch(/^[、。）をにへ]/);
      }
    }
  });
});
