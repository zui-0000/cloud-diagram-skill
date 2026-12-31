#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { readAsarFile } from "./lib/readAsarFile.ts";

const RESOURCES =
  process.argv[2] ?? "/Applications/draw.io.app/Contents/Resources";
const WEBAPP = "drawio/src/main/webapp";
const OUTPUT = fileURLToPath(
  new URL("../data/aws-icons.json", import.meta.url),
);

const archive = readFileSync(`${RESOURCES}/app.asar`);
const sidebar = readAsarFile(
  archive,
  `${WEBAPP}/js/diagramly/sidebar/Sidebar-AWS4.js`,
);
const stencils = readAsarFile(archive, `${WEBAPP}/stencils/aws4.xml`);
const packageJson: unknown = JSON.parse(readAsarFile(archive, "package.json"));

const shapes = [...stencils.matchAll(/<shape[^>]*\sname="([^"]+)"/g)]
  .map(([, name = ""]) => name.toLowerCase().replaceAll(" ", "_"))
  .sort();
const known = new Set(shapes);

/** ここに挙げたアイコンは、draw.io では 2 つの分類に別の色で出てくる。AWS の公式のアイコン集での分類を選ぶ */
const PREFERRED_SECTIONS: Record<string, string> = {
  api_gateway: "AWS / Network & Content Delivery",
  cloud_directory: "AWS / Security, Identity & Compliance",
  compute_optimizer: "AWS / Management & Governance",
  elastic_load_balancing: "AWS / Network & Content Delivery",
  quantum_ledger_database: "AWS / Database",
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
    "アイコンを読み取れない。draw.io の中の書き方が変わっている。一覧は書き換えていない",
  );
}

const version =
  typeof packageJson === "object" &&
  packageJson !== null &&
  "version" in packageJson
    ? String(packageJson.version)
    : "不明";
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
