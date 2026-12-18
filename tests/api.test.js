// The generated static API must stay in sync with the split data files —
// this is the check that would have caught "edited data.js, forgot to rebuild".
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { ROOT, read, parseArray, loadSplits, byIdMap, SITE } = require("./helpers.js");

const splits = loadSplits();
const MERGED = [...splits.core, ...splits.github, ...splits.agentic];

function loadApi(file) {
  return JSON.parse(read(path.posix.join("api", file)));
}

function canonical(entries) {
  return [...entries].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

test("api/tools.json matches the split data files", () => {
  const tools = loadApi("tools.json");
  assert.equal(tools.length, MERGED.length, "tools.json count != split data count");
  assert.equal(JSON.stringify(canonical(tools)), JSON.stringify(canonical(MERGED)));
});

test("every id has its own api/tools/{id}.json file with the same content", () => {
  const missing = [];
  for (const s of MERGED) {
    const p = path.join(ROOT, "api", "tools", `${s.id}.json`);
    if (!fs.existsSync(p)) {
      missing.push(s.id);
      continue;
    }
    const got = JSON.parse(fs.readFileSync(p, "utf8"));
    if (JSON.stringify(got) !== JSON.stringify(s)) missing.push(`${s.id} (content differs)`);
  }
  assert.deepEqual(missing, [], missing.slice(0, 10).join(", "));
});

test("no orphan tool files left over from renamed ids", () => {
  const ids = new Set(MERGED.map((s) => s.id));
  const orphans = fs
    .readdirSync(path.join(ROOT, "api", "tools"))
    .filter((f) => f.endsWith(".json"))
    .filter((f) => !ids.has(f.replace(/\.json$/, "")));
  assert.deepEqual(orphans, [], `orphan api files: ${orphans.slice(0, 10).join(", ")}`);
});

test("api/categories.json counts match the data", () => {
  const cats = loadApi("categories.json");
  const expected = new Map();
  for (const s of MERGED) expected.set(s.category, (expected.get(s.category) || 0) + 1);
  assert.equal(cats.length, expected.size);
  for (const c of cats) {
    assert.equal(c.count, expected.get(c.name), `count mismatch for ${c.name}`);
    assert.ok(c.slug && /^[a-z0-9-]+$/.test(c.slug), `bad slug for ${c.name}: ${c.slug}`);
  }
});

test("api/meta.json totals, prices, and source are correct", () => {
  const meta = loadApi("meta.json");
  assert.equal(meta.total, MERGED.length);
  const actualPrices = [...new Set(MERGED.map((s) => s.price))].sort();
  assert.deepEqual([...meta.prices].sort(), actualPrices);
  assert.equal(meta.source, "https://github.com/zelvior/ungated");
  assert.ok(meta.generated && !isNaN(Date.parse(meta.generated)), "generated date must be ISO");
});

test("api/index.json advertises the real count and every documented endpoint", () => {
  const idx = loadApi("index.json");
  assert.ok(idx.description.includes(String(MERGED.length)), `description should mention ${MERGED.length}: ${idx.description}`);
  for (const ep of [
    "GET /api/tools.json",
    "GET /api/tools/category/{slug}.json",
    "GET /api/tools/category/{slug}/{price}.json",
    "GET /api/tools/{id}.json",
    "GET /api/categories.json",
    "GET /api/meta.json",
  ]) {
    assert.ok(idx.endpoints[ep], `missing endpoint doc: ${ep}`);
  }
});

test("category + price endpoint files exist for every non-empty combination", () => {
  const missing = [];
  for (const cat of new Set(MERGED.map((s) => s.category))) {
    const slug = cat.toLowerCase().replace(/&/g, "and").replace(/\s+/g, "-");
    for (const price of new Set(MERGED.filter((s) => s.category === cat).map((s) => s.price))) {
      const p = path.join(ROOT, "api", "tools", "category", `${slug}/${price.toLowerCase()}.json`);
      if (!fs.existsSync(p)) missing.push(`${slug}/${price.toLowerCase()}`);
    }
  }
  assert.deepEqual(missing, [], missing.join(", "));
});

test("no leftover placeholder domain inside the generated API", () => {
  assert.ok(!read(path.posix.join("api", "index.json")).includes("example.com"));
  assert.ok(!read(path.posix.join("api", "meta.json")).includes("example.com"));
  assert.equal(loadApi("meta.json").source.includes(SITE.replace("https://", "")) ? 1 : 0, 0);
});
