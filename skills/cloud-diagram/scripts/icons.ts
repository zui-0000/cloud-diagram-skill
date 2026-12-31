#!/usr/bin/env node
import { ownValue } from "./lib/ownValue.ts";
import { clouds } from "./providers/index.ts";

const [cloudName = "", ...words] = process.argv.slice(2);
const cloud = ownValue(clouds, cloudName);
if (!cloud || words.length === 0) {
  console.error(
    `使い方: icons.ts <${Object.keys(clouds).join(" | ")}> <英語の言葉>...`,
  );
  process.exitCode = 2;
} else {
  for (const word of words) {
    const found = cloud.searchIcons(word);
    console.log(
      `${word}: ${found.length > 0 ? found.join("、") : "見つからない"}`,
    );
  }
}
