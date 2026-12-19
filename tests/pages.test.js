// Page boot smoke tests: boot the REAL index.html and search.html with the
// REAL app.js/chat.js/db.js in jsdom and assert the UI actually renders and
// reacts. This is the regression suite for the search.html boot crash (null
// sidebar refs) and the stale "Saved" pill count.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM, VirtualConsole } = require("jsdom");
const { read } = require("./helpers.js");

// ---- fixtures --------------------------------------------------------------
function fixtureSites(count = 60) {
  const cats = [
    "Cloud & Hosting",
    "Developer Tools",
    "APIs",
    "AI Tools",
    "Design",
    "Freebies",
    "Productivity",
    "GitHub Repos",
    "Agentic Skills",
  ];
  const sites = [];
  for (let i = 0; i < count; i++) {
    sites.push({
      id: `tool-${i}`,
      title: `Tool ${i}`,
      url: `https://tool${i}.example.org/`,
      category: cats[i % cats.length],
      description: `Description for tool ${i} — free tier details.`,
      tags: ["test", "smoke"],
      price: i % 3 === 0 ? "Free" : i % 3 === 1 ? "Freemium" : "Paid",
    });
  }
  return sites;
}

const BOOKMARKS = [{ id: "tool-1", url: "https://tool1.example.org/", title: "Tool 1", savedAt: 1 }];

// ---- minimal browser environment ------------------------------------------
function makeIdbStub(bookmarks) {
  return {
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          createObjectStore() {},
          transaction() {
            const tx = {
              oncomplete: null,
              onerror: null,
              objectStore() {
                return {
                  getAll: () => ({ result: bookmarks.slice() }),
                  put: () => ({}),
                  delete: () => ({}),
                  get: () => ({ result: undefined }),
                };
              },
            };
            queueMicrotask(() => tx.oncomplete && tx.oncomplete());
            return tx;
          },
        };
        if (req.onsuccess) req.onsuccess();
      });
      return req;
    },
  };
}

async function bootPage(htmlFile, { url = "https://freelyungated.vercel.app/", bookmarks = BOOKMARKS, sites = fixtureSites() } = {}) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(String(e && e.message ? e.message : e)));
  vc.on("error", (...args) => errors.push(args.map(String).join(" ")));

  const dom = new JSDOM(read(htmlFile), {
    url,
    runScripts: "outside-only",
    virtualConsole: vc,
  });
  const { window } = dom;
  window.addEventListener("error", (e) => errors.push(String(e.message)));

  // Stubs for APIs jsdom doesn't implement
  if (!window.matchMedia) {
    window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
  }
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.scrollTo = () => {};
  window.fetch = () => Promise.reject(new Error("offline in tests"));
  window.indexedDB = makeIdbStub(bookmarks);

  // Real scripts, in page order (load-data.js is replaced by the direct SITES
  // assignment below — its own merge logic has a dedicated test)
  window.eval(read("fnav.js"));
  window.eval(read("db.js"));
  window.eval(read("app.js"));
  window.eval(read("chat.js"));

  // Deliver the catalog the way load-data.js would. The registered callbacks
  // return promises (whenSitesReady), so await their full boot.
  window.SITES = sites;
  const waiting = window.onSitesLoaded || [];
  window.onSitesLoaded = [];
  await Promise.allSettled(waiting.map((cb) => cb(window.SITES)));

  // Boot is async (awaits IndexedDB) — wait for the first real render
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    if (window.document.querySelectorAll(".app-row").length > 0) break;
    await new Promise((r) => setTimeout(r, 20));
  }
  return { dom, window, errors };
}

const rowCount = (window) => window.document.querySelectorAll(".app-row").length;

// ---- tests -----------------------------------------------------------------

test("index.html boots: renders rows, pills, and a correct Saved count on first paint", async () => {
  const { window, errors } = await bootPage("index.html");
  const doc = window.document;

  assert.ok(rowCount(window) > 0, "grid rendered no rows");

  // Category pills: All + Saved + 9 categories
  const pills = doc.querySelectorAll("#pills .pill");
  assert.equal(pills.length, 11, `expected 11 category pills, got ${pills.length}`);

  // Price pills: All prices + Free + Freemium + Paid
  assert.equal(doc.querySelectorAll("#price-pills .pill-price").length, 4);

  // THE stale-count regression: bookmark exists before boot → Saved pill and
  // header badge must show 1 immediately, without any toggle first.
  const savedPill = doc.querySelector('#pills [data-cat="Saved"] .pill-count');
  assert.equal(savedPill.textContent, "1", "Saved pill count wrong on first paint");
  assert.equal(doc.querySelector("#saved-count").textContent, "1");

  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("index.html: ?q= deep link pre-fills search and filters", async () => {
  const { window, errors } = await bootPage("index.html", { url: "https://freelyungated.vercel.app/?q=Tool%207" });
  const doc = window.document;
  assert.equal(doc.querySelector("#search").value, "Tool 7");
  assert.ok(rowCount(window) > 0, "filtered grid rendered nothing");
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("index.html: header search icon opens the search window and filters live", async () => {
  const { window, errors } = await bootPage("index.html");
  const doc = window.document;

  const win = doc.querySelector("#searchwin");
  assert.ok(win, "search window missing");
  assert.equal(win.hidden, true, "search window starts closed");

  doc.querySelector("#nav-search-btn").click();
  assert.equal(win.hidden, false, "search icon should open the window");

  // Hero CTA also opens it (via the header trigger)
  doc.querySelector("#searchwin-close").click();
  assert.equal(win.hidden, true, "close button should close the window");
  doc.querySelector("#hero-search-btn").click();
  assert.equal(win.hidden, false, "hero CTA should open the search window");

  const input = doc.querySelector("#search");
  input.value = "Tool 3";
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(rowCount(window) > 0, "typing in the search window must filter the grid");

  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(win.hidden, true, "Escape should close the search window");

  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("index.html: ?cat=Saved deep link opens the saved filter", async () => {
  const { window } = await bootPage("index.html", { url: "https://freelyungated.vercel.app/?cat=Saved" });
  const doc = window.document;
  assert.equal(rowCount(window), 1, "only the bookmarked tool should show under Saved");
  assert.ok(doc.querySelector('#pills [data-cat="Saved"]').classList.contains("active"), "Saved pill active");
});

test("index.html: ?cat= deep link pre-filters to a footer category", async () => {
  const { window, errors } = await bootPage("index.html", { url: "https://freelyungated.vercel.app/?cat=Design" });
  const doc = window.document;
  const pill = doc.querySelector('#pills .pill[data-cat="Design"]');
  assert.ok(pill, "Design pill missing");
  assert.ok(pill.classList.contains("active"), "?cat=Design must activate the Design pill");
  assert.ok(rowCount(window) > 0, "category filter rendered nothing");
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("index.html: saved toggle filters to bookmarks and back", async () => {
  const { window, errors } = await bootPage("index.html");
  const doc = window.document;
  const before = rowCount(window);

  doc.querySelector("#saved-toggle").click();
  assert.equal(doc.querySelector("#saved-toggle").getAttribute("aria-pressed"), "true");
  assert.equal(rowCount(window), 1, "Saved filter should show exactly the 1 bookmark");

  doc.querySelector("#saved-toggle").click();
  assert.equal(rowCount(window), before, "toggling back should restore all rows");
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("index.html: detail modal, See All, submit link, and command menu all work", async () => {
  const { window, errors } = await bootPage("index.html");
  const doc = window.document;

  // Detail modal via exposed hook (same path chat.js uses)
  window.openSiteDetail("tool-3");
  assert.equal(doc.querySelector("#detail-modal").hidden, false);
  assert.equal(doc.querySelector("#detail-title").textContent, "Tool 3");
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.equal(doc.querySelector("#detail-modal").hidden, true);

  // See All drills into one category
  doc.querySelector(".see-all").click();
  assert.equal(doc.querySelectorAll(".store-section").length, 1, "See All should leave a single section");
  doc.querySelector('#pills [data-cat="All"]').click();
  assert.ok(doc.querySelectorAll(".store-section").length > 1, "All pill should restore grouped sections");

  // Submit is a direct link to GitHub issues (no modal anymore)
  const submit = doc.querySelector("#submit-btn");
  assert.equal(submit.tagName, "A", "submit must be an anchor");
  assert.ok(submit.getAttribute("href").includes("github.com/zelvior/ungated/issues/new"), "submit must link to GitHub issues");
  assert.ok(submit.closest("#fnav"), "submit must live in the bottom nav");
  assert.equal(doc.querySelector(".nav-actions #submit-btn"), null, "submit must be out of the header");
  assert.equal(doc.querySelector("#modal"), null, "the old submit modal should be gone");

  // Bottom-nav Saved drives the catalog filter through the shared fnav.js
  doc.querySelector('#fnav [data-fnav="saved"]').click();
  assert.ok(doc.querySelector('#pills [data-cat="Saved"]').classList.contains("active"),
    "fnav Saved must activate the saved filter");
  doc.querySelector('#fnav [data-fnav="saved"]').click();
  assert.ok(doc.querySelector('#pills [data-cat="All"]').classList.contains("active"),
    "fnav Saved must toggle back to All");

  // Cmd+K opens, searches the WHOLE catalog, and runs the top hit
  doc.dispatchEvent(new window.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  assert.equal(doc.querySelector("#cmdk").hidden, false);
  const input = doc.querySelector("#cmdk-input");
  input.value = "Tool 5";
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  const first = doc.querySelector("#cmdk-results .cmdk-item");
  assert.ok(first, "cmdk returned no results for a real tool");
  first.click();
  assert.equal(doc.querySelector("#cmdk").hidden, true);
  assert.equal(doc.querySelector("#detail-modal").hidden, false);
  assert.ok(doc.querySelector("#detail-title").textContent.startsWith("Tool 5"));

  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("index.html: load-more button shows when more rows exist and loads them", async () => {
  const { window, errors } = await bootPage("index.html", { sites: fixtureSites(150) });
  const doc = window.document;
  const btn = doc.querySelector("#load-more");
  assert.ok(btn, "load-more button missing");
  assert.equal(btn.hidden, false, "150 sites at depth-2 should still offer more rows");
  const before = rowCount(window);
  btn.click();
  assert.ok(rowCount(window) > before, "clicking Load more should add rows");
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("search.html boots without a sidebar (the old null-ref crash) and renders", async () => {
  const { window, errors } = await bootPage("search.html");
  const doc = window.document;

  assert.ok(rowCount(window) > 0, "search grid rendered nothing — boot crashed?");
  assert.equal(doc.querySelector("#pills"), null, "search page shouldn't have a sidebar");
  assert.equal(doc.querySelector("#empty").hidden, true);

  // Typing filters without crashing (debounced render)
  const input = doc.querySelector("#search");
  input.value = "Tool 1";
  input.dispatchEvent(new window.Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(rowCount(window) > 0, "search results missing after typing");

  // Saved + Submit buttons now exist on the search page and work
  doc.querySelector("#saved-toggle").click();
  assert.equal(rowCount(window), 1, "Saved filter on search page should show the bookmark");
  const submit = doc.querySelector("#submit-btn");
  assert.equal(submit.tagName, "A", "search page submit must be an anchor");
  assert.ok(submit.getAttribute("href").includes("github.com/zelvior/ungated/issues/new"));
  assert.ok(submit.closest("#fnav"), "search page submit must live in the bottom nav");
  assert.equal(doc.querySelector(".nav-actions #submit-btn"), null, "search header must not carry submit");
  assert.ok(doc.querySelector("#load-more"), "search page needs a load-more button");

  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("chat assistant opens, answers, links back to the detail modal, and wires the UI", async () => {
  const { window, errors } = await bootPage("index.html");
  const doc = window.document;

  window.toggleUngatedChat();
  const panel = doc.querySelector("#chat-panel");
  assert.ok(panel.classList.contains("open"), "chat panel did not open");
  assert.ok(doc.querySelector("#chat-log").textContent.includes("Hi!"), "chat seed message missing");
  assert.ok(doc.querySelector("#chat-log .chat-chip"), "seed chips missing");

  doc.querySelector("#chat-input").value = "hosting";
  doc.querySelector("#chat-send").click();

  // ask() has deliberate delays (working steps + streamed words) before the answer lands
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && !doc.querySelector(".chat-site")) {
    await new Promise((r) => setTimeout(r, 30));
  }
  assert.ok(doc.querySelector(".chat-site"), "chat produced no site cards for 'hosting'");
  assert.ok(doc.querySelector(".chat-research"), "chat should offer research for 3+ results");
  assert.ok(doc.querySelector(".chat-rank"), "rank badge missing");
  assert.ok(doc.querySelector(".chat-meta"), "meta line missing");

  // cards render live bookmark state; first hosting pick is tool-0 (unbookmarked)
  const cards = [...doc.querySelectorAll(".chat-site")];
  const saveBtn = cards[0].querySelector(".chat-card-save");
  assert.ok(saveBtn, "card save button missing");
  assert.equal(saveBtn.textContent, "Save");
  saveBtn.click();
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(saveBtn.textContent, "Saved", "card save button did not flip");
  assert.equal(doc.querySelector("#saved-count").textContent, "2");
  assert.equal(doc.querySelector("#detail-modal").hidden, true, "saving must not open the modal");

  // Details → button routes into the shared detail modal
  cards[0].querySelector(".chat-site-link").click();
  assert.equal(doc.querySelector("#detail-modal").hidden, false);

  // research action from the answer: walks every card's live row, then completes
  const research = doc.querySelector(".chat-research");
  const cardIds = cards.map((c) => c.querySelector(".chat-site-link").dataset.detail).join(",");
  assert.equal(research.dataset.research, cardIds, "research should carry every card id");
  research.click();
  const researchDeadline = Date.now() + 3000;
  while (Date.now() < researchDeadline && !research.textContent.includes("Researched")) {
    await new Promise((r) => setTimeout(r, 30));
  }
  assert.ok(research.textContent.includes("Researched"), "research did not run to completion");
  const liveRow = doc.querySelector(".chat-site-live");
  assert.ok(liveRow, "live detail row missing");
  assert.ok(liveRow.textContent.length > 0, "live row should report an outcome");

  // suggestion chips: click the LAST chips block (the answer's, not the seed's),
  // after waiting out the 1.2s rate limit, and verify a follow-up round-trip.
  await new Promise((r) => setTimeout(r, 1300));
  const chipBlocks = doc.querySelectorAll(".chat-chips");
  const answerChips = chipBlocks[chipBlocks.length - 1];
  assert.ok(answerChips && answerChips.querySelector(".chat-chip"), "answer chips missing");
  const usersBefore = doc.querySelectorAll(".chat-user").length;
  const sitesBefore = doc.querySelectorAll(".chat-site").length;
  answerChips.querySelector(".chat-chip").click(); // "more" → second page of hosting
  const followDeadline = Date.now() + 3000;
  while (Date.now() < followDeadline && doc.querySelectorAll(".chat-user").length <= usersBefore) {
    await new Promise((r) => setTimeout(r, 30));
  }
  assert.ok(doc.querySelectorAll(".chat-user").length > usersBefore, "chip click produced no follow-up");
  await new Promise((r) => setTimeout(r, 3000));
  assert.ok(doc.querySelectorAll(".chat-site").length > sitesBefore, "chip follow-up rendered no new cards");

  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

// ---------------------------------------------------------------------------
// v4 features: deep links, random, copy-link, chat grid filter, SEO injection,
// and the standalone compare page
// ---------------------------------------------------------------------------

test("deep link #tool-… opens that entry on boot and Copy link shares it", async () => {
  const { window, errors } = await bootPage("index.html", { url: "https://freelyungated.vercel.app/#tool-tool-0" });
  const doc = window.document;
  await new Promise((r) => setTimeout(r, 80)); // deep link opens on setTimeout(0)
  assert.equal(doc.querySelector("#detail-modal").hidden, false, "deep link did not open the modal");
  assert.equal(doc.querySelector("#detail-title").textContent, "Tool 0");
  assert.equal(window.location.hash, "#tool-tool-0", "hash should mirror the open entry");

  doc.querySelector("#detail-copy").click();
  await new Promise((r) => setTimeout(r, 60));
  const toast = doc.querySelector("#toasts").textContent;
  assert.ok(/Link copied|Copy failed/.test(toast), `copy-link toast missing: ${toast}`);
  assert.ok(toast.includes("#tool-tool-0"), `toast should carry the shareable hash: ${toast}`);

  doc.querySelector("#detail-close").click();
  assert.equal(doc.querySelector("#detail-modal").hidden, true);
  assert.ok(!window.location.hash.startsWith("#tool-"), "closing should clear the deep-link hash");
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("random button opens a random catalog entry", async () => {
  const { window, errors } = await bootPage("index.html");
  const doc = window.document;
  const btn = doc.querySelector("#random-btn");
  assert.ok(btn, "random button missing");
  btn.click();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(doc.querySelector("#detail-modal").hidden, false, "random did not open a detail");
  assert.match(doc.querySelector("#detail-title").textContent, /^Tool \d+$/);
  assert.ok(window.location.hash.startsWith("#tool-"), "random entry should get a shareable hash");
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("chat 'filter grid to …' actually filters the catalog grid", async () => {
  const { window, errors } = await bootPage("index.html");
  const doc = window.document;
  window.toggleUngatedChat();
  doc.querySelector("#chat-input").value = "filter grid to Design";
  doc.querySelector("#chat-send").click();

  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 40));
    const active = doc.querySelector("#pills .pill.active");
    if (active && active.dataset.cat === "Design") break;
  }
  const active = doc.querySelector("#pills .pill.active");
  assert.equal(active && active.dataset.cat, "Design", "grid filter never switched to Design");
  const rows = [...doc.querySelectorAll(".app-row")];
  assert.ok(rows.length > 0, "filtered grid should still render rows");
  assert.ok(doc.querySelector("#toasts").textContent.includes("Filtered the catalog to Design"));
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("app injects ItemList JSON-LD of top-starred entries", async () => {
  const { window, errors } = await bootPage("index.html");
  const deadline = Date.now() + 3000;
  let ld = null;
  while (Date.now() < deadline) {
    ld = window.document.querySelector('script[data-seo="itemlist"]');
    if (ld) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.ok(ld, "ItemList JSON-LD was not injected");
  const data = JSON.parse(ld.textContent);
  assert.equal(data["@type"], "ItemList");
  assert.equal(data.itemListElement.length, 30);
  assert.ok(data.itemListElement[0].url.startsWith("http"));
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});

test("compare.html renders a matchup and keeps the URL shareable", async () => {
  const { JSDOM, VirtualConsole } = require("jsdom");
  const { read } = require("./helpers.js");
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(String(e && e.message ? e : e)));
  vc.on("error", (...a) => errors.push(a.map(String).join(" ")));
  const dom = new JSDOM(read("compare.html"), {
    url: "https://freelyungated.vercel.app/compare?a=tool-0&b=tool-1",
    runScripts: "outside-only",
    virtualConsole: vc,
  });
  const { window } = dom;
  window.fetch = () => Promise.reject(new Error("offline in tests"));
  window.SITES = fixtureSites(); // load-data would do this in the browser
  window.eval(read("compare.js"));
  await new Promise((r) => setTimeout(r, 60));

  const doc = window.document;
  assert.equal(doc.querySelector("#cmp-a .detail-title").textContent, "Tool 0");
  assert.equal(doc.querySelector("#cmp-b .detail-title").textContent, "Tool 1");
  assert.ok(doc.querySelectorAll("#cmp-table tbody tr").length >= 6, "diff table should compare ≥6 attributes");
  assert.equal(doc.querySelectorAll("#cmp-pick-a option").length, 60, "picker should list the whole catalog");

  // swap flips both sides and the URL
  doc.querySelector("#cmp-swap").click();
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(doc.querySelector("#cmp-a .detail-title").textContent, "Tool 1");
  assert.equal(doc.querySelector("#cmp-b .detail-title").textContent, "Tool 0");
  assert.ok(window.location.search.includes("a=tool-1"), `URL should track the swap: ${window.location.search}`);

  // picking from the select rewrites the param
  const sel = doc.querySelector("#cmp-pick-a");
  sel.value = "tool-5";
  sel.dispatchEvent(new window.Event("change"));
  await new Promise((r) => setTimeout(r, 40));
  assert.ok(window.location.search.includes("a=tool-5"), `URL should track the picker: ${window.location.search}`);
  assert.equal(doc.querySelector("#cmp-a .detail-title").textContent, "Tool 5");
  assert.deepEqual(errors, [], `page errors: ${errors.join(" | ")}`);
});
