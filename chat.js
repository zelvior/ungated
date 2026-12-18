/*
 * UNGATED — local chat assistant v2 (no API keys, no network calls to send user input)
 * - Intent + keyword scoring across all SITES (data.js)
 * - Follow-ups: "more", "top N", "free", "what I saved", "X vs Y", "deep dive / research"
 * - Research mode: live-fetches a site's real <title>/<meta description> — ONLY for
 *   catalog entries (whitelist), capped at 3 per click, 8s timeout, TTL cache,
 *   sanitized output. User text never reaches the network.
 * - Protection: input cap, rate limit, HTML escaping of everything, DOM trimming,
 *   http/https-only URL validation.
 */

// Wait for SITES to be loaded from load-data.js. Returns a promise so init
// failures land in the .catch below instead of vanishing silently.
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

whenSitesReady(function (sites) {
  "use strict";

  const CFG = {
    maxInput: 400,
    minIntervalMs: 1200,
    maxResearch: 3,
    fetchTimeoutMs: 8000,
    descMax: 300,
    titleMax: 120,
    cacheTtlMs: 10 * 60 * 1000,
    cacheMax: 200,
    logMax: 60,
  };

  // ---------- safety ----------
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function safeUrl(u) {
    try {
      const x = new URL(u);
      return x.protocol === "http:" || x.protocol === "https:" ? x.href : "";
    } catch {
      return "";
    }
  }
  const norm = (s) => String(s).toLowerCase();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---------- live research (catalog URLs only, cached + capped) ----------
  const liveCache = new Map(); // url -> {title, desc, at}
  function cacheHit(url) {
    const v = liveCache.get(url);
    if (v && Date.now() - v.at < CFG.cacheTtlMs) return v;
    if (v) liveCache.delete(url);
    return null;
  }
  function cacheSet(url, meta) {
    if (liveCache.size >= CFG.cacheMax) liveCache.delete(liveCache.keys().next().value);
    liveCache.set(url, Object.assign({}, meta, { at: Date.now() }));
  }
  async function fetchText(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CFG.fetchTimeoutMs);
    try {
      const r = await fetch(url, { signal: ctrl.signal, redirect: "follow" });
      if (!r.ok) throw new Error("http " + r.status);
      return await r.text();
    } finally {
      clearTimeout(timer);
    }
  }
  // DOMParser parses inertly — no scripts execute from fetched HTML
  function extractMeta(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
    return {
      title: clean(doc.title ? doc.title.textContent : "").slice(0, CFG.titleMax) || null,
      desc: clean(doc.querySelector('meta[name="description"]')?.content).slice(0, CFG.descMax) || null,
    };
  }
  async function researchSite(site) {
    const url = safeUrl(site.url);
    if (!url) return null;
    if (cacheHit(url)) return cacheHit(url);
    let html;
    try {
      html = await fetchText(url); // direct (CORS-friendly sites)
    } catch {
      try {
        // one retry through a keyless public proxy, target fully URL-encoded
        html = await fetchText("https://api.allorigins.win/raw?url=" + encodeURIComponent(url));
      } catch {
        return null;
      }
    }
    const meta = extractMeta(html);
    cacheSet(url, meta);
    return meta;
  }

  // ---------- domain knowledge: intent keywords ----------
  const INTENTS = {
    ai: { labels: ["AI Tools"], say: "For AI, these are the strongest free-tier picks:", kw: ["ai", "gpt", "llm", "model", "chatbot", "ml", "machine learning", "diffusion", "image generation", "stable diffusion", "hugging", "inference", "prompt", "image", "gemini", "midjourney"] },
    design: { labels: ["Design"], say: "For design work, here's what's open to you:", kw: ["design", "figma", "ui", "ux", "asset", "mockup", "wireframe", "logo", "icon", "canva"] },
    font: { labels: ["Design"], say: "Fonts you can use freely (most are commercial-licensed):", kw: ["font", "typeface", "typography"] },
    hosting: { labels: ["Cloud & Hosting"], say: "For hosting without a credit card, these lead:", kw: ["host", "deploy", "server", "cloud", "cdn", "domain", "static site", "pages", "vps", "kubernetes", "k8s", "credit card"] },
    database: { labels: ["Cloud & Hosting", "AI Tools"], say: "Free data stores (no-credit-card tiers where available):", kw: ["database", "sql", "no-sql", "nosql", "postgres", "mysql", "supabase", "firestore"] },
    api: { labels: ["AI Tools", "Cloud & Hosting"], say: "For building against APIs and webhooks, these are strong:", kw: ["api", "endpoint", "integration", "webhook", "rest", "graphql", "oauth"] },
    ci: { labels: ["Developer Tools"], say: "For pipelines, builds, and quality gates:", kw: ["ci", "cd", "pipeline", "build", "test", "coverage", "lint", "code quality", "security scan"] },
    repo: { labels: ["Developer Tools"], say: "For hosting code and running Git workflows:", kw: ["git", "repository", "repo", "github", "gitlab", "bitbucket", "codeberg", "fork", "clone"] },
    email: { labels: ["Productivity"], say: "For mail and newsletters:", kw: ["email", "mail", "smtp", "inbox", "newsletter"] },
    collab: { labels: ["Productivity"], say: "For team work and shared docs:", kw: ["chat", "message", "team", "collaborate", "slack", "discord", "meeting", "video call", "docs", "wiki", "note", "task", "kanban", "project", "board"] },
    media: { labels: ["Cloud & Hosting", "AI Tools"], say: "For moving and storing media and files:", kw: ["video", "audio", "media", "stream", "upload", "file", "storage", "download", "convert"] },
    search: { labels: ["Developer Tools"], say: "For indexing and querying data:", kw: ["search", "index", "query", "relevance"] },
    monitor: { labels: ["Developer Tools"], say: "For keeping tabs on uptime and errors:", kw: ["monitor", "uptime", "log", "observ", "metric", "alert", "dashboard", "sentry"] },
    tool: { labels: ["Developer Tools"], say: "For quick one-off utilities and converters:", kw: ["tool", "converter", "generator", "format", "utility", "jwt", "regex", "json", "yaml"] },
    learn: { labels: ["Productivity"], say: "For leveling up and learning:", kw: ["learn", "course", "tutorial", "document", "book", "career", "education"] },
    free: { labels: null, say: "For zero-cost options:", kw: ["free", "no credit card", "cheap", "budget", "without paying"] },
  };

  const STOP = new Set([
    "a", "an", "the", "is", "are", "for", "to", "of", "and", "or", "with", "that", "i", "me", "my", "you",
    "can", "want", "need", "looking", "help", "find", "best", "some", "what", "which", "site", "sites",
    "tool", "tools", "show", "please", "get", "give", "top", "more", "next", "deep", "dive", "live",
    "details", "research", "compare", "saved", "bookmarked", "bookmark", "mine", "free", "any", "all",
  ]);

  function tokenize(text) {
    return norm(text).split(/[^a-z0-9\-]+/).filter((t) => t.length > 1 && !STOP.has(t));
  }

  function detectIntents(query) {
    const nq = norm(query);
    const hits = [];
    for (const it of Object.values(INTENTS)) {
      let h = 0;
      for (const k of it.kw) if (nq.includes(norm(k))) h += 1;
      if (h) hits.push({ it, h });
    }
    hits.sort((a, b) => b.h - a.h);
    return hits.slice(0, 3);
  }

  const savedSet = () => (typeof window !== "undefined" && window.SavedSet) || new Set();

  function scoreSite(site, words, intents, freeWanted) {
    let sc = 0;
    const t = norm(site.title);
    // _hay is precomputed by app.js's buildIndex; fall back to composing it here
    // so the assistant still ranks correctly if chat.js runs first.
    const hay = norm(site._hay || `${site.title} ${site.category} ${site.description} ${(site.tags || []).join(" ")}`);
    for (const w of words) {
      if (t.includes(w)) sc += 6;
      else if (hay.includes(w)) sc += 2;
    }
    for (const { it } of intents) {
      if (it.labels && it.labels.includes(site.category)) sc += 5;
      if (it.kw.some((k) => hay.includes(norm(k)))) sc += 3;
    }
    if (freeWanted) sc += site.price === "Free" ? 8 : site.price === "Freemium" ? 1 : -8;
    if (savedSet().has(site.id)) sc += 1.5;
    sc += Math.random() * 0.4; // tiebreak variety
    return sc;
  }

  // ---------- follow-up modifiers ----------
  function parseMods(raw) {
    const n = norm(raw);
    const mods = { limit: null, free: false, more: false, saved: false, research: false, vs: [] };
    const m = n.match(/top\s*(\d{1,2})|show\s*(\d{1,2})\b/);
    if (m) mods.limit = Math.max(1, Math.min(parseInt(m[1] || m[2], 10), 10));
    if (/\bfree\b|no credit card|without paying/.test(n)) mods.free = true;
    if (/\bmore\b|\bmoved?\b|\bnext\b|\banother\b/i.test(n)) mods.more = true;
    if (/\bbookmarks?\b|\bmine\b|\bmy saved\b|\bwhat\b.*\bsave[ds]?\b/.test(n)) mods.saved = true;
    if (/(deep dive|in depth|research|live details)/.test(n)) mods.research = true;
    const vs = raw.split(/\s+vs\.?\s+|\s+versus\s+/i);
    if (vs.length >= 2) mods.vs = [vs[0], vs[1]].map((s) => s.replace(/^(best|top|a|an|the)\s+/i, "").trim());
    return mods;
  }

  let lastResults = [];
  let lastOffset = 0;

  function answer(raw) {
    const q = raw.slice(0, CFG.maxInput).trim();
    const nq = norm(q);
    const mods = parseMods(q);
    const say = (text, sites, extra) => Object.assign({ text, sites: sites || [] }, extra || {});
    const saved = savedSet();

    if (/^(hi|hello|hey|yo|sup)\b/.test(nq)) {
      return say(`Hi! Tell me what you're after — “hosting without credit card”, “free AI image generator”, “fonts I can use commercially”, “X vs Y”, or “what did I save”. If I'm not sure, type it in the search bar to scan all ${SITES.length.toLocaleString()} titles, descriptions and tags.`);
    }
    if (/\b(thank|thanks|ty)\b/.test(nq)) {
      return say("You're welcome! “Details” opens a site's full card, “Research live details” fetches its real description from the web, and the bookmark icon saves anything for later.");
    }

    if (mods.saved) {
      const mine = SITES.filter((s) => saved.has(s.id));
      if (!mine.length) return say("You haven't saved any sites yet. Tap the bookmark on any card — I'll remember them here and can research them on request.");
      return say(`You've saved ${mine.length} site${mine.length > 1 ? "s" : ""} so far:`, mine.slice(0, 8));
    }

    if (mods.vs.length >= 2) {
      const find = (frag) => SITES.find((s) => norm(s.title).includes(norm(frag))) || SITES.find((s) => norm(s.title).includes(norm(frag.split(" ")[0] || frag)));
      const a = find(mods.vs[0]);
      const b = find(mods.vs[1]);
      if (a && b) return say(`Comparing ${a.title} and ${b.title} — here's both with live details:`, [a, b], { autoResearch: true });
      // note: say() text is HTML-escaped once at render time — don't double-escape here
      return say(`I couldn't match “${mods.vs[0]}” and “${mods.vs[1]}” to sites in the catalog. Name them like they appear on their cards, e.g. “GitHub vs GitLab”.`, []);
    }

    const words = tokenize(q);
    const intents = detectIntents(q);

    let candidates;
    let offset = 0;
    if (mods.more && lastResults.length) {
      candidates = lastResults;
      offset = lastOffset;
    } else if (!words.length && !intents.length && !mods.free) {
      return say("I'm not sure what you're after — try “free host that needs no credit card”, “AI image generator”, or “fonts I can use commercially”.", []);
    } else {
      const scored = SITES.map((s) => ({ s, sc: scoreSite(s, words, intents, mods.free) })).filter((x) => x.sc > 0.5);
      scored.sort((a, b) => b.sc - a.sc);
      candidates = scored.map((x) => x.s);
      offset = 0;
    }

    const limit = mods.limit || (mods.more ? 5 : 5);
    const pick = candidates.slice(offset, offset + limit);
    lastResults = candidates;
    lastOffset = offset + pick.length;

    if (!pick.length) {
      const tagList = SITES ? [...new Set(SITES.map((s) => s.category))].slice(0, 6).map((c) => c.toLowerCase()).join(", ") : "hosting, ai, fonts, ci";
      return say(
        mods.more
          ? "That's everything I have for that."
          : `No strong matches for “${q}”. Try looser words, name a category directly (${tagList}…), or ask me to “research” a specific site.`,
        [],
      );
    }

    const intentLine = intents[0] && intents[0].it.say ? intents[0].it.say : `Best matches for “${q}”:`;
    return say(intentLine + (mods.free ? " (free-tier focus)" : ""), pick, { research: mods.research || pick.length >= 3, autoResearch: mods.research });
  }

  // ---------- UI ----------
  const ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;

  function faviconFor(url) {
    const u = safeUrl(url);
    return u ? `https://www.google.com/s2/favicons?domain=${new URL(u).hostname}&sz=64` : "";
  }

  function siteCard(site, delay) {
    const price = site.price || "Freemium";
    return `<div class="chat-site" style="animation-delay:${delay}ms">
      <img class="chat-site-icon" src="${esc(faviconFor(site.url))}" alt="" loading="lazy" />
      <div class="chat-site-info">
        <strong>${esc(site.title)}</strong>
        <span class="chat-site-meta">${esc(site.category)} · ${esc(price)}</span>
      </div>
      <button class="chat-site-link" data-detail="${esc(site.id)}">Details →</button>
      <div class="chat-site-live" data-live="${esc(site.id)}"></div>
    </div>`;
  }

  function init() {
    const panel = document.getElementById("chat-panel");
    if (!panel) return;
    const input = document.getElementById("chat-input");
    const send = document.getElementById("chat-send");
    const log = document.getElementById("chat-log");
    const toggleBtn = document.getElementById("chat-toggle");
    let open = false;
    let lastSent = 0;

    function trimLog() {
      while (log.childElementCount > CFG.logMax) log.removeChild(log.firstChild);
    }

    function msgEl(who, html) {
      const div = document.createElement("div");
      div.className = "chat-msg chat-" + who;
      div.innerHTML = html;
      return div;
    }

    function appendWorking() {
      const m = msgEl("bot", `<span class="chat-dots"><i></i><i></i><i></i></span><div class="chat-steps"></div>`);
      log.appendChild(m);
      trimLog();
      const steps = m.querySelector(".chat-steps");
      return {
        step(label) {
          m.querySelector(".chat-dots")?.remove();
          const d = document.createElement("div");
          d.className = "chat-step";
          d.innerHTML = `<span class="chat-step-dot"></span><span>${esc(label)}</span>`;
          steps.appendChild(d);
          log.scrollTop = log.scrollHeight;
          return () => {
            d.classList.add("done");
            d.querySelector(".chat-step-dot").classList.add("done");
          };
        },
        remove() { m.remove(); },
      };
    }

    async function doResearch(btn, ids) {
      btn.disabled = true;
      const sites = ids.map((id) => SITES.find((s) => s.id === id)).filter(Boolean).slice(0, CFG.maxResearch);
      let i = 0;
      for (const s of sites) {
        i++;
        const row = log.querySelector(`[data-live="${s.id}"]`);
        if (row) {
          row.classList.add("show", "loading");
          row.innerHTML = `<span class="chat-dots"><i></i><i></i><i></i></span>`;
        }
        const label = btn.lastElementChild;
        label.textContent = ` Researching ${i}/${sites.length}…`;
        const meta = await researchSite(s);
        if (row) {
          row.classList.remove("loading");
          if (meta && (meta.title || meta.desc)) {
            row.innerHTML = `<strong>Live:</strong> ${esc(meta.title ? "“" + meta.title + "”" : "")} ${esc(meta.desc || "")}`;
          } else {
            row.textContent = "Live details unavailable — this site blocks bots or is unreachable.";
          }
        }
      }
      btn.lastElementChild.textContent = " Researched ✓";
    }

    async function ask() {
      const q = input.value.slice(0, CFG.maxInput).trim();
      if (!q) return;
      const now = Date.now();
      if (now - lastSent < CFG.minIntervalMs) return; // rate limit
      lastSent = now;
      input.value = "";

      log.appendChild(msgEl("user", `<p>${esc(q)}</p>`));
      const w = appendWorking();
      const s1 = w.step(`Searching ${SITES.length.toLocaleString()} catalog entries…`);
      await sleep(320);
      s1();
      const res = answer(q);
      const s2 = w.step(res.sites.length ? `Ranking top ${Math.min(res.sites.length, 10)} matches…` : "Working…");
      await sleep(240);
      s2();
      w.remove();

      let html = `<p>${esc(res.text)}</p>`;
      html += res.sites.map((s, i) => siteCard(s, i * 70)).join("");
      if (res.sites.length && res.research) {
        html += `<button class="chat-research" data-research="${esc(res.sites.map((s) => s.id).join(","))}">${ICON}<span>Research live details</span></button>`;
      }
      const m = log.appendChild(msgEl("bot", html));
      trimLog();
      log.scrollTop = log.scrollHeight;
      if (res.autoResearch) {
        const btn = m.querySelector(".chat-research");
        if (btn) doResearch(btn, res.sites.map((s) => s.id));
      }
    }

    log.addEventListener("click", (e) => {
      const detail = e.target.closest("[data-detail]");
      if (detail) {
        if (window.openSiteDetail) window.openSiteDetail(detail.dataset.detail);
        setOpen(false);
        return;
      }
      const btn = e.target.closest(".chat-research");
      if (btn && !btn.disabled) doResearch(btn, btn.dataset.research.split(","));
    });

    function setOpen(v) {
      open = v;
      panel.classList.toggle("open", open);
      toggleBtn.setAttribute("aria-expanded", open);
      toggleBtn.querySelector(".chat-toggle-label").textContent = open ? "Close" : "Ask";
      if (open) input.focus();
    }

    toggleBtn.addEventListener("click", () => {
      setOpen(!open);
      if (open && !log.dataset.seeded) {
        log.dataset.seeded = "1";
        log.appendChild(msgEl("bot", "Hi! I'm the Ungated assistant. Tell me what you need — “a free host that needs no credit card”, “AI tools for images”, “fonts I can use commercially”, “GitHub vs GitLab” — and I'll pull the best matches, then fetch their live descriptions on demand."));
      }
    });
    window.toggleUngatedChat = () => toggleBtn.click();

    send.addEventListener("click", ask);
    input.addEventListener("keydown", (e) => e.key === "Enter" && ask());
  }

  // Test hook: chat.test.js injects this to assert on the real answer() logic
  if (typeof __UNGATED_CHAT_TEST__ !== "undefined") __UNGATED_CHAT_TEST__.api = { answer, parseMods };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}).catch((e) => console.error("[Ungated] chat init failed:", e));
