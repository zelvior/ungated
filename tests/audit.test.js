// Lifetime audit as tests: SEO/AI-engine files, structured data, sitemap,
// and the GitHub automation (CI, daily audit, triage, dependabot, templates).
// If any of these break, `npm test` fails — locally and in every workflow run.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { ROOT, read, loadDataJs } = require("./helpers.js");

const SITE = "https://freelyungated.vercel.app";
const SITES = loadDataJs();

// ----- llms.txt / llms-full.txt (AI engines) --------------------------------

test("llms.txt exists and reflects the live catalog totals", () => {
  const llms = read("llms.txt");
  assert.ok(llms.startsWith("# Ungated"), "llms.txt must start with the site heading");
  const total = SITES.length.toLocaleString("en-US");
  assert.ok(llms.includes(total), `llms.txt should state the live total (${total})`);
  assert.ok(llms.includes("tools.json"), "llms.txt must point at the JSON API");
  assert.ok(llms.includes("/compare"), "llms.txt should mention the compare page");
});

test("llms.txt lists every category with its exact count", () => {
  const llms = read("llms.txt");
  const counts = new Map();
  for (const s of SITES) counts.set(s.category, (counts.get(s.category) || 0) + 1);
  assert.ok(counts.size >= 9, `expected ≥9 categories, got ${counts.size}`);
  for (const [cat, n] of counts) {
    assert.ok(llms.includes(`- [${cat}]`), `llms.txt missing category section: ${cat}`);
    assert.ok(llms.includes(`: ${n.toLocaleString("en-US")} tools`), `llms.txt wrong count for ${cat} (want ${n})`);
  }
});

test("llms-full.txt carries a deep extract of top entries", () => {
  const full = read("llms-full.txt");
  const lines = full.split("\n").filter((l) => /^\d+\.\s+\*\*/.test(l));
  assert.ok(lines.length >= 100, `llms-full.txt should feature ≥100 entries, got ${lines.length}`);
  assert.ok(full.includes(SITE + "/api/tools.json"), "llms-full.txt must link the full JSON catalog");
});

// ----- sitemap / robots -----------------------------------------------------

test("sitemap covers every public page", () => {
  const sm = read("sitemap.xml");
  for (const p of ["/", "/about", "/api", "/compare", "/search"]) {
    assert.ok(sm.includes(`${SITE}${p}`), `sitemap missing ${p}`);
  }
  assert.ok(sm.includes("<lastmod>"), "sitemap should carry lastmod");
});

test("robots.txt points engines at the sitemap and llms files", () => {
  const rb = read("robots.txt");
  assert.ok(rb.includes(`Sitemap: ${SITE}/sitemap.xml`));
  assert.ok(rb.includes("llms.txt"));
});

// ----- structured data ------------------------------------------------------

function jsonLdBlocks(file) {
  const html = read(file);
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
}

test("index.html ships parseable WebSite + SearchAction JSON-LD", () => {
  const blocks = jsonLdBlocks("index.html");
  const site = blocks.find((b) => b["@type"] === "WebSite");
  assert.ok(site, "WebSite JSON-LD missing");
  assert.ok(site.potentialAction && site.potentialAction["@type"] === "SearchAction");
  assert.ok(site.potentialAction.target.urlTemplate.includes("{search_term_string}"));
});

test("about.html ships parseable FAQPage JSON-LD matching a visible FAQ", () => {
  const blocks = jsonLdBlocks("about.html");
  const faq = blocks.find((b) => b["@type"] === "FAQPage");
  assert.ok(faq, "FAQPage JSON-LD missing");
  assert.ok(faq.mainEntity.length >= 4, "FAQ should have ≥4 questions");
  const html = read("about.html");
  for (const q of faq.mainEntity) {
    assert.ok(html.includes(q.name), `visible FAQ missing question: ${q.name}`);
  }
});

test("api.html ships Dataset JSON-LD for the public API", () => {
  const blocks = jsonLdBlocks("api.html");
  assert.ok(blocks.some((b) => b["@type"] === "Dataset"), "Dataset JSON-LD missing on api.html");
});

// ----- social meta on every page -------------------------------------------

for (const page of ["index.html", "search.html", "about.html", "api.html", "compare.html", "404.html"]) {
  test(`${page} has OG + Twitter meta`, () => {
    const html = read(page);
    assert.ok(html.includes('property="og:image"'), `${page}: og:image missing`);
    assert.ok(html.includes('name="twitter:card"'), `${page}: twitter:card missing`);
    assert.ok(html.includes('property="og:title"'), `${page}: og:title missing`);
  });
}

// ----- GitHub automation (the lifetime watchdog) ----------------------------

test("CI workflow runs tests, syntax checks, and a build-drift gate", () => {
  const ci = read(path.posix.join(".github", "workflows", "ci.yml"));
  assert.ok(ci.includes("npm ci"));
  assert.ok(ci.includes("npm test"));
  assert.ok(ci.includes("npm run build"));
  assert.ok(ci.includes("git diff --exit-code"), "CI must fail when generated files drift");
  assert.ok(ci.includes("node --check"));
  // jsdom's undici needs zlib zstd (Node ≥22.15) — Node 20 crashes the suite
  assert.ok(/node-version: 22/.test(ci), "CI must run on Node 22");
  const audit = read(path.posix.join(".github", "workflows", "audit.yml"));
  assert.ok(/node-version: 22/.test(audit), "audit must run on Node 22");
});

test("daily audit workflow exists with a schedule and auto-issue handling", () => {
  const audit = read(path.posix.join(".github", "workflows", "audit.yml"));
  assert.ok(/schedule:\s*\n\s*- cron:/.test(audit), "audit must run on a cron schedule");
  assert.ok(audit.includes("npm test"));
  assert.ok(audit.includes("issues.create"), "audit must open/update an issue on failure");
  assert.ok(audit.includes("state: \"closed\"") || audit.includes("state: 'closed'"), "audit must auto-close its issue when green");
});

test("issue triage workflow auto-labels and welcomes new issues", () => {
  const triage = read(path.posix.join(".github", "workflows", "triage.yml"));
  assert.ok(triage.includes("issues:"));
  assert.ok(triage.includes("types: [opened]"));
  assert.ok(triage.includes("issues.addLabels"));
  assert.ok(triage.includes("issues.createComment"));
});

test("dependabot keeps actions and npm deps updated", () => {
  const dep = read(path.posix.join(".github", "dependabot.yml"));
  assert.ok(dep.includes("package-ecosystem: npm"));
  assert.ok(dep.includes("package-ecosystem: github-actions"));
});

test("issue templates cover bugs and tool requests", () => {
  const dir = path.join(ROOT, ".github", "ISSUE_TEMPLATE");
  const files = fs.readdirSync(dir);
  assert.ok(files.includes("bug.yml"), "bug template missing");
  assert.ok(files.includes("tool-request.yml"), "tool request template missing");
  assert.ok(files.includes("config.yml"), "template config missing");
});

// ----- the new pages exist --------------------------------------------------

test("compare page ships with its renderer", () => {
  assert.ok(fs.existsSync(path.join(ROOT, "compare.html")));
  assert.ok(fs.existsSync(path.join(ROOT, "compare.js")));
  const js = read("compare.js");
  assert.ok(js.includes("URLSearchParams"), "compare.js must read ?a=/?b=");
  assert.ok(js.includes("replaceState"), "compare.js must keep the URL shareable");
});

// ----- brand logo wiring ----------------------------------------------------

test("logo.svg is a valid, palette-consistent SVG mark", () => {
  const svg = read("logo.svg");
  assert.ok(svg.includes("<svg"), "logo.svg must be an SVG");
  assert.ok(svg.includes('xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('viewBox="0 0 1254 1254"'), "logo should be the traced 1254×1254 canvas");
  assert.ok(svg.includes("#cc785c"), "logo should use the brand accent");
  assert.ok(svg.includes("#faf9f5"), "logo should use the brand background");
  assert.ok(!/--/.test(svg.replace(/<!--[\s\S]*?-->/g, "")), "no double hyphens outside comments (XML)");
});

for (const page of ["index.html", "search.html", "about.html", "api.html", "compare.html", "404.html"]) {
  test(`${page} wires the logo (favicon, nav, footer, manifest)`, () => {
    const html = read(page);
    assert.ok(html.includes('<link rel="icon" href="logo.svg" type="image/svg+xml"'), `${page}: SVG favicon missing`);
    assert.ok(html.includes('href="favicon-32.png"'), `${page}: PNG favicon fallback missing`);
    assert.ok(html.includes('href="favicon-180.png"'), `${page}: apple-touch-icon missing`);
    assert.ok(html.includes('href="site.webmanifest"'), `${page}: manifest link missing`);
    assert.ok((html.match(/class="brand-logo"/g) || []).length >= 2, `${page}: nav + footer logos missing`);
  });
}

// ----- v2 UI: floating pill, search window, live stars, async fonts --------

const ALL_PAGES = ["index.html", "search.html", "about.html", "api.html", "compare.html", "404.html"];

test("every page uses the floating pill header with a GitHub repo star button", () => {
  for (const page of ALL_PAGES) {
    const html = read(page);
    assert.ok(html.includes('class="nav-pill"'), `${page}: floating nav-pill missing`);
    assert.ok(html.includes('id="gh-star-count"'), `${page}: live star count anchor missing`);
    assert.ok(html.includes('href="https://github.com/zelvior/ungated"'), `${page}: GitHub repo link missing`);
    assert.ok(!html.includes("&#127922;"), `${page}: dice emoji replaced by lucide icon`);
    assert.ok(!html.includes("&#8644;"), `${page}: swap arrow entity replaced by lucide icon`);
  }
});

test("index + search open the search input from a header search window", () => {
  for (const page of ["index.html", "search.html"]) {
    const html = read(page);
    assert.ok(html.includes('id="searchwin"'), `${page}: search window missing`);
    assert.ok(html.includes('id="nav-search-btn"'), `${page}: header search trigger missing`);
    assert.ok(/id="searchwin"[\s\S]*id="search"/.test(html), `${page}: #search must live inside the search window`);
    assert.ok(!/class="search-wrap"/.test(html), `${page}: old hero search bar must be gone`);
  }
});

test("gridline font CSS loads async — desktop paint must never block on the CDN", () => {
  for (const page of ALL_PAGES) {
    const html = read(page);
    assert.ok(html.includes('media="print" onload="this.media=\'all\'"'), `${page}: font CSS still render-blocking`);
    assert.ok(html.includes('<link rel="preconnect" href="https://cdn.jsdelivr.net"'), `${page}: preconnect missing`);
    const blocking = html.match(/(?:^|\n) {2}<link rel="stylesheet" href="https:\/\/cdn\.jsdelivr\.net[^>]*>/g) || [];
    for (const tag of blocking) assert.ok(tag.includes('media="print"'), `${page}: render-blocking jsdelivr stylesheet`);
  }
});

test("app.js ships the icon fallbacks and lucide dices (no dead CDN favicons)", () => {
  const js = read("app.js");
  assert.ok(js.includes("app-icon-fallback"), "instant local letter tile under every favicon");
  assert.ok(js.includes('dices:'), "lucide dices key for the random buttons");
  assert.ok(js.includes("app-icon-fallback") && js.includes('onerror="this.remove()"'), "failed favicon fetch must fall back to the letter tile");
  const css = read("style.css");
  assert.ok(css.includes(".nav-pill"), "floating pill styles");
  assert.ok(css.includes(".hero-art-frame"), "hero art frame styles");
  assert.ok(!css.includes("background-clip: text"), "gradient-clip hero text is banned");
});

test("hero shows the generated art (not the logo) with no eyebrow pill", () => {
  const html = read("index.html");
  assert.ok(html.includes('src="hero-art.webp"'), "hero must show the generated image");
  assert.ok(fs.existsSync(path.join(ROOT, "hero-art.webp")), "hero-art.webp missing");
  assert.ok(!html.includes("hero-eyebrow"), "pill over the h1 is banned");
  assert.ok(!html.includes('src="logo-mark.svg"'), "hero must not reuse the logo mark");
  assert.ok(!html.includes("art-chip"), "no pill chips on the hero image");
  const css = read("style.css");
  assert.ok(/@media \(max-width: 560px\) \{\s*\.hero-art \{ display: none; \}/.test(css),
    "hero art must be hidden on mobile");
});

test("bottom nav is identical across every page and includes Submit", () => {
  const pages = ["index.html", "search.html", "about.html", "api.html", "compare.html", "404.html"];
  const navs = pages.map((p) => {
    const m = read(p).match(/<nav id="fnav"[\s\S]*?<\/nav>/);
    assert.ok(m, `${p} is missing the bottom nav`);
    return m[0].replace("fnav-item active", "fnav-item");
  });
  for (let i = 1; i < pages.length; i++) {
    assert.equal(navs[i], navs[0], `${pages[i]} bottom nav differs from index.html`);
  }
  assert.ok(navs[0].includes('data-fnav="submit"'), "bottom nav must include Submit");
  assert.ok(navs[0].includes("github.com/zelvior/ungated/issues/new"), "Submit must link to GitHub issues");
  for (const p of pages) {
    const html = read(p);
    assert.ok(html.includes('src="fnav.js?v=1"'), `${p} must load the shared fnav behavior`);
    assert.ok(html.includes('src="chat.js?v=7"'), `${p} must load the chat assistant`);
    assert.ok(html.includes('id="chat-panel"'), `${p} must ship the chat panel markup`);
  }
});

test("logo-mark.svg (transparent brand art) exists and matches the palette", () => {
  const mark = read("logo-mark.svg");
  assert.ok(mark.includes('viewBox="0 0 1254 1254"'));
  assert.ok(mark.includes("#141413") && mark.includes("#cc785c"), "mark must use ink + terracotta");
});

test("logo raster fallbacks exist and are real PNGs", () => {
  for (const f of ["favicon-32.png", "favicon-180.png", "logo-512.png"]) {
    const buf = fs.readFileSync(path.join(ROOT, f));
    assert.ok(buf.length > 300, `${f} suspiciously small`);
    assert.deepEqual([...buf.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47], `${f} is not a PNG`);
  }
});

test("site.webmanifest parses and references icons that exist", () => {
  const manifest = JSON.parse(read("site.webmanifest"));
  assert.ok(manifest.name.includes("Ungated"));
  assert.ok(manifest.theme_color === "#faf9f5");
  assert.ok(manifest.icons.length >= 3);
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.join(ROOT, icon.src)), `manifest icon missing: ${icon.src}`);
  }
});

test("README shows the logo", () => {
  assert.ok(read("README.md").includes('src="logo.svg"'), "README should render the logo");
});
