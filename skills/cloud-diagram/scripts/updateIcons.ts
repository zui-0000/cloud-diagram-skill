#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { readShapeNames } from "./lib/readShapeNames.ts";

const version = process.argv[2] ?? "";
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error("使い方: updateIcons.ts <draw.io の版（33.0.9 など）>");
  process.exit(2);
}

const SOURCE = `https://raw.githubusercontent.com/jgraph/drawio/v${version}/src/main/webapp/js`;
const OUTPUT = fileURLToPath(
  new URL("../data/aws-icons.json", import.meta.url),
);

const download = async (path: string): Promise<string> => {
  const response = await fetch(`${SOURCE}/${path}`, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    throw new Error(`${response.url} を取れない（${response.status}）`);
  }
  return response.text();
};

const [sidebar, stencils] = await Promise.all([
  download("diagramly/sidebar/Sidebar-AWS4.js"),
  download("stencils.min.js"),
]);

const shapes = readShapeNames(stencils, "aws4.xml")
  .map((name) => name.toLowerCase().replaceAll(" ", "_"))
  .sort();
const known = new Set(shapes);

/** draw.io が、終わったサービスや古いアイコンを集めた分類。新しい図には使わせない */
const RETIRED_SECTION = "AWS (retired)";

/** ここに挙げたアイコンは、draw.io では 2 つの分類に別の色で出てくる。AWS の公式のアイコン集での分類を選ぶ */
const PREFERRED_SECTIONS: Record<string, string> = {
  api_gateway: "AWS / Network & Content Delivery",
  cloud_directory: "AWS / Security & Identity",
  compute_optimizer: "AWS / Management Tools",
  elastic_load_balancing: "AWS / Network & Content Delivery",
  shield_shield_advanced: "AWS / Security & Identity",
  snowball: "AWS / Storage",
  snowball_edge: "AWS / Storage",
};

const services: Record<string, string> = {};
const resources: Record<string, string> = {};
const colors = new Map<string, string>();
let section = "";
for (const line of sidebar.split("\n")) {
  section =
    /addPaletteFunctions\('[^']*', '([^']*)'/.exec(line)?.[1] ?? section;
  if (section === RETIRED_SECTION) continue;
  const variable = /var (n\d*) = (.*)/.exec(line);
  if (variable?.[1] && variable[2]) {
    colors.set(variable[1], /fillColor=(#\w{6})/.exec(variable[2])?.[1] ?? "");
  }
  const service = /\((n\d*) \+ 'resourceIcon;resIcon=' \+ gn \+ '\.(\w+);/.exec(
    line,
  );
  const resource = /\((n\d*) \+ '(\w+);/.exec(line);
  const [target, match] = service ? [services, service] : [resources, resource];
  const color = colors.get(match?.[1] ?? "");
  const name = match?.[2];
  if (!color || !name || !known.has(name)) continue;
  if ((PREFERRED_SECTIONS[name] ?? section) === section) target[name] ??= color;
}

const counts = [services, resources, shapes].map(
  (found) => Object.keys(found).length,
);
if (counts.includes(0)) {
  throw new Error(
    "アイコンを読み取れない。draw.io のソース（Sidebar-AWS4.js か stencils.min.js）の書き方が変わっている。一覧は書き換えていない",
  );
}

const missing = Object.keys(PREFERRED_SECTIONS).filter(
  (name) => !(name in services) && !(name in resources),
);
if (missing.length > 0) {
  throw new Error(
    `${missing.join("・")} が、選んだ分類に無い。draw.io の分類の名前が変わったか、アイコンが引退した。一覧は書き換えていない`,
  );
}

const sort = (icons: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(icons).sort(([a], [b]) => a.localeCompare(b)),
  );

writeFileSync(
  OUTPUT,
  `${JSON.stringify({ drawioVersion: version, services: sort(services), resources: sort(resources), shapes }, null, 2)}\n`,
);
console.log(
  `draw.io ${version}: サービス ${Object.keys(services).length}、リソース ${Object.keys(resources).length}、形 ${shapes.length}`,
);
