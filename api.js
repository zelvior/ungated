#!/usr/bin/env node
/* UNGATED — static JSON API generator
 * Runs at build time:  node api.js   (or: npm run build — split-data.js + api.js)
 * Reads the split data files and writes api/ with one endpoint file per resource.
 * Deploy the api/ folder next to the site — works on any static host.
 */
const fs = require("fs");
const path = require("path");

// Read a split data file (var SITES_XXX = [...];) without eval — the array is pure JSON.
function loadSplit(filename) {
  const content = fs.readFileSync(path.join(__dirname, filename), "utf8");
  const start = content.indexOf("[");
  const end = content.lastIndexOf("]");
  if (start === -1 || end === -1 || end < start) throw new Error(`Could not parse ${filename}`);
  return JSON.parse(content.slice(start, end + 1));
}

const allSites = [
  ...loadSplit("data-core.min.js"),
  ...loadSplit("data-github.min.js"),
  ...loadSplit("data-agentic.min.js"),
];

// Integrity: ids are API paths + bookmark keys, urls are dedupe keys — both unique.
const seenUrls = new Set();
const seenIds = new Set();
const SITES = [];
for (const s of allSites) {
  if (seenUrls.has(s.url)) continue; // defensive: identical URL listed twice
  if (seenIds.has(s.id)) {
    throw new Error(`Duplicate id "${s.id}" — fix data.js and run \`node split-data.js\``);
  }
  seenUrls.add(s.url);
  seenIds.add(s.id);
  SITES.push(s);
}

const outDir = path.join(__dirname, "api");
fs.mkdirSync(outDir, { recursive: true });
for (const d of ["tools", "tools/category"]) fs.rmSync(path.join(outDir, d), { recursive: true, force: true });

function write(file, obj) {
  const p = path.join(outDir, file);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + "\n");
}

const slug = (c) => c.toLowerCase().replace(/&/g, "and").replace(/\s+/g, "-");
const categories = [...new Set(SITES.map((s) => s.category))];
const prices = ["Free", "Freemium", "Paid"].filter((p) => SITES.some((s) => s.price === p));

write("index.json", {
  name: "Ungated API",
  description: `Static JSON directory of ${SITES.length} free-tier and open websites.`,
  base: "/api",
  endpoints: {
    "GET /api/tools.json": "All tools",
    "GET /api/tools/category/{slug}.json": "Tools by category",
    "GET /api/tools/category/{slug}/{price}.json": `Tools by category + price (${prices.join(" | ")})`,
    "GET /api/tools/{id}.json": "Single tool by slug id",
    "GET /api/categories.json": "Category names + counts",
    "GET /api/meta.json": "API metadata",
  },
});

write("meta.json", {
  total: SITES.length,
  categories: categories.map((c) => ({ name: c, slug: slug(c) })),
  prices,
  generated: new Date().toISOString(),
  source: "https://github.com/zelvior/ungated",
});

write(
  "categories.json",
  categories.map((c) => ({
    name: c,
    slug: slug(c),
    count: SITES.filter((s) => s.category === c).length,
  }))
);

write("tools.json", SITES);

for (const c of categories) {
  const inCat = SITES.filter((s) => s.category === c);
  write(`tools/category/${slug(c)}.json`, inCat);
  for (const p of prices) {
    const inPrice = inCat.filter((s) => s.price === p);
    if (inPrice.length) write(`tools/category/${slug(c)}/${p.toLowerCase()}.json`, inPrice);
  }
}

for (const s of SITES) write(`tools/${s.id}.json`, s);

console.log(
  `api/: wrote index, meta, categories, tools + ${SITES.length} tool files ` +
    `(${categories.length} categories, ${prices.join("/")})`
);
