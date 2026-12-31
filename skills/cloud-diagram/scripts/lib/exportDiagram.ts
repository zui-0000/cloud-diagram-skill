import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const CANDIDATES = [
  "/Applications/draw.io.app/Contents/MacOS/draw.io",
  "/usr/bin/drawio",
];

const findDrawio = (): string => {
  const fromEnv = process.env["DRAWIO"];
  if (fromEnv) return fromEnv;
  try {
    return execFileSync("which", ["drawio"], {
      encoding: "utf8",
      stdio: "pipe",
    }).trim();
  } catch {
    const found = CANDIDATES.find((path) => existsSync(path));
    if (found) return found;
    throw new Error(
      "draw.io のコマンドが見つからない。draw.io のデスクトップ版を入れるか、環境変数 DRAWIO に場所を書く",
    );
  }
};

const run = (args: string[], output: string): void => {
  execFileSync(findDrawio(), [...args, "-o", output], {
    stdio: "pipe",
    timeout: 120_000,
  });
  if (!existsSync(output))
    throw new Error(`draw.io が ${output} を書き出さなかった`);
};

export const exportDiagram = (
  drawio: string,
  outputs: { svg: string; png: string },
): void => {
  // 見る側が暗い表示でも、色が変わらないようにする
  run(["-x", "-f", "svg", "-e", "--svg-theme", "light", drawio], outputs.svg);
  // PNG にも -e を付けると、draw.io 29.6.6 では壊れたファイルになる
  run(["-x", "-f", "png", "-s", "2", drawio], outputs.png);
};
