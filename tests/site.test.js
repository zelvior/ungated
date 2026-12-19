// Site-level checks: no placeholder domains, every internal link resolves,
// sitemap/robots point at the live domain, and the required pages/assets exist.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { ROOT, read, SITE } = require("./helpers.js");

const PLACEHOLDER = "ungated.example.com";

function rootFiles(ext) {
  return fs
    .readdirSync(ROOT)
    .filter((f) => f.endsWith(ext) && fs.statSync(path.join(ROOT, f)).isFile());
}

test("no placeholder domain anywhere in the shipped source", () => {
  const offenders = [];
  const exts = [".html", ".js", ".css", ".txt", ".xml", ".md", ".json"];
  for (const ext of exts) {
    for (const f of rootFiles(ext)) {
      if (f.startsWith("data")) continue; // data files only contain catalog entries
      const content = fs.readFileSync(path.join(ROOT, f), "utf8");
      if (content.includes(PLACEHOLDER)) offenders.push(f);
    }
  }
  // generated API metadata should be clean too
  for (const f of ["api/index.json", "api/meta.json"]) {
    if (fs.readFileSync(path.join(ROOT, f), "utf8").includes(PLACEHOLDER)) offenders.push(f);
  }
  assert.deepEqual(offenders, [], `placeholder domain still present in: ${offenders.join(", ")}`);
});

test("required pages and assets exist", () => {
  for (const f of [
    "index.html",
    "search.html",
    "about.html",
    "api.html",
    "404.html",
    "robots.txt",
    "sitemap.xml",
    "og-image.png",
    "vercel.json",
    "package.json",
    "style.css",
    "app.js",
    "chat.js",
    "fnav.js",
    "db.js",
    "load-data.js",
    "data.js",
    "data-core.min.js",
    "data-github.min.js",
    "data-agentic.min.js",
    "split-data.js",
    "api.js",
  ]) {
    assert.ok(fs.existsSync(path.join(ROOT, f)), `missing required file: ${f}`);
  }
});

test("robots.txt and sitemap.xml use the live domain", () => {
  const robots = read("robots.txt");
  assert.ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`), "robots.txt must point at the live sitemap");
  assert.ok(!robots.includes("TODO"));

  const sitemap = read("sitemap.xml");
  assert.ok(!sitemap.includes("TODO"));
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 3, "sitemap should list the main pages");
  for (const loc of locs) {
    assert.ok(loc.startsWith(SITE + "/"), `sitemap loc not on live domain: ${loc}`);
  }
  assert.ok(locs.includes(SITE + "/"));
});

test("every internal href/src in every page resolves to a real file", () => {
  const broken = [];
  for (const page of rootFiles(".html")) {
    const html = read(page);
    const attrs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    for (const raw of attrs) {
      if (/^(https?:|data:|mailto:|tel:|javascript:|#)/.test(raw)) continue;
      let target = raw.split("#")[0].split("?")[0];
      if (!target) continue;
      target = target.replace(/^\//, "");
      if (!fs.existsSync(path.join(ROOT, target))) broken.push(`${page} -> ${raw}`);
    }
  }
  assert.deepEqual(broken, [], broken.join("\n"));
});

test("canonical/og:url tags point at the live domain", () => {
  for (const page of ["index.html", "search.html", "about.html", "api.html"]) {
    const html = read(page);
    const canonicals = [...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(canonicals.length === 1, `${page} should have exactly one canonical`);
    assert.ok(canonicals[0].startsWith(SITE), `${page} canonical not on live domain: ${canonicals[0]}`);
    assert.ok(html.includes(`property="og:image" content="${SITE}/og-image.png"`), `${page} missing og:image`);
  }
});

test("JSON-LD blocks are valid JSON", () => {
  for (const page of rootFiles(".html")) {
    const html = read(page);
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    for (const [i, m] of blocks.entries()) {
      try {
        JSON.parse(m[1]);
      } catch (e) {
        assert.fail(`${page} JSON-LD block #${i + 1} is invalid: ${e.message}`);
      }
    }
  }
});

test("every page links to Search so it isn't orphaned", () => {
  for (const page of ["index.html", "about.html", "api.html"]) {
    assert.ok(read(page).includes('href="search.html"'), `${page} does not link to search.html`);
  }
});

test("og-image.png is a real PNG", () => {
  const buf = fs.readFileSync(path.join(ROOT, "og-image.png"));
  assert.ok(buf.length > 1000, "og-image.png is suspiciously small");
  assert.deepEqual([...buf.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "not a PNG");
});
