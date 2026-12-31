import { deflateRawSync } from "node:zlib";

import { icon, model } from "../../__tests__/drawing.ts";
import { readDrawio } from "../readDrawio.ts";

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
