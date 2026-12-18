// Chat assistant logic tests — runs the REAL answer()/parseMods() from chat.js
// through the __UNGATED_CHAT_TEST__ hook chat.js exposes for exactly this.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

// ---- minimal browser environment so chat.js can evaluate --------------------
const FIXTURE = [
  {
    id: "freelinux",
    title: "FreeLinux",
    url: "https://freelinux.example.org",
    category: "Cloud & Hosting",
    description: "free hosting with no credit card required",
    tags: ["cloud-hosting"],
    price: "Free",
  },
  {
    id: "freelinux2",
    title: "FreeLinux Two",
    url: "https://freelinux2.example.org",
    category: "Cloud & Hosting",
    description: "another free hosting provider, no credit card",
    tags: ["cloud-hosting"],
    price: "Free",
  },
  {
    id: "paidhost",
    title: "PaidHost",
    url: "https://paidhost.example.org",
    category: "Cloud & Hosting",
    description: "premium hosting for teams",
    tags: ["cloud-hosting"],
    price: "Paid",
  },
  {
    id: "repogit",
    title: "RepoGit",
    url: "https://github.com/example/repogit",
    category: "GitHub Repos",
    description: "a git repository host",
    tags: ["github"],
    price: "Free",
  },
];

global.window = {};
global.document = {
  readyState: "complete",
  getElementById: () => null,
  addEventListener: () => {},
};
global.SITES = FIXTURE;
global.__UNGATED_CHAT_TEST__ = {};

require("../chat.js");

const api = global.__UNGATED_CHAT_TEST__.api;
assert.ok(api && api.answer && api.parseMods, "chat.js did not expose its test hook");

beforeEach(() => {
  global.window.SavedSet = new Set();
});

test("greeting mentions the live catalog size", () => {
  const res = api.answer("hello");
  assert.ok(res.text.includes("Hi!"));
  assert.ok(res.text.includes(String(FIXTURE.length)), "greeting should use SITES.length, not a hardcoded count");
});

test("a concrete query returns ranked matches from the catalog", () => {
  const res = api.answer("free hosting no credit card");
  assert.ok(res.sites.length > 0, "expected matches for 'free hosting'");
  const ids = res.sites.map((s) => s.id);
  assert.ok(ids.includes("freelinux"), `freelinux missing from ${ids}`);
  // For a free-tier query the free hosts must outrank the paid one
  const paidIdx = ids.indexOf("paidhost");
  if (paidIdx !== -1) {
    assert.ok(paidIdx > ids.indexOf("freelinux"), "free tool must rank above paid tool for a free query");
  }
  assert.ok(res.text.length > 0);
});

test("saved-sites follow-up reads the bookmark set", () => {
  global.window.SavedSet = new Set(["repogit"]);
  const res = api.answer("what did I save");
  assert.ok(res.sites.some((s) => s.id === "repogit"), "saved site should be listed");
  assert.ok(res.text.includes("You've saved"));
});

test("saved-sites follow-up with no bookmarks says so", () => {
  const res = api.answer("show my bookmarks");
  assert.equal(res.sites.length, 0);
  assert.ok(res.text.includes("haven't saved"));
});

test("X vs Y comparison resolves both sides and auto-researches", () => {
  const res = api.answer("RepoGit vs PaidHost");
  assert.equal(res.sites.length, 2);
  assert.equal(res.autoResearch, true);
  assert.ok(res.text.includes("Comparing RepoGit and PaidHost"));
});

test("X vs Y with unknown names fails gracefully", () => {
  const res = api.answer("FooBar vs BazQux");
  assert.equal(res.sites.length, 0);
  assert.ok(res.text.includes("couldn't match"));
});

test("parseMods extracts top-N, free flag, and versus sides", () => {
  const m = api.parseMods("top 3 free freelinux vs paidhost");
  assert.equal(m.limit, 3);
  assert.equal(m.free, true);
  assert.equal(m.vs.length, 2);
});

test("top-N caps the result list", () => {
  const res = api.answer("top 1 free hosting");
  assert.ok(res.sites.length <= 1, `expected at most 1 site, got ${res.sites.length}`);
});

test("nonsense input gets a helpful reply instead of a crash", () => {
  const res = api.answer("!!!");
  assert.ok(res.sites.length === 0);
  assert.ok(res.text.length > 0);
});

// ---------------------------------------------------------------------------
// v3 upgrades: typo tolerance, context actions, commands, chips, comparison
// ---------------------------------------------------------------------------

test("typo tolerance: near-miss tokens get corrected against the vocabulary", () => {
  assert.equal(api.correctToken("hosing"), "hosting");
  assert.equal(api.correctToken("freelinux"), "freelinux", "in-vocab tokens must not be touched");
  const res = api.answer("hosing");
  assert.ok(res.sites.length > 0, "corrected query should still find results");
  assert.ok(res.note && res.note.includes("hosing"), `expected a tidied note, got: ${res.note}`);
});

test("/stats and /categories report the real catalog", () => {
  const stats = api.answer("/stats");
  assert.ok(stats.text.includes(String(FIXTURE.length)), "stats should include the total");
  assert.ok(/categor/i.test(stats.text));
  const cats = api.answer("what categories");
  assert.ok(cats.text.includes("Cloud & Hosting"));
  assert.ok(cats.text.includes("GitHub Repos"));
});

test("surprise me samples real entries", () => {
  const res = api.answer("surprise me");
  assert.equal(res.sites.length, 3);
  const ids = new Set(FIXTURE.map((s) => s.id));
  for (const s of res.sites) assert.ok(ids.has(s.id), `unknown site ${s.id}`);
});

test("context actions: save / open / research operate on the last result page", () => {
  const first = api.answer("hosting");
  assert.ok(first.sites.length >= 2, "need results to act on");
  const top = first.sites[0];

  const saveRes = api.answer("save 1");
  assert.deepEqual(saveRes.save, [top.id], "save 1 should target the first pick");

  const openRes = api.answer("open 2");
  assert.equal(openRes.detail, first.sites[1].id, "open 2 should target the second pick");

  const researchRes = api.answer("research it");
  assert.equal(researchRes.autoResearch, true);
  assert.equal(researchRes.sites[0].id, top.id, "'it' resolves to the first pick");
});

test("pagination: more walks forward, exhausted lists say so", () => {
  const first = api.answer("hosting");
  const n = first.sites.length;
  const more = api.answer("more");
  if (n < 6) {
    assert.equal(more.sites.length, 0);
    assert.ok(/everything/i.test(more.text), `expected exhaustion message, got: ${more.text}`);
  } else {
    assert.ok(more.sites.length > 0);
  }
});

test("alternatives to X stay in the same neighborhood", () => {
  const base = FIXTURE.find((s) => s.id === "freelinux2");
  const res = api.answer("alternatives to FreeLinux Two");
  assert.ok(res.sites.length > 0, "expected alternatives");
  assert.ok(!res.sites.some((s) => s.id === "freelinux2"), "must not include the base site");
  assert.ok(res.sites.every((s) => s.category === base.category), "alternatives should share the category");
  assert.ok(res.text.includes("FreeLinux Two"));
  // a single-entry profile degrades gracefully instead of crashing
  const solo = api.answer("alternatives to RepoGit");
  assert.equal(solo.sites.length, 0);
  assert.ok(/close enough/i.test(solo.text));
});

test("pasted URLs resolve to catalog entries", () => {
  const hit = api.answer("https://freelinux.example.org/");
  assert.equal(hit.sites.length, 1);
  assert.equal(hit.sites[0].id, "freelinux");
  const miss = api.answer("https://not-in-catalog.example.org/");
  assert.equal(miss.sites.length, 0);
  assert.ok(miss.text.includes("not-in-catalog.example.org"));
});

test("/help lists real capabilities", () => {
  const res = api.answer("/help");
  assert.ok(res.text.includes(String(FIXTURE.length)));
  assert.ok(/alternatives/i.test(res.text));
  assert.ok(Array.isArray(res.chips) && res.chips.length > 0, "help should offer chips");
});

test("clear saved empties the bookmark set", () => {
  global.window.SavedSet = new Set(["repogit", "paidhost"]);
  const res = api.answer("clear saved");
  assert.equal(res.clearSaved, true);
  assert.ok(res.text.includes("2"));
});

test("X vs Y returns a structured comparison payload", () => {
  const res = api.answer("RepoGit vs PaidHost");
  assert.ok(res.compare, "compare payload missing");
  assert.equal(res.compare.a.id, "repogit");
  assert.equal(res.compare.b.id, "paidhost");
  assert.equal(res.autoResearch, true);
});

test("every result answer ships clickable chips with queries", () => {
  const res = api.answer("hosting");
  assert.ok(Array.isArray(res.chips) && res.chips.length > 0, "chips missing");
  for (const c of res.chips) {
    assert.ok(c.label && c.q, `chip needs label+q: ${JSON.stringify(c)}`);
  }
  assert.ok(res.meta && res.meta.includes("catalog"), `meta line missing: ${res.meta}`);
});

test("free-tier refinement ranks only Free entries on top", () => {
  const res = api.answer("free");
  assert.ok(res.sites.length > 0);
  assert.equal(res.sites[0].price, "Free", "a free query must lead with Free entries");
});
