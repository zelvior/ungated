#!/usr/bin/env node
/*
 * UNGATED — split data.js into the three fault-tolerant runtime data files.
 *
 *   data.js  (source of truth, edited by contributors)
 *     └─ node split-data.js ─▶ data-core.min.js     (SITES_CORE)
 *                             data-github.min.js   (SITES_GITHUB)
 *                             data-agentic.min.js  (SITES_AGENTIC)
 *
 * The site (load-data.js) and the API generator (api.js) read the split files,
 * so run this after every edit to data.js — or just `npm run build`, which runs
 * this and then api.js.
 */
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;

// ---- read + parse the source of truth -------------------------------------
const raw = fs.readFileSync(path.join(ROOT, "data.js"), "utf8");
const start = raw.indexOf("[");
const end = raw.lastIndexOf("]");
if (start === -1 || end === -1 || end < start) {
  console.error("split-data.js: could not find the SITES array in data.js");
  process.exit(1);
}
let SITES;
try {
  SITES = JSON.parse(raw.slice(start, end + 1));
} catch (e) {
  console.error("split-data.js: data.js is not valid JSON inside the SITES array —", e.message);
  process.exit(1);
}

// ---- split groups: every category must be covered exactly once -------------
const GROUPS = [
  {
    file: "data-core.min.js",
    varName: "SITES_CORE",
    categories: ["Cloud & Hosting", "Developer Tools", "APIs", "AI Tools", "Design", "Freebies", "Productivity"],
  },
  { file: "data-github.min.js", varName: "SITES_GITHUB", categories: ["GitHub Repos"] },
  { file: "data-agentic.min.js", varName: "SITES_AGENTIC", categories: ["Agentic Skills"] },
];

const known = new Set(GROUPS.flatMap((g) => g.categories));
const unknown = [...new Set(SITES.map((s) => s.category).filter((c) => !known.has(c)))];
if (unknown.length) {
  console.error("split-data.js: categor(ies) not covered by any split group:", unknown.join(", "));
  process.exit(1);
}

// ---- integrity checks before writing ---------------------------------------
const seenIds = new Set();
const seenUrls = new Set();
for (const s of SITES) {
  if (seenIds.has(s.id)) {
    console.error(`split-data.js: duplicate id "${s.id}" in data.js — ids must be unique`);
    process.exit(1);
  }
  if (seenUrls.has(s.url)) {
    console.error(`split-data.js: duplicate url "${s.url}" in data.js`);
    process.exit(1);
  }
  seenIds.add(s.id);
  seenUrls.add(s.url);
}

// ---- write ------------------------------------------------------------------
const header =
  "/*\n" +
  " * UNGATED — static database (split)\n" +
  " * Auto-generated from data.js — do not edit by hand.\n" +
  " * Run `node split-data.js` (or `npm run build`) after editing data.js.\n" +
  " */\n";

let total = 0;
for (const g of GROUPS) {
  const sites = SITES.filter((s) => g.categories.includes(s.category));
  total += sites.length;
  const content = `${header}var ${g.varName} = ${JSON.stringify(sites)};\n`;
  fs.writeFileSync(path.join(ROOT, g.file), content);
  console.log(`${g.file}: ${sites.length} sites`);
}

if (total !== SITES.length) {
  console.error(`split-data.js: lost sites during split (${total} != ${SITES.length})`);
  process.exit(1);
}
console.log(`Total: ${SITES.length} sites split into ${GROUPS.length} files.`);
