import type { Cloud, IconStyle } from "../../providers/cloud.ts";
import { type NodeSpec, SpecError } from "../spec/types.ts";

const findSimilarIcons = (cloud: Cloud, wrongName: string): string[] => {
  const words = wrongName
    .toLowerCase()
    .split(/[\s_-]+/)
    .filter((word) => word.length > 1 && !["aws", "amazon"].includes(word));
  const matchedWords = (name: string): number =>
    words.filter((word) => name.includes(word)).length;
  const found = new Set(words.flatMap((word) => cloud.searchIcons(word)));
  return [...found].sort(
    (a, b) => matchedWords(b) - matchedWords(a) || a.length - b.length,
  );
};

export const findIconStyle = (cloud: Cloud, node: NodeSpec): IconStyle => {
  const icon = cloud.findIcon(node.icon);
  if (icon) return icon;
  const similar = findSimilarIcons(cloud, node.icon).slice(0, 8);
  throw new SpecError(
    `${node.id}: アイコン ${node.icon} は無い${similar.length > 0 ? `。近いもの: ${similar.join("、")}` : ""}`,
  );
};
