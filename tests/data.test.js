// Data integrity: data.js is the source of truth; the split files the site
// actually loads must stay byte-for-byte in sync with it.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { read, loadDataJs, loadSplits, byIdMap } = require("./helpers.js");

const KNOWN_CATEGORIES = new Set([
  "Cloud & Hosting",
  "Developer Tools",
  "APIs",
  "AI Tools",
  "Design",
  "Freebies",
  "Productivity",
  "GitHub Repos",
  "Agentic Skills",
]);
const KNOWN_PRICES = new Set(["Free", "Freemium", "Paid"]);
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

const SITES = loadDataJs();

test("data.js parses and is non-trivial", () => {
  assert.ok(SITES.length >= 1000, `expected a real catalog, got ${SITES.length}`);
});

test("every entry has the required shape", () => {
  const problems = [];
  for (const s of SITES) {
    if (typeof s.id !== "string" || !ID_RE.test(s.id)) problems.push(`bad id: ${JSON.stringify(s.id)}`);
    if (typeof s.title !== "string" || !s.title.trim()) problems.push(`bad title for ${s.id}`);
    if (typeof s.url !== "string" || !/^https?:\/\/[^/\s]+/.test(s.url)) problems.push(`bad url for ${s.id}: ${s.url}`);
    if (typeof s.description !== "string" || !s.description.trim()) problems.push(`bad description for ${s.id}`);
    if (!Array.isArray(s.tags) || s.tags.length === 0 || s.tags.some((t) => typeof t !== "string" || !t)) {
      problems.push(`bad tags for ${s.id}`);
    }
    if (!KNOWN_CATEGORIES.has(s.category)) problems.push(`unknown category for ${s.id}: ${s.category}`);
    if (!KNOWN_PRICES.has(s.price)) problems.push(`unknown price for ${s.id}: ${s.price}`);
  }
  assert.deepEqual(problems, [], problems.slice(0, 20).join("\n"));
});

test("ids are unique (API paths + bookmark keys)", () => {
  const seen = new Set();
  const dups = [];
  for (const s of SITES) {
    if (seen.has(s.id)) dups.push(s.id);
    seen.add(s.id);
  }
  assert.deepEqual(dups, [], `duplicate ids: ${dups.join(", ")}`);
});

test("urls are unique (dedupe key in load-data.js + api.js)", () => {
  const seen = new Set();
  const dups = [];
  for (const s of SITES) {
    if (seen.has(s.url)) dups.push(s.url);
    seen.add(s.url);
  }
  assert.deepEqual(dups, [], `duplicate urls: ${dups.slice(0, 5).join(", ")}`);
});

test("split files exist and match data.js exactly", () => {
  const splits = loadSplits();
  const merged = [...splits.core, ...splits.github, ...splits.agentic];
  assert.equal(merged.length, SITES.length, "split files total != data.js total");

  const a = byIdMap(SITES);
  const b = byIdMap(merged);
  assert.equal(b.size, SITES.length, "split files contain duplicate ids");
  const mismatched = [];
  for (const [id, entry] of a) {
    const other = b.get(id);
    if (!other) mismatched.push(`${id}: missing from split files`);
    else if (JSON.stringify(other) !== JSON.stringify(entry)) mismatched.push(`${id}: content differs`);
  }
  assert.deepEqual(mismatched, [], mismatched.slice(0, 10).join("\n"));
});

test("split grouping matches the documented categories", () => {
  const splits = loadSplits();
  const coreCats = new Set(splits.core.map((s) => s.category));
  const githubCats = new Set(splits.github.map((s) => s.category));
  const agenticCats = new Set(splits.agentic.map((s) => s.category));
  assert.deepEqual([...githubCats], ["GitHub Repos"]);
  assert.deepEqual([...agenticCats], ["Agentic Skills"]);
  for (const c of coreCats) {
    assert.ok(!["GitHub Repos", "Agentic Skills"].includes(c), `core file has ${c}`);
  }
  // every category appears somewhere
  const all = new Set([...coreCats, ...githubCats, ...agenticCats]);
  assert.equal(all.size, KNOWN_CATEGORIES.size, "categories covered by split files != known categories");
});

test("data.js header stays honest about the catalog size", () => {
  const header = read("data.js").slice(0, 600);
  assert.ok(!/1,400\+/.test(header), "data.js header still claims 1,400+ entries");
});
