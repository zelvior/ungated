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
