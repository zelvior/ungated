#!/usr/bin/env node
/* Ungated — internal link & asset checker (offline, zero deps).
 * Scans every root HTML file for local href/src targets and verifies they
 * exist on disk. Run: node scripts/check-links.js   (exit 1 = broken links) */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html"));

const problems = [];
const seen = new Set();

function exists(target) {
  // resolve a local target like "about.html", "api/tools.json", "style.css?v=4"
  const clean = target.split("#")[0].split("?")[0];
  if (!clean) return true; // pure fragment links
  if (clean.startsWith("/")) clean.slice(1);
  const p = path.join(ROOT, clean.replace(/^\//, ""));
  return fs.existsSync(p);
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  const refs = [...html.matchAll(/(?:href|src)=["']([^"']+)["']/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (/^(https?:|data:|mailto:|javascript:|#|\/\/)/i.test(ref)) continue;
    const key = `${file} -> ${ref}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!exists(ref)) problems.push(`${file}: broken local reference "${ref}"`);
  }
}

// Cross-file guarantees: every HTML page must ship the theme + (if present) og:image file
for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(ROOT, file), "utf8");
  if (file !== "compare.html" && !html.includes("style.css")) problems.push(`${file}: missing style.css link`);
  const og = html.match(/og:image" content="([^"]+)"/);
  if (og && /^https?:\/\/freelyungated\.vercel\.app\//.test(og[1])) {
    const local = og[1].replace("https://freelyungated.vercel.app/", "");
    if (!fs.existsSync(path.join(ROOT, local))) problems.push(`${file}: og:image target missing on disk (${local})`);
  }
}

if (problems.length) {
  console.error(`check-links: ${problems.length} problem(s)`);
  for (const p of problems) console.error("  - " + p);
  process.exit(1);
}
console.log(`check-links: ${htmlFiles.length} pages, ${seen.size} local references — all resolve`);
