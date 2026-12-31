import { readAsarFile } from "../readAsarFile.ts";

const archiveOf = (content: string): Buffer => {
  const header = JSON.stringify({
    files: {
      js: {
        files: { "a.js": { offset: "2", size: Buffer.byteLength(content) } },
      },
    },
  });
  const sizes = Buffer.alloc(16);
  sizes.writeUInt32LE(4, 0);
  sizes.writeUInt32LE(Buffer.byteLength(header) + 8, 4);
  sizes.writeUInt32LE(Buffer.byteLength(header), 12);
  return Buffer.concat([sizes, Buffer.from(`${header}__${content}`)]);
};

describe("readAsarFile", () => {
  it("書かれた場所から、ファイルの中身を読む", () => {
    expect(readAsarFile(archiveOf("一覧"), "js/a.js")).toBe("一覧");
  });

  it("無いファイルは、パスを言って止まる", () => {
    expect(() => readAsarFile(archiveOf("一覧"), "js/b.js")).toThrow(
      "js/b.js が無い",
    );
  });
});
