// load-data.js: parallel loading, URL dedupe, and — critically — the contract
// that callbacks ALWAYS fire, even when every data file fails (otherwise the
// UI hangs on an infinite skeleton).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
const { read } = require("./helpers.js");

const FILES = {
  "data-core.min.js": ["SITES_CORE", [
    { id: "a", url: "https://a.example/", title: "A" },
    { id: "b", url: "https://b.example/", title: "B" },
  ]],
  "data-github.min.js": ["SITES_GITHUB", [
    { id: "c", url: "https://c.example/", title: "C" },
    { id: "b-dup", url: "https://b.example/", title: "B (dup url)" },
  ]],
  "data-agentic.min.js": ["SITES_AGENTIC", [
    { id: "d", url: "https://d.example/", title: "D" },
  ]],
};

function bootLoader(failing = []) {
  const vc = new VirtualConsole(); // silence [Ungated] logs
  const dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", {
    url: "https://freelyungated.vercel.app/",
    runScripts: "outside-only",
    virtualConsole: vc,
  });
  const { window } = dom;

  // Pretend script tags "load": define the global (or fail), then fire onload/onerror
  window.document.head.appendChild = (el) => {
    const name = new URL(el.src).pathname.split("/").pop();
    const shouldFail = failing.includes(name);
    queueMicrotask(() => {
      if (shouldFail) {
        if (el.onerror) el.onerror();
      } else {
        const entry = FILES[name];
        if (entry) window[entry[0]] = entry[1];
        if (el.onload) el.onload();
      }
    });
    return el;
  };

  let notified = null;
  window.onSitesLoaded = [(sites) => { notified = sites; }];
  window.eval(read("load-data.js"));

  return {
    window,
    async wait() {
      const deadline = Date.now() + 2000;
      while (notified === null && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10));
      return notified;
    },
  };
}

// ids as a plain node-side array (values cross the jsdom realm boundary)
const idsOf = (sites) => [...sites].map((s) => s.id).sort();

test("merges all three files and deduplicates by url", async () => {
  const loader = bootLoader();
  const sites = await loader.wait();
  assert.ok(sites, "callback never fired");
  assert.equal(sites.length, 4, "expected 4 unique urls (b listed twice)");
  assert.deepEqual(idsOf(sites), ["a", "b", "c", "d"]);
  assert.deepEqual(idsOf(loader.window.SITES), ["a", "b", "c", "d"]);
});

test("one failed file doesn't take the catalog down", async () => {
  const loader = bootLoader(["data-github.min.js"]);
  const sites = await loader.wait();
  assert.ok(sites, "callback never fired");
  // core (a, b) + agentic (d) survive; github (c) is gone
  assert.deepEqual(idsOf(sites), ["a", "b", "d"], "core+agentic should survive a github failure");
});

test("total failure still notifies with an empty array (no infinite skeleton)", async () => {
  const loader = bootLoader(["data-core.min.js", "data-github.min.js", "data-agentic.min.js"]);
  const sites = await loader.wait();
  assert.ok(Array.isArray(sites), "callback must fire even when everything fails");
  assert.equal(sites.length, 0);
});
