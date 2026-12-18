// Shared helpers for the test suite (not a test file itself).
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), "utf8");
}

// Parse the array out of a `var SITES... = [...];` file without eval — the
// arrays are pure JSON.
function parseArray(content, label) {
  const start = content.indexOf("[");
  const end = content.lastIndexOf("]");
  if (start === -1 || end === -1 || end < start) throw new Error(`no array found in ${label}`);
  return JSON.parse(content.slice(start, end + 1));
}

function loadDataJs() {
  return parseArray(read("data.js"), "data.js");
}

function loadSplits() {
  return {
    core: parseArray(read("data-core.min.js"), "data-core.min.js"),
    github: parseArray(read("data-github.min.js"), "data-github.min.js"),
    agentic: parseArray(read("data-agentic.min.js"), "data-agentic.min.js"),
  };
}

function byIdMap(entries) {
  return new Map(entries.map((e) => [e.id, e]));
}

const SITE = "https://freelyungated.vercel.app";

module.exports = { ROOT, read, parseArray, loadDataJs, loadSplits, byIdMap, SITE };
