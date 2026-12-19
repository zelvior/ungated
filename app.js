/*
 * UNGATED — main UI logic
 * Renders cards from data.js in bounded chunks (48 at a time) so the grid
 * stays smooth with thousands of sites. Search + category pills filter a
 * pre-computed index; bookmark state syncs with IndexedDB (db.js). No backend.
 */

// ---------- state ----------
const state = {
  query: "",
  category: "All", // "All" | "Saved" | a category name
  price: "All", // "All" | "Free" | "Freemium" | "Paid"
  saved: new Set(), // ids of bookmarked sites (mirrors IndexedDB)
};

const $ = (sel) => document.querySelector(sel);

// load-data.js loads SITES asynchronously from multiple source files.
// Uses window.onSitesLoaded so multiple consumers can register callbacks.
// Returns a promise in both paths — the boot code ends in `.catch(...)`, and
// a bare `undefined` return made THAT line throw whenever SITES was already
// defined (and swallowed async boot errors otherwise).
function whenSitesReady(cb) {
  if (typeof SITES !== "undefined" && Array.isArray(SITES)) return Promise.resolve(cb(SITES));
  return new Promise((resolve, reject) => {
    (window.onSitesLoaded = window.onSitesLoaded || []).push((sites) =>
      Promise.resolve()
        .then(() => cb(sites))
        .then(resolve, reject)
    );
  });
}

// Pre-compute: O(1) site lookup + lowercase search haystack (built once, not per keystroke)
function buildIndex() {
  window.byId = new Map(SITES.map((s) => [s.id, s]));
  SITES.forEach((s) => {
    s._hay = `${s.title} ${s.category} ${s.description} ${s.tags.join(" ")}`.toLowerCase();
  });
}

// DOM refs (populated in init, after DOM is ready). Pills/price-pills only
// exist on index.html (search.html reuses this file without the sidebar) —
// every handler below guards for their absence.
let grid, pillsEl, loadMoreBtn;

// ---------- favicon helper ----------
// Google's favicon service: fetches the live icon for any domain at request time.
// shortcut: no onerror fallback, acceptable for a static showcase directory.
function faviconFor(url) {
  try {
    return `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`;
  } catch {
    return "";
  }
}

// Escape HTML for safe interpolation into innerHTML (titles/descriptions come from data files)
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// ---------- icons ----------
// Lucide icon paths inlined (MIT) — no icon library, just SVG markup.
const LUCIDE = {
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  "chevron-left": '<path d="m15 18-6-6 6-6"/>',
  "chevron-right": '<path d="m9 18 6-6-6-6"/>',
  dices: '<rect width="18" height="18" x="3" y="3" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor" stroke="none"/><circle cx="16" cy="8" r="1.3" fill="currentColor" stroke="none"/><circle cx="8" cy="16" r="1.3" fill="currentColor" stroke="none"/><circle cx="16" cy="16" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
  star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
  "arrow-up": '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  "arrow-left-right": '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
};
const icon = (name, { size = 16, fill = "none" } = {}) =>
  `<svg class="lucide${fill === "currentColor" ? " lucide-filled" : ""}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LUCIDE[name]}</svg>`;

// ---------- skeleton + view-transition + toast helpers ----------
// boot placeholder: shimmering app-row stacks matching the real layout
const skelRow = () => {
  const stack = [0, 1, 2].map(() => `<div class="app-row" style="width:300px"><div class="skel skel-img"></div><div class="skel-lines"><div class="skel skel-line title"></div><div class="skel skel-line"></div><div class="skel skel-line short"></div></div><div class="skel skel-pill"></div></div>`).join("");
  return `<div class="store-row">${`<div class="app-stack" aria-hidden="true" style="width:300px">${stack}</div>`.repeat(3)}</div>`;
};

const prefersReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Wrap a DOM-mutating callback in a View Transition when supported, so filters/modal
// crossfade instead of snapping. Falls back to running it directly.
function withVT(fn) {
  if (document.startViewTransition && !prefersReduced()) document.startViewTransition(fn);
  else fn();
}

let toastsEl;
function toast(msg, undoFn) {
  if (!toastsEl) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span class="toast-msg">${esc(msg)}</span>`;
  if (undoFn) {
    const btn = document.createElement("button");
    btn.className = "toast-undo";
    btn.textContent = "Undo";
    el.appendChild(btn);
  }
  toastsEl.appendChild(el);
  const dismiss = () => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 200);
  };
  const timer = setTimeout(dismiss, 4000);
  if (undoFn) el.querySelector(".toast-undo").addEventListener("click", () => { clearTimeout(timer); undoFn(); dismiss(); });
}

// ---------- App Store row rendering (maps title/description/url/category/price straight from data) ----------
function rowTemplate(site) {
  const price = site.price || "Freemium";
  return `
    <div class="app-row" data-id="${site.id}" tabindex="0" role="button" aria-label="${esc(site.title)} — ${esc(site.category)}">
      <span class="app-icon-wrap"><span class="app-icon-fallback" aria-hidden="true">${esc((site.title || "?").trim().charAt(0).toUpperCase())}</span><img class="app-icon" src="${faviconFor(site.url)}" alt="" loading="lazy" decoding="async" onerror="this.remove()" /></span>
      <div class="app-info">
        <div class="app-title">${esc(site.title)}</div>
        <div class="app-sub">${esc(site.description)}</div>
        <div class="app-meta"><span class="app-cat">${esc(site.category)}</span><span class="card-price price-${price.toLowerCase()}">${esc(price)}</span></div>
      </div>
      <button class="app-open" type="button">Open</button>
    </div>`;
}

// ---------- App Store-style sections: swipable carousels of stacked app rows ----------
const STACK = 3; // rows per column (classic "Top Charts" stack)
const ROWS_PER_SECTION = 6; // per load-more depth
let rowDepth = 2;

// Section plan: [title, sites, showSeeAll] — grouped when "All", single section otherwise
function storeSections(sites) {
  if (state.category === "All") {
    const groups = new Map();
    for (const s of sites) {
      if (!groups.has(s.category)) groups.set(s.category, []);
      groups.get(s.category).push(s);
    }
    return [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([t, l]) => [t, l, true]);
  }
  if (state.category === "Saved") return [["Saved", sites, false]];
  const q = state.query.trim();
  return [[q ? `Results for “${q}”` : state.category, sites, false]];
}

// HTML for the stacked columns covering rows [from, to) of a list
function stacksHTML(list, from, to) {
  const out = [];
  for (let i = from; i < to; i += STACK) {
    out.push(`<div class="app-stack" style="width:300px">${list.slice(i, i + STACK).map(rowTemplate).join("")}</div>`);
  }
  return out.join("");
}

function storeMarkup(sites, depth) {
  const per = depth * ROWS_PER_SECTION;
  let shownTotal = 0;
  const html = storeSections(sites)
    .map(([title, list, seeAll]) => {
      const to = Math.min(per, list.length);
      shownTotal += to;
      return `
      <section class="store-section">
        <header class="store-head"><h2>${esc(title)}</h2>${seeAll ? `<button class="see-all" data-cat="${esc(title)}" type="button">See All ${icon("chevron-right", { size: 13 })}</button>` : ""}</header>
        <div class="store-wrap">
          <button class="row-arrow row-arrow-prev" type="button" aria-label="Previous">${icon("chevron-left", { size: 18 })}</button>
          <div class="store-row">${stacksHTML(list, 0, to)}</div>
          <button class="row-arrow row-arrow-next" type="button" aria-label="Next">${icon("chevron-right", { size: 18 })}</button>
        </div>
      </section>`;
    })
    .join("");
  return { html, shownTotal };
}

// ---------- filtering + chunked rendering ----------
let visible = [];
let firstRender = true;

function computeVisible() {
  const q = state.query.trim().toLowerCase();
  const words = q ? q.split(/\s+/) : null;
  return SITES.filter((site) => {
    if (state.category === "Saved" && !state.saved.has(site.id)) return false;
    if (state.category !== "All" && state.category !== "Saved" && site.category !== state.category) return false;
    if (state.price !== "All" && (site.price || "Freemium") !== state.price) return false;
    return words ? words.every((w) => site._hay.includes(w)) : true;
  });
}

// Arrows + edge shadows + horizontal lazy-load.
// Every .store-row fires this on scroll; we keep a tiny per-row state so we
// only append once per section when the user scrolls near the right edge.
function markScrollable() {
  grid.querySelectorAll(".store-wrap").forEach((wrap) => {
    const row = wrap.querySelector(".store-row");
    if (!row) return;
    const overflow = row.scrollWidth > row.clientWidth + 4;
    wrap.classList.toggle("scrollable", overflow);
    if (!overflow) return;
    const atStart = row.scrollLeft <= 4;
    const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
    wrap.classList.toggle("at-start", atStart);
    wrap.classList.toggle("at-end", atEnd);
  });
}

// Render: full rebuild (first paint, category/price/search change).
// We start each section at depth=2 (12 rows preloaded) and lazy-load more as the user scrolls.
function render() {
  visible = computeVisible();
  rowDepth = 2;
  const doRender = () => {
    const { html, shownTotal } = storeMarkup(visible, rowDepth);
    grid.innerHTML = html;
    const empty = $("#empty");
    if (empty) empty.hidden = visible.length > 0;
    // Show "Load more…" whenever sections still have rows beyond the current depth
    if (loadMoreBtn) loadMoreBtn.hidden = shownTotal >= visible.length;
    markScrollable();
    if (typeof wireDrag === "function") wireDrag();
    // Horizontal lazy-load: each row appends its own next batch when scrolled near the end.
    grid.querySelectorAll(".store-row").forEach((row, i) => {
      const section = storeSections(visible)[i];
      if (!section) return;
      const [, list] = section;
      let appended = rowDepth * ROWS_PER_SECTION;
      row.addEventListener("scroll", () => {
        // Lazy-load next stacks for this section when within ~300px of the end
        if (row.scrollLeft + row.clientWidth >= row.scrollWidth - 300) {
          if (appended >= list.length) return;
          const next = Math.min(appended + ROWS_PER_SECTION, list.length);
          row.insertAdjacentHTML("beforeend", stacksHTML(list, appended, next));
          appended = next;
          markScrollable(); // re-evaluate edge state on new width
        }
        // Update at-start/at-end for edge shadows on every scroll
        const wrap = row.closest(".store-wrap");
        if (!wrap) return;
        const atStart = row.scrollLeft <= 4;
        const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
        wrap.classList.toggle("at-start", atStart);
        wrap.classList.toggle("at-end", atEnd);
      }, { passive: true });
    });
  };
  if (firstRender) doRender(); else withVT(doRender);
  firstRender = false;
}

function loadMore() {
  rowDepth++;
  const { html, shownTotal } = storeMarkup(visible, rowDepth);
  grid.innerHTML = html;
  if (loadMoreBtn) loadMoreBtn.hidden = shownTotal >= visible.length;
  markScrollable();
  if (typeof wireDrag === "function") wireDrag();
  // Re-bind horizontal lazy-load listeners for the new depth
  grid.querySelectorAll(".store-row").forEach((row, i) => {
    const section = storeSections(visible)[i];
    if (!section) return;
    const [, list] = section;
    let appended = rowDepth * ROWS_PER_SECTION;
    row.addEventListener("scroll", () => {
      if (row.scrollLeft + row.clientWidth >= row.scrollWidth - 300) {
        if (appended >= list.length) return;
        const next = Math.min(appended + ROWS_PER_SECTION, list.length);
        row.insertAdjacentHTML("beforeend", stacksHTML(list, appended, next));
        appended = next;
        markScrollable();
      }
      const wrap = row.closest(".store-wrap");
      if (!wrap) return;
      const atStart = row.scrollLeft <= 4;
      const atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
      wrap.classList.toggle("at-start", atStart);
      wrap.classList.toggle("at-end", atEnd);
    }, { passive: true });
  });
  if (loadMoreBtn) loadMoreBtn.hidden = shownTotal >= visible.length;
}

// ---------- category pills (computed after SITES loads) ----------
let categoryCounts;
let priceCounts;
let allCategories;
let pricePillsEl;

function computeCounts() {
  categoryCounts = new Map();
  priceCounts = new Map();
  for (const s of SITES) {
    categoryCounts.set(s.category, (categoryCounts.get(s.category) || 0) + 1);
    const p = s.price || "Freemium";
    priceCounts.set(p, (priceCounts.get(p) || 0) + 1);
  }
  allCategories = ["All", "Saved ❤️", ...Array.from(categoryCounts.keys()).sort()];
}

function buildPills() {
  pillsEl.innerHTML = allCategories
    .map((label) => {
      const cat = label === "Saved ❤️" ? "Saved" : label;
      const count = cat === "All" ? SITES.length : (cat === "Saved" ? state.saved.size : categoryCounts.get(cat) || 0);
      const text = cat === "Saved" ? "Saved" : label;
      const svg = cat === "Saved" ? icon("bookmark", { size: 14 }) : "";
      return `<button class="pill${cat === state.category ? " active" : ""}" data-cat="${esc(cat)}">${svg}<span>${esc(text)}</span><span class="pill-count">${count}</span></button>`;
    })
    .join("");
}

function buildPricePills() {
  const PRICE_OPTIONS = ["All", "Free", "Freemium", "Paid"];
  pricePillsEl.innerHTML = PRICE_OPTIONS
    .map((p) => {
      const count = p === "All" ? SITES.length : priceCounts.get(p) || 0;
      const label = p === "All" ? "All prices" : p;
      return `<button class="pill pill-price${p === "All" ? " active" : ""}" data-price="${p}"><span>${esc(label)}</span><span class="pill-count">${count}</span></button>`;
    })
    .join("");
}

// Sync both pills and sidebar to current category.
// Guarded: search.html has no sidebar/toggle — only index.html does.
function syncCategoryUI() {
  const on = state.category === "Saved";
  const toggle = $("#saved-toggle");
  if (toggle) toggle.setAttribute("aria-pressed", on);
  if (!pillsEl) return;
  pillsEl.querySelectorAll(".pill").forEach((p) => p.classList.toggle("active", p.dataset.cat === state.category));
  // Refresh "Saved" pill count
  const savedPill = pillsEl.querySelector('[data-cat="Saved"] .pill-count');
  if (savedPill) savedPill.textContent = state.saved.size;
}

// ---------- boot ----------
whenSitesReady(async () => {
  console.log("[Ungated] boot: SITES=", typeof SITES, SITES?.length);
  grid = $("#grid");
  if (!grid) return;
  loadMoreBtn = $("#load-more");
  pillsEl = $("#pills"); // index.html only
  pricePillsEl = $("#price-pills"); // index.html only
  toastsEl = $("#toasts");

  // Catalog failed to load entirely (all data files 404/offline): show a real
  // error instead of an eternal skeleton.
  if (!Array.isArray(SITES) || SITES.length === 0) {
    grid.innerHTML = "";
    const empty = $("#empty");
    if (empty) {
      empty.textContent = "Couldn't load the catalog — check your connection and reload the page.";
      empty.hidden = false;
    }
    return;
  }

  // Pre-render shimmer placeholders so the grid isn't blank while IndexedDB resolves
  grid.innerHTML = skelRow().repeat(3);

  // SEO: honor ?q= / ?cat= so deep links and footer category links open pre-filtered
  const params = new URLSearchParams(location.search);
  const q = params.get("q");
  if (q) {
    state.query = q;
    const searchInput = $("#search");
    if (searchInput) searchInput.value = q;
  }
  computeCounts();
  const cat = params.get("cat");
  if (cat && categoryCounts && categoryCounts.has(cat)) state.category = cat;
  buildIndex();

  // Load bookmarks BEFORE building pills so the "Saved" count is correct on first paint
  const bookmarks = await BookmarkDB.getAll();
  console.log("[Ungated] bookmarks loaded:", bookmarks.length);
  state.saved = new Set(bookmarks.map((b) => b.id));
  window.SavedSet = state.saved; // exposed for chat.js result cards
  setSavedCount();
  if (pillsEl) { buildPills(); if (cat) syncCategoryUI(); }
  if (pricePillsEl) buildPricePills();

  // ---------- search window (header search icon) ----------
  const searchwin = $("#searchwin");
  const searchInputEl = $("#search");
  function syncSearchClear() {
    const clear = $("#searchwin-clear");
    if (clear && searchInputEl) clear.hidden = !searchInputEl.value;
  }
  function openSearch() {
    if (!searchwin) return;
    searchwin.hidden = false;
    document.body.classList.add("search-open");
    syncSearchClear();
    if (searchInputEl) {
      searchInputEl.focus();
      searchInputEl.select();
    }
  }
  function closeSearch() {
    if (!searchwin || searchwin.hidden) return;
    searchwin.hidden = true;
    document.body.classList.remove("search-open");
  }
  $("#nav-search-btn")?.addEventListener("click", () => (searchwin && searchwin.hidden ? openSearch() : closeSearch()));
  $("#searchwin-close")?.addEventListener("click", closeSearch);
  $("#searchwin-clear")?.addEventListener("click", () => {
    if (!searchInputEl) return;
    searchInputEl.value = "";
    state.query = "";
    syncSearchClear();
    render();
    searchInputEl.focus();
  });
  document.addEventListener("click", (e) => {
    if (!searchwin || searchwin.hidden) return;
    const inWin = searchwin.contains(e.target);
    const onTrigger = e.target.closest && e.target.closest("#nav-search-btn, #hero-search-btn");
    if (!inWin && !onTrigger) closeSearch();
  });
  $("#hero-search-btn")?.addEventListener("click", openSearch);
  $("#hero-random-btn")?.addEventListener("click", () => $("#random-btn")?.click());
  render();

  // Sidebar toggle (mobile/desktop collapse) — index.html only
  const sidebarToggle = $("#sidebar-toggle");
  const sidebarBody = $("#sidebar-body");
  if (sidebarToggle && sidebarBody) {
    // Mobile starts collapsed: sync the toggle's aria state to the hidden body
    if (matchMedia("(max-width: 1023px)").matches) sidebarToggle.setAttribute("aria-expanded", "false");
    sidebarToggle.addEventListener("click", () => {
      const open = sidebarToggle.getAttribute("aria-expanded") === "false";
      sidebarToggle.setAttribute("aria-expanded", open);
      sidebarBody.setAttribute("aria-hidden", !open);
      sidebarBody.classList.toggle("collapsed", !open);
    });
  }

  // Pills are now in sidebar — single click handler for both desktop and mobile
  if (pillsEl) {
    pillsEl.addEventListener("click", (e) => {
      const pill = e.target.closest(".pill");
      if (!pill) return;
      state.category = pill.dataset.cat;
      pillsEl.querySelectorAll(".pill").forEach((p) => p.classList.toggle("active", p === pill));
      syncCategoryUI();
      render();
      // Mobile: collapse the filter sidebar so the results are visible
      if (sidebarToggle && sidebarBody && matchMedia("(max-width: 1023px)").matches) {
        sidebarToggle.setAttribute("aria-expanded", "false");
        sidebarBody.setAttribute("aria-hidden", "true");
        sidebarBody.classList.add("collapsed");
      }
    });
  }

  if (pricePillsEl) {
    pricePillsEl.addEventListener("click", (e) => {
      const pill = e.target.closest(".pill-price");
      if (!pill) return;
      state.price = pill.dataset.price;
      pricePillsEl.querySelectorAll(".pill-price").forEach((p) => p.classList.toggle("active", p === pill));
      render();
    });
  }

  // Header "Saved" badge (index.html only — search.html has no header badge)
  function setSavedCount() {
    const el = $("#saved-count");
    if (el) el.textContent = state.saved.size;
  }

  // Central bookmark toggle — OPTIMISTIC: update UI + in-memory set first, persist to
  // IndexedDB in the background; roll back + toast on failure. Unsave shows an Undo toast.
  async function toggleBookmark(site, cardBtn) {
    const saving = !state.saved.has(site.id);
    // 1) optimistic UI + memory (user sees the change instantly)
    if (saving) state.saved.add(site.id); else state.saved.delete(site.id);
    if (cardBtn) {
      cardBtn.classList.toggle("saved", saving);
      cardBtn.setAttribute("aria-pressed", saving);
      cardBtn.querySelector(".lucide").outerHTML = icon("bookmark", { fill: saving ? "currentColor" : "none" });
      cardBtn.querySelector(".save-label").textContent = saving ? "Saved" : "Save";
    }
    syncDetailSaveBtn(site.id);
    setSavedCount();
    syncCategoryUI();
    if (state.category === "Saved") render();

    // 2) persist; on error roll back the memory state so it can't drift from disk
    try {
      if (saving) await BookmarkDB.save({ id: site.id, url: site.url, title: site.title, savedAt: Date.now() });
      else {
        await BookmarkDB.remove(site.id);
        toast(`Removed “${site.title}”`, () => toggleBookmark(site, cardBtn));
      }
    } catch {
      // roll back
      if (saving) state.saved.delete(site.id); else state.saved.add(site.id);
      if (cardBtn) {
        cardBtn.classList.toggle("saved", !saving);
        cardBtn.setAttribute("aria-pressed", !saving);
        cardBtn.querySelector(".lucide").outerHTML = icon("bookmark", { fill: !saving ? "currentColor" : "none" });
        cardBtn.querySelector(".save-label").textContent = !saving ? "Saved" : "Save";
      }
      syncDetailSaveBtn(site.id);
      setSavedCount();
      syncCategoryUI();
      if (state.category === "Saved") render();
      toast(`Couldn't ${saving ? "save" : "remove"} “${site.title}” — change rolled back`, null);
    }
  }

  // Bridges used by chat.js ("save 2", card save buttons, "clear saved").
  // Optimistic state updates inside toggleBookmark make these safe to fire-and-forget.
  window.saveSiteFromChat = (id) => {
    const s = byId.get(id);
    return s ? toggleBookmark(s, null) : Promise.resolve(false);
  };
  window.unsaveSiteFromChat = (id) => {
    const s = byId.get(id);
    return s && state.saved.has(id) ? toggleBookmark(s, null) : Promise.resolve(false);
  };
  window.clearSavedFromChat = async () => {
    for (const id of [...state.saved]) {
      try {
        await BookmarkDB.remove(id);
      } catch {
        /* keep going — best effort */
      }
      state.saved.delete(id);
    }
    setSavedCount();
    syncCategoryUI();
    render();
  };

  // Clipboard helper shared by chat actions and the detail modal's "Copy link".
  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      /* fall through to the legacy path */
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  // Chat actions: visit (new tab), copy (clipboard), export (JSON download),
  // filter (category pill). All guarded so chat degrades gracefully without them.
  window.visitSiteFromChat = (id) => {
    const s = byId.get(id);
    if (!s) return false;
    try {
      window.open(s.url, "_blank", "noopener,noreferrer");
      toast(`Opening ${s.title} in a new tab`);
      return true;
    } catch {
      toast(`Popup blocked — visit ${s.url} manually`);
      return false;
    }
  };
  window.copySiteFromChat = (id) => {
    const s = byId.get(id);
    if (!s) return Promise.resolve(false);
    return copyText(s.url).then((ok) => {
      toast(ok ? `Copied ${s.title} — ${s.url}` : `Copy failed — ${s.url}`);
      return ok;
    });
  };
  window.exportSavedFromChat = () => {
    const items = [...state.saved]
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((s) => ({ id: s.id, title: s.title, url: s.url, category: s.category, price: s.price || "Freemium", stars: s.stars || 0 }));
    if (!items.length) {
      toast("No bookmarks to export yet");
      return false;
    }
    try {
      const payload = JSON.stringify({ site: "ungated", exportedAt: new Date().toISOString(), count: items.length, tools: items }, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "ungated-bookmarks.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(a.href); } catch { /* ignore */ } }, 1000);
      toast(`Exported ${items.length} bookmark${items.length > 1 ? "s" : ""} — ungated-bookmarks.json`);
      return true;
    } catch {
      toast("Export failed — your browser blocked the download");
      return false;
    }
  };
  window.applyCategoryFromChat = (cat) => {
    if (!pillsEl) return false;
    const pill = Array.from(pillsEl.querySelectorAll(".pill")).find((p) => p.dataset.cat === cat);
    if (!pill) return false;
    pill.click();
    try {
      if (grid && typeof grid.scrollIntoView === "function") grid.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      /* jsdom / unsupported */
    }
    toast(`Filtered the catalog to ${cat}`);
    return true;
  };

  // Tap a row → detail modal; the "Open" pill opens the detail directly (stop so the row's own click doesn't double-fire)
  grid.addEventListener("click", (e) => {
    const seeAll = e.target.closest(".see-all");
    if (seeAll) {
      state.category = seeAll.dataset.cat;
      state.price = "All";
      syncCategoryUI();
      pricePillsEl?.querySelectorAll(".pill-price").forEach((p) => p.classList.toggle("active", p.dataset.price === "All"));
      render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const row = e.target.closest(".app-row");
    if (row) {
      // a drag-to-scroll ended here: suppress the click that opens the modal
      const wrap = row.closest(".store-wrap");
      if (wrap && wrap.querySelector(".store-row")?.dataset.dragged) return;
      if (e.target.closest(".app-open")) e.stopPropagation();
      openDetail(row.dataset.id);
    }
  });

  // rows are role="button" — Enter/Space must activate them like a real button
  grid.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("app-row")) {
      e.preventDefault();
      openDetail(e.target.dataset.id);
    }
  });

  $("#saved-toggle")?.addEventListener("click", () => {
    state.category = state.category === "Saved" ? "All" : "Saved";
    syncCategoryUI();
    render();
  });

  // Debounce: 5,000+ sites × full-grid re-render per keystroke was the main source of jank
  let searchTimer;
  $("#search")?.addEventListener("input", (e) => {
    state.query = e.target.value;
    syncSearchClear();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(render, 120);
  });

  // Detail modal — card click shows site info in full
  const detailModal = $("#detail-modal");
  const detailSaveBtn = $("#detail-save");
  let detailSite = null; // site currently open in the detail modal

  function syncDetailSaveBtn(id) {
    const saving = state.saved.has(id);
    detailSaveBtn.textContent = saving ? "Saved" : "Save";
    detailSaveBtn.classList.toggle("btn-primary", saving);
    detailSaveBtn.classList.toggle("btn-ghost", !saving);
  }

  window.openSiteDetail = openDetail; // exposed for chat.js result cards

  // Deep links: index.html#tool-slug opens that entry — every tool gets a
  // shareable URL (used by "Copy link", chat, and social shares).
  function pushRecent(id) {
    try {
      const arr = JSON.parse(localStorage.getItem("ungated-recent") || "[]").filter((x) => x !== id);
      arr.unshift(id);
      localStorage.setItem("ungated-recent", JSON.stringify(arr.slice(0, 8)));
    } catch {
      /* storage may be unavailable — recents are a nicety */
    }
  }
  function recentIds() {
    try {
      const arr = JSON.parse(localStorage.getItem("ungated-recent") || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function idFromHash() {
    const m = /^#tool-(.+)$/.exec(location.hash || "");
    return m ? decodeURIComponent(m[1]) : null;
  }
  {
    const deepId = idFromHash();
    if (deepId && byId.has(deepId)) setTimeout(() => openDetail(deepId), 0);
  }
  window.addEventListener("hashchange", () => {
    const id = idFromHash();
    if (id && byId.has(id)) openDetail(id);
  });

  // SEO/GEO: inject an ItemList JSON-LD of the top-starred entries once the
  // catalog is live — AI overviews and search engines read this on render.
  (function injectItemList() {
    const build = () => {
      if (!Array.isArray(SITES) || !SITES.length) return false;
      try {
        const top = SITES.slice()
          .sort((a, b) => (b.stars || 0) - (a.stars || 0) || String(a.title).localeCompare(String(b.title)))
          .slice(0, 30);
        const ld = document.createElement("script");
        ld.type = "application/ld+json";
        ld.dataset.seo = "itemlist";
        ld.textContent = JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "Ungated — top tools by stars",
          numberOfItems: top.length,
          itemListElement: top.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.title, url: s.url })),
        });
        document.head.appendChild(ld);
        return true;
      } catch {
        return false;
      }
    };
    if (!build()) {
      let tries = 0;
      const t = setInterval(() => {
        if (build() || ++tries > 200) clearInterval(t);
      }, 50);
    }
  })();

  // On-demand live enrichment: fetch the site's own HTML and extract its real
  // <title>/<meta description>. Direct fetch first (works on CORS-friendly
  // sites); if that's blocked, retry through a keyless public proxy.
  // shortcut: allorigins proxy may rate-limit under heavy use; fine for a
  // per-click flow. Cache per URL so re-opening a modal is instant.
  const liveCache = new Map();

  async function fetchLiveMeta(url) {
    if (liveCache.has(url)) return liveCache.get(url);
    const text = await fetch(url).then((r) => r.text());
    const doc = new DOMParser().parseFromString(text, "text/html");
    const title = (doc.querySelector("title")?.textContent || "").trim();
    const desc = doc.querySelector('meta[name="description"]')?.content?.trim() || "";
    const result = { title: title || null, desc: desc || null, live: true };
    liveCache.set(url, result);
    return result;
  }

  async function enrichLive(site) {
    const el = $("#detail-live");
    el.hidden = false;
    el.textContent = "Fetching live details…";
    try {
      let meta;
      try {
        meta = await fetchLiveMeta(site.url);
      } catch {
        // CORS blocked: retry via keyless public proxy
        const text = await fetch("https://api.allorigins.win/raw?url=" + encodeURIComponent(site.url)).then((r) => r.text());
        const doc = new DOMParser().parseFromString(text, "text/html");
        meta = {
          title: (doc.querySelector("title")?.textContent || "").trim() || null,
          desc: doc.querySelector('meta[name="description"]')?.content?.trim() || null,
          live: true,
        };
        liveCache.set(site.url, meta);
      }
      if (!meta.desc && !meta.title) {
        el.textContent = "Live details unavailable — this site hides its metadata (bot protection).";
        return;
      }
      el.textContent =
        (meta.title ? `“${meta.title}” — ` : "") + (meta.desc || "No live description found.");
      el.classList.add("loaded");
    } catch {
      el.textContent = "Couldn't fetch live details (site unreachable or proxy blocked). The description above is from our catalog.";
    }
  }

  function openDetail(id) {
    closeSearch();
    const site = byId.get(id);
    if (!site) return;
    detailSite = site;
    pushRecent(id);
    try {
      if (location.hash !== `#tool-${site.id}`) history.replaceState(null, "", `#tool-${site.id}`);
    } catch {
      /* history may be sandboxed */
    }
    $("#detail-favicon").src = faviconFor(site.url);
    $("#detail-title").textContent = site.title;
    $("#detail-desc").textContent = site.description;
    $("#detail-url").textContent = site.url;
    $("#detail-visit").href = site.url;
    const live = $("#detail-live");
    live.hidden = true;
    live.classList.remove("loaded");
    live.textContent = "";
    if (liveCache.has(site.url)) {
      const m = liveCache.get(site.url);
      live.hidden = false;
      live.classList.add("loaded");
      live.textContent = (m.title ? `“${m.title}” — ` : "") + (m.desc || "No live description found.");
    } else {
      enrichLive(site);
    }
    $("#detail-tags").innerHTML =
      `<span class="card-tag">${esc(site.category)}</span>` +
      `<span class="card-price price-${(site.price || "freemium").toLowerCase()}">${esc(site.price || "Freemium")}</span>` +
      (site.tags || []).map((t) => `<span class="detail-tag">${esc(t)}</span>`).join("");
    syncDetailSaveBtn(id);
    withVT(() => {
      detailModal.hidden = false;
      $("#detail-close").focus();
    });
  }

  function closeDetail() {
    withVT(() => {
      detailModal.hidden = true;
      detailSite = null;
      try {
        if ((location.hash || "").startsWith("#tool-")) history.replaceState(null, "", location.pathname + location.search);
      } catch {
        /* history may be sandboxed */
      }
    });
  }

  // Swipe down to dismiss the detail sheet (touch only)
  {
    const sheet = detailModal.querySelector(".modal");
    let startY = null, dy = 0;
    sheet.addEventListener("touchstart", (e) => { startY = e.touches[0].clientY; dy = 0; sheet.style.transition = "none"; }, { passive: true });
    sheet.addEventListener("touchmove", (e) => {
      if (startY === null) return;
      dy = e.touches[0].clientY - startY;
      if (dy > 0) sheet.style.transform = `translateY(${dy * 0.6}px)`;
    }, { passive: true });
    sheet.addEventListener("touchend", () => {
      sheet.style.transition = "transform 0.2s ease";
      if (dy > 80) closeDetail();
      sheet.style.transform = "";
      startY = null;
    });
  }

  $("#detail-close").addEventListener("click", closeDetail);
  $("#detail-copy")?.addEventListener("click", async () => {
    if (!detailSite) return;
    const link = `${location.origin}${location.pathname}#tool-${detailSite.id}`;
    const ok = await copyText(link);
    toast(ok ? "Link copied — share it anywhere" : `Copy failed — ${link}`);
  });
  detailModal.addEventListener("click", (e) => e.target === detailModal && closeDetail());
  document.addEventListener("keydown", (e) => e.key === "Escape" && !detailModal.hidden && closeDetail());
  detailSaveBtn.addEventListener("click", async () => {
    if (detailSite) await toggleBookmark(detailSite, null);
  });

  // random entry — a shareable deep link every time (viral loop)
  $("#random-btn")?.addEventListener("click", () => {
    if (!Array.isArray(SITES) || !SITES.length) return;
    const s = SITES[Math.floor(Math.random() * SITES.length)];
    if (s) openDetail(s.id);
  });

  // ---------- command menu (Ctrl/Cmd+K) + global shortcuts ----------
  const cmdk = $("#cmdk");
  const cmdkInput = $("#cmdk-input");
  const cmdkResults = $("#cmdk-results");
  let cmdkSel = 0;

  function cmdkCommands() {
    const cmds = [
      { label: "Search", sub: "open search window", run: () => { state.query = ""; const si = $("#search"); if (si) si.value = ""; syncSearchClear(); render(); openSearch(); } },
      { label: "Saved", sub: "filter saved sites", run: () => { state.category = "Saved"; syncCategoryUI(); render(); } },
      { label: "All", sub: "show all sites", run: () => { state.category = "All"; state.price = "All"; syncCategoryUI(); render(); } },
      { label: "Free only", sub: "filter by price", run: () => { state.price = "Free"; render(); } },
      { label: "Submit a site", sub: "open GitHub issues", run: () => $("#submit-btn")?.click() },
      { label: "Ask the assistant", sub: "open chat", run: () => { $("#chat-toggle")?.click(); } },
      { label: "Random tool", sub: "open a random entry", run: () => { const s = SITES[Math.floor(Math.random() * SITES.length)]; if (s) openDetail(s.id); } },
      { label: "Export bookmarks", sub: "download saved as JSON", run: () => { if (window.exportSavedFromChat) window.exportSavedFromChat(); } },
      { label: "Copy link to catalog", sub: "share the site", run: () => { copyText(location.origin + location.pathname).then((ok) => toast(ok ? "Link copied" : `Copy failed — ${location.origin}`)); } },
    ];
    // Index the WHOLE catalog (5,000+), not just the first page — cmdk is the
    // fastest way to reach a deep entry.
    for (const s of SITES) {
      cmds.push({ label: s.title, sub: "open " + s.category, run: () => openDetail(s.id), site: s });
    }
    return cmds;
  }
  const CMD_ALL = cmdkCommands();

  // Recently-opened entries surface at the top of the palette (localStorage).
  function recentCmds() {
    return recentIds()
      .map((id) => {
        const s = byId.get(id);
        return s ? { label: s.title, sub: "recent · open " + s.category, run: () => openDetail(s.id), site: s } : null;
      })
      .filter(Boolean);
  }

  function renderCmdk(query) {
    const q = query.trim().toLowerCase();
    const base = recentCmds().concat(CMD_ALL);
    const seen = new Set();
    const deduped = base.filter((c) => {
      if (seen.has(c.label)) return false;
      seen.add(c.label);
      return true;
    });
    const list = q ? deduped.filter((c) => c.label.toLowerCase().includes(q) || c.sub.toLowerCase().includes(q)) : deduped.slice(0, 12);
    cmdkSel = 0;
    if (!list.length) { cmdkResults.innerHTML = `<div class="cmdk-empty">No matches for “${esc(query)}”</div>`; return; }
    cmdkResults.innerHTML = list
      .map(
        (c, i) => `<div class="cmdk-item" role="option" data-i="${i}" aria-selected="${i === cmdkSel}">
          <span class="cmdk-ico">${icon("search", { size: 15 })}</span>
          <span class="cmdk-title">${esc(c.label)}</span>
          <span class="cmdk-sub">${esc(c.sub)}</span>
        </div>`
      )
      .join("");
    cmdkResults._list = list; // the runnable entries, indexed by data-i
    Array.from(cmdkResults.children).forEach((el) => {
      el.addEventListener("click", () => { const item = cmdkResults._list[+el.dataset.i]; if (item) item.run(); closeCmdk(); });
    });
  }

  function selectCmdk(i) {
    cmdkSel = i;
    Array.from(cmdkResults.children).forEach((el, k) => el.setAttribute("aria-selected", String(k === i)));
    const sel = cmdkResults.children[i];
    if (sel) sel.scrollIntoView({ block: "nearest" });
  }
  function openCmdk() {
    cmdk.hidden = false;
    cmdkInput.value = "";
    renderCmdk("");
    cmdkInput.focus();
  }
  function closeCmdk() {
    cmdk.hidden = true;
    cmdkResults._list = null;
  }

  cmdkInput.addEventListener("input", () => renderCmdk(cmdkInput.value));
  cmdkInput.addEventListener("keydown", (e) => {
    const n = cmdkResults.children.length;
    if (e.key === "ArrowDown") { e.preventDefault(); if (n) selectCmdk((cmdkSel + 1) % n); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (n) selectCmdk((cmdkSel - 1 + n) % n); }
    else if (e.key === "Enter") { e.preventDefault(); const item = cmdkResults._list?.[cmdkSel]; if (item) { item.run(); closeCmdk(); } }
    else if (e.key === "Escape") { e.preventDefault(); closeCmdk(); }
  });
  cmdk.addEventListener("click", (e) => e.target.dataset.cmdkClose !== undefined && closeCmdk());
  document.addEventListener("keydown", (e) => {
    const inField = /INPUT|TEXTAREA/.test(e.target.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); cmdk.hidden ? openCmdk() : closeCmdk(); return; }
    if (e.key === "Escape") {
      if (!cmdk.hidden) { closeCmdk(); return; }
      if (searchwin && !searchwin.hidden && detailModal.hidden) { closeSearch(); return; }
    }
    if (inField) return;
    if (e.key === "/") { e.preventDefault(); openSearch(); }
  });

  // Floating bottom nav (mobile/tablet): Saved filters, Ask opens the chat panel
  const fnav = $("#fnav");
  if (fnav) {
    fnav.addEventListener("click", (e) => {
      const item = e.target.closest(".fnav-item");
      if (!item) return;
      if (item.tagName === "A") return; // plain link (about.html/home)
      e.preventDefault();
      if (item.dataset.fnav === "saved") {
        state.category = state.category === "Saved" ? "All" : "Saved";
        syncCategoryUI();
        render();
      } else if (item.dataset.fnav === "ask") {
        if (window.toggleUngatedChat) window.toggleUngatedChat();
        else $("#chat-toggle")?.click();
      }
    });
  }

  // Drag-to-scroll for horizontal carousels
  function enableDragScroll(container) {
    let isDown = false, startX, scrollLeft, moved;
    container.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      if (e.target.closest("button, a")) return;
      isDown = true;
      moved = false;
      container.classList.add("dragging");
      startX = e.pageX - container.offsetLeft;
      scrollLeft = container.scrollLeft;
      e.preventDefault();
    });
    container.addEventListener("mouseleave", () => { isDown = false; container.classList.remove("dragging"); });
    container.addEventListener("mouseup", () => { isDown = false; container.classList.remove("dragging"); });
    container.addEventListener("mousemove", (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - container.offsetLeft;
      const walk = (x - startX) * 1.5;
      if (!moved && Math.abs(walk) > 5) {
        moved = true;
        // mark so the trailing click event doesn't open the detail modal after a drag
        container.dataset.dragged = "true";
        clearTimeout(container._dragTimer);
        container._dragTimer = setTimeout(() => delete container.dataset.dragged, 200);
      }
      container.scrollLeft = scrollLeft - walk;
    });
    // Touch is handled natively by -webkit-overflow-scrolling: touch
  }

  // Carousel arrow buttons (delegated — no per-row binding needed)
  grid.addEventListener("click", (e) => {
    const arrow = e.target.closest(".row-arrow");
    if (arrow) {
      const wrap = arrow.closest(".store-wrap");
      const row = wrap && wrap.querySelector(".store-row");
      if (row) row.scrollBy({ left: (arrow.classList.contains("row-arrow-next") ? 1 : -1) * row.clientWidth * 0.8, behavior: prefersReduced() ? "auto" : "smooth" });
    }
  });

  // Rows live inside .store-wrap, so a childList observer on grid alone won't see
  // the rows that render() replaces — re-bind explicitly after every render/append
  function wireDrag() {
    grid.querySelectorAll(".store-row").forEach((row) => {
      if (!row.dataset.dragEnabled) {
        row.dataset.dragEnabled = "true";
        enableDragScroll(row);
      }
    });
  }
  wireDrag();

  // "Load more…" works both ways: click it, or auto-load when it scrolls near
  // the viewport (the button is unhidden by render() only when more rows exist).
  if (loadMoreBtn) {
    loadMoreBtn.addEventListener("click", loadMore);
    // Load well before the absolute page edge — hitting the very bottom before
    // anything new appeared felt broken on tall desktop viewports.
    new IntersectionObserver((entries) => entries[0].isIntersecting && loadMore(), { rootMargin: "1600px" }).observe(loadMoreBtn);
    // Scroll fallback: keep loading while the bottom stays within ~1.5 screens
    let loadTick = false;
    window.addEventListener(
      "scroll",
      () => {
        if (loadTick || !loadMoreBtn || loadMoreBtn.hidden) return;
        loadTick = true;
        requestAnimationFrame(() => {
          loadTick = false;
          if (loadMoreBtn && !loadMoreBtn.hidden && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1600) {
            loadMore();
          }
        });
      },
      { passive: true },
    );
  }

  console.log("[Ungated] first render done");
}).catch((e) => console.error("[Ungated] init failed:", e));