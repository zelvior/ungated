/*
 * UNGATED — local chat assistant v3 (no API keys, no network calls to send user input)
 *
 * Brain:
 * - IDF-weighted ranking (title ×8, tags/category ×3–4, description ×2) over all SITES
 * - Typo tolerance: bounded Levenshtein correction against a prebuilt vocabulary
 * - Synonym expansion (js→javascript, img→image, db→database, …)
 * - Intent + keyword scoring; phrase bonus for quoted / multi-word queries
 * - Conversation context: "save 2", "open 1", "research it", "more"/"back",
 *   "alternatives to X", "X vs Y", "free only" refinements
 * - Slash commands: /help /random /stats /categories /saved /free
 * - Stats, category breakdowns, URL → catalog lookup, "surprise me" sampling
 *
 * Rendering:
 * - Streaming (typewriter) bot text, rank badges, per-card Save button
 * - Comparison tables, meta lines, clickable suggestion chips
 *
 * Research mode: live-fetches a site's real <title>/<meta description> — ONLY for
 * catalog entries (whitelist), capped at 3 per click, 8s timeout, TTL cache,
 * sanitized output. User text never reaches the network.
 *
 * Protection: input cap, rate limit, HTML escaping of everything, DOM trimming,
 * http/https-only URL validation.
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
    page: 5, // results per page
    maxChips: 5,
    streamChunk: 3, // words per streaming tick
    streamDelayMs: 30,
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
    ai: { labels: ["AI Tools"], say: "For AI, these are the strongest free-tier picks:", kw: ["ai", "gpt", "llm", "model", "chatbot", "ml", "machine learning", "diffusion", "image generation", "stable diffusion", "hugging", "inference", "prompt", "image", "gemini", "midjourney", "claude", "copilot"] },
    design: { labels: ["Design"], say: "For design work, here's what's open to you:", kw: ["design", "figma", "ui", "ux", "asset", "mockup", "wireframe", "logo", "icon", "canva"] },
    font: { labels: ["Design"], say: "Fonts you can use freely (most are commercial-licensed):", kw: ["font", "typeface", "typography"] },
    hosting: { labels: ["Cloud & Hosting"], say: "For hosting without a credit card, these lead:", kw: ["host", "deploy", "server", "cloud", "cdn", "domain", "static site", "pages", "vps", "kubernetes", "k8s", "credit card"] },
    database: { labels: ["Cloud & Hosting", "AI Tools"], say: "Free data stores (no-credit-card tiers where available):", kw: ["database", "sql", "no-sql", "nosql", "postgres", "mysql", "supabase", "firestore"] },
    api: { labels: ["APIs", "AI Tools", "Cloud & Hosting"], say: "For building against APIs and webhooks, these are strong:", kw: ["api", "endpoint", "integration", "webhook", "rest", "graphql", "oauth"] },
    ci: { labels: ["Developer Tools"], say: "For pipelines, builds, and quality gates:", kw: ["ci", "cd", "pipeline", "build", "test", "coverage", "lint", "code quality", "security scan"] },
    repo: { labels: ["Developer Tools", "GitHub Repos"], say: "For hosting code and running Git workflows:", kw: ["git", "repository", "repo", "github", "gitlab", "bitbucket", "codeberg", "fork", "clone"] },
    skills: { labels: ["Agentic Skills"], say: "Agentic skills you can drop into an agent runtime:", kw: ["skill", "skills", "agent", "agentic", "mcp", "prompt pack"] },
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
    "only", "like", "one", "two", "first", "second", "third", "number", "thing", "things", "something",
  ]);

  // Query-side synonyms: expanded tokens score at a lower weight than typed ones
  const SYN = {
    js: ["javascript"], ts: ["typescript"], py: ["python"], rb: ["ruby"], go: ["golang"],
    ml: ["machine", "learning"], ai: [], llm: ["ai", "model"], img: ["image"], pic: ["image"], photo: ["image"],
    db: ["database"], sql: ["database"], auth: ["authentication", "login"], oauth: ["auth"],
    vid: ["video"], aud: ["audio"], gpu: ["compute"], cv: ["resume"], doc: ["document"], docs: ["document"],
    ci: ["pipeline"], cd: ["deploy"], repo: ["git", "repository"], gh: ["github"],
    host: ["hosting"], vps: ["hosting", "server"], fs: ["filesystem"], nlp: ["ai", "text"],
    mock: ["mockup"], typ: ["font"], sec: ["security"], pentest: ["security"],
  };

  // ---------- local index: vocabulary, document frequency, per-site tokens ----------
  const vocab = new Set();
  const vocabBuckets = new Map(); // length -> terms (for fuzzy candidate generation)
  const df = new Map(); // term -> #docs containing it
  const N = SITES.length;

  function tokensOf(text) {
    return norm(text).split(/[^a-z0-9\-]+/).filter((t) => t.length > 1 && !STOP.has(t));
  }

  for (const s of SITES) {
    const hay = `${s.title} ${s.category} ${s.description} ${(s.tags || []).join(" ")}`;
    const hayTokens = tokensOf(hay);
    s._hs = norm(hay);
    s._tt = new Set(tokensOf(s.title));
    s._ht = new Set(hayTokens);
    for (const t of new Set(hayTokens)) df.set(t, (df.get(t) || 0) + 1);
    for (const t of s._ht) {
      vocab.add(t);
      const b = vocabBuckets.get(t.length);
      if (b) b.push(t);
      else vocabBuckets.set(t.length, [t]);
    }
  }
  // idf: rare terms are stronger evidence than common ones
  const idf = (t) => Math.log(1 + N / (1 + (df.get(t) || 0)));

  // ---------- typo tolerance: bounded Levenshtein against the vocabulary ----------
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    const m = a.length, n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    let cur = new Array(n + 1);
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      let rowMin = cur[0];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (cur[j] < rowMin) rowMin = cur[j];
      }
      if (rowMin > max) return max + 1;
      const tmp = prev; prev = cur; cur = tmp;
    }
    return prev[n];
  }

  function correctToken(t) {
    if (t.length < 4 || vocab.has(t)) return t;
    const maxD = t.length >= 7 ? 2 : 1;
    let best = null;
    let bestD = maxD + 1;
    for (let len = t.length - maxD; len <= t.length + maxD; len++) {
      const bucket = vocabBuckets.get(len);
      if (!bucket) continue;
      for (const c of bucket) {
        if (Math.abs(c.length - t.length) > maxD) continue;
        const d = lev(t, c, maxD);
        if (d < bestD || (d === bestD && best !== null && c < best)) {
          best = c;
          bestD = d;
        }
      }
    }
    return best !== null && bestD <= maxD ? best : t;
  }

  // tokenize + correct + expand synonyms
  function tokenize(q) {
    const raw = tokensOf(q);
    const hard = [];
    const soft = [];
    const corrected = [];
    for (let t of raw) {
      if (!vocab.has(t)) {
        const c = correctToken(t);
        if (c !== t) {
          corrected.push([t, c]);
          t = c;
        }
      }
      hard.push(t);
      for (const s of SYN[t] || []) if (s !== t) soft.push(s);
    }
    return { hard, soft, corrected };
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

  function scoreSite(site, hard, soft, intents, freeWanted, phrase) {
    let sc = 0;
    const tt = site._tt;
    const ht = site._ht;
    const hs = site._hs;
    const hit = (w, mult) => {
      const idfW = idf(w) * mult;
      if (tt.has(w)) sc += 8 * idfW;
      else if (ht.has(w)) sc += 3 * idfW;
      else if (hs.includes(w)) sc += 2 * idfW;
    };
    for (const w of hard) hit(w, 1);
    for (const w of soft) hit(w, 0.7);
    // phrase bonus: full multi-word query (or quoted phrase) inside the title
    if (phrase && phrase.includes(" ") && norm(site.title).includes(phrase)) sc += 12;
    for (const { it } of intents) {
      if (it.labels && it.labels.includes(site.category)) sc += 5;
      if (it.kw.some((k) => hs.includes(k))) sc += 3;
    }
    if (freeWanted) sc += site.price === "Free" ? 8 : site.price === "Freemium" ? 1 : -8;
    if (savedSet().has(site.id)) sc += 1.5;
    return sc;
  }

  // ---------- follow-up modifiers ----------
  const ORDINALS = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, "1st": 1, "2nd": 2, "3rd": 3 };

  function parseMods(raw) {
    const n = norm(raw);
    const mods = {
      limit: null, free: false, more: false, back: false, saved: false, research: false, vs: [],
      random: false, stats: false, categories: false, help: false, clear: false,
      action: null, target: null, subject: null,
      trending: false, brief: false, coin: false, export: false, filter: null, facts: null, count: null,
    };
    const m = n.match(/top\s*(\d{1,2})|show\s*(\d{1,2})\b/);
    if (m) mods.limit = Math.max(1, Math.min(parseInt(m[1] || m[2], 10), 10));
    if (/\bfree\b|no credit card|without paying/.test(n)) mods.free = true;
    if (/\bmore\b|\bmoved?\b|\bnext\b|\banother\b/.test(n)) mods.more = true;
    if (/\bback\b|\bprevious\b|\bearlier\b|\bgo back\b/.test(n)) mods.back = true;
    if (/\bbookmarks?\b|\bmine\b|\bmy saved\b|\bwhat\b.*\bsave[ds]?\b|\bshow\s+(the\s+)?saved\b|^\s*saved\s*$/.test(n)) mods.saved = true;
    if (/(deep dive|in depth|research|live details)/.test(n)) mods.research = true;
    if (/\b(surprise|random|roll the dice)\b/.test(n)) mods.random = true;
    if (/\b(how many|stats|statistics|catalog (size|stats)|count of)\b/.test(n)) mods.stats = true;
    if (/\bcategories\b/.test(n)) mods.categories = true;
    if (/^\/?help\b|what can you do|how do you (work|use)|what do you (know|do)/.test(n)) mods.help = true;
    if (/\bclear (my )?saved\b|\bunsave all\b|\bremove all\b/.test(n)) mods.clear = true;
    if (/^(trending|popular|most popular|top starred|sort by stars|by stars|most starred)$/.test(n)) mods.trending = true;
    if (/^(brief me|briefing|daily digest|digest|morning brief|give me the briefing)$/.test(n)) mods.brief = true;
    if (/\bflip a coin\b|\bcoin flip\b|\bheads or tails\b/.test(n)) mods.coin = true;
    if (/^(?:export|download|save)\s+(?:my\s+)?(?:saved|bookmarks|bookmarks\s+list)\b/.test(n)) mods.export = true;
    const filt = n.match(/^(?:filter|show)\s+(?:the\s+)?grid\s+(?:to\s+|by\s+|:\s*)?(.+)$/);
    if (filt) mods.filter = filt[1].trim();
    // "how many tools in Design" / "count of APIs" — resolves to a category or entry
    const cnt = n.match(/^(?:how many|what(?:s|'s)?\s+(?:the\s+)?(?:count|total)(?:\s+of|\s+for)?)\s+(.+?)(?:\s+(?:are|is|do)\s+there)?$/);
    if (cnt) mods.count = cnt[1].trim();
    if (!mods.count) {
      const fm = n.match(/^(?:what is|what's|whats|tell me about|info on|details on|describe|price of)\s+(.+)$/);
      if (fm) mods.facts = fm[1].trim();
    }

    // explicit actions on the current result list: save/open/research/visit/copy N | all | it
    const act = n.match(/^\s*(save|unsave|remove|delete|bookmark|open|visit|go to|head to|copy|link|show details|details for|research|study)\s*(all|these|them|it|that|this|the\s+(first|second|third|fourth|fifth)|\d{1,2}(?:st|nd|rd|th)?)?\b/);
    const about = n.match(/^(?:tell\s+me\s+)?(?:more\s+about|info(?:rmation)?\s+on)\s+(?:#|no\.?\s*)?(\d{1,2}|the\s+(?:first|second|third)|it|that|this)\b/);
    if (act) {
      const verb = act[1];
      let t = (act[2] || "").trim();
      if (!t && /^(show details|details for|research|study)$/.test(verb) && !/^(show details|details for)$/.test(verb)) t = "";
      mods.target = t || "it";
      if (/^(save|bookmark)$/.test(verb)) mods.action = "save";
      else if (/^(unsave|remove|delete)$/.test(verb)) mods.action = "unsave";
      else if (/^(research|study)$/.test(verb)) mods.action = "research";
      else if (/^(visit|go to|head to)$/.test(verb)) mods.action = "visit";
      else if (/^(copy|link)$/.test(verb)) mods.action = "copy";
      else mods.action = "open";
    } else if (about) {
      mods.action = "open";
      mods.target = about[1].replace(/\s+/g, " ").trim();
    }
    if (mods.clear) mods.action = null; // "clear saved" beats a stray save parse

    // "alternatives to X" / "similar to X" / "more like X"
    const alts = n.match(/^(?:\s*(?:any\s+)?)(?:alternatives?\s+to|similar\s+to|more\s+like|other\s+tools\s+like)\s+(.+)$/);
    if (alts) mods.subject = alts[1].trim();

    const vs = raw.split(/\s+vs\.?\s+|\s+versus\s+/i);
    if (vs.length >= 2) mods.vs = [vs[0], vs[1]].map((s) => s.replace(/^(best|top|a|an|the)\s+/i, "").trim());
    return mods;
  }

  function resolvePick(tok) {
    if (!lastPicks.length) return null;
    const t = norm(String(tok || "it")).trim();
    if (!t || /^(it|that|this|them|the one)$/.test(t)) return lastPicks[0];
    const ord = ORDINALS[t] || ORDINALS[t.replace(/^#/, "")];
    let n = parseInt(t.replace(/^#/, ""), 10);
    if (!n && ord) n = ord;
    if (n) return lastPicks[n - 1] || null;
    return lastPicks[0];
  }

  function titleFind(frag) {
    const f = norm(frag);
    return (
      SITES.find((s) => norm(s.title) === f) ||
      SITES.find((s) => norm(s.title).includes(f)) ||
      SITES.find((s) => f.split(/\s+/).every((w) => w.length > 2 && norm(s.title).includes(w))) ||
      SITES.find((s) => norm(s.title).includes(f.split(/\s+/)[0] || f))
    );
  }

  function sampleN(arr, n) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, n);
  }

  function catalogStats() {
    const byCat = new Map();
    const byPrice = new Map();
    for (const s of SITES) {
      byCat.set(s.category, (byCat.get(s.category) || 0) + 1);
      byPrice.set(s.price, (byPrice.get(s.price) || 0) + 1);
    }
    return {
      total: SITES.length,
      cats: [...byCat].sort((a, b) => b[1] - a[1]),
      prices: [...byPrice].sort((a, b) => b[1] - a[1]),
    };
  }

  function helpText() {
    return `I search all ${N.toLocaleString()} catalog entries locally — typos are fine. Try: “free hosting no credit card”, “GitHub vs GitLab”, “alternatives to Figma”, “what is Figma”, “how many tools in Design”, “save 2”, “visit 1”, “copy 2”, “export my saved”, “trending”, “brief me”, “filter grid to APIs”, “more” / “back”, “surprise me”, “/stats”, “/categories”, or paste a URL. The chips below are one-tap follow-ups.`;
  }

  function findCategory(frag) {
    // loose compare: lowercase + drop symbols so "cloud hosting" finds "Cloud & Hosting"
    const loose = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const f = loose(frag);
    if (!f) return null;
    const cats = catalogStats().cats.map(([c]) => c);
    return cats.find((c) => loose(c) === f) || cats.find((c) => loose(c).includes(f)) || cats.find((c) => f.includes(loose(c))) || null;
  }

  function countText(cat) {
    const inCat = SITES.filter((s) => s.category === cat);
    const prices = new Map();
    for (const s of inCat) prices.set(s.price || "Freemium", (prices.get(s.price || "Freemium") || 0) + 1);
    const parts = [...prices].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${n.toLocaleString()} ${p}`).join(", ");
    return `${cat} has ${inCat.length.toLocaleString()} tools in the catalog — ${parts || "no price data"}.`;
  }

  function briefText(saved) {
    const st = catalogStats();
    const free = SITES.filter((s) => s.price === "Free");
    const topFree = sampleN(free, Math.min(3, free.length)).map((s) => s.title).join(", ") || "—";
    const starred = SITES.slice()
      .sort((a, b) => (b.stars || 0) - (a.stars || 0) || a.title.localeCompare(b.title))
      .slice(0, 3)
      .map((s) => s.title)
      .join(", ");
    const biggest = st.cats[0];
    return `Your ungated briefing: ${st.total.toLocaleString()} tools live across ${st.cats.length} categories (biggest: ${biggest[0]} with ${biggest[1].toLocaleString()}). You've bookmarked ${saved.size}. Random free picks right now: ${topFree}. Most starred overall: ${starred}.`;
  }

  function factsAnswer(site, saved) {
    lastPicks = [site];
    lastResults = [site];
    lastOffset = 1;
    const isSaved = saved.has(site.id);
    const tags = (Array.isArray(site.tags) ? site.tags : String(site.tags || "").split(/[,\s]+/)).slice(0, 6).join(", ") || "—";
    return say(
      `${site.title} — ${site.category}, ${site.price || "Freemium"}${site.stars ? `, ★${site.stars}` : ""}. ${site.description || ""} Tags: ${tags}. URL: ${site.url}`,
      [site],
      {
        meta: `catalog entry · ${isSaved ? "in your Saved list" : "not saved yet"}`,
        chips: [
          { label: "open it", q: "open 1" },
          { label: isSaved ? "unsave it" : "save it", q: isSaved ? "unsave 1" : "save 1" },
          { label: `alternatives to ${site.title}`, q: `alternatives to ${site.title}` },
          { label: "visit it", q: "visit 1" },
        ],
      },
    );
  }

  function statsText() {
    const st = catalogStats();
    const top = st.cats.slice(0, 5).map(([c, n]) => `${c.toLowerCase()} (${n.toLocaleString()})`).join(", ");
    const prices = st.prices.map(([p, n]) => `${n.toLocaleString()} ${p}`).join(", ");
    return `The catalog holds ${st.total.toLocaleString()} tools across ${st.cats.length} categories. Prices: ${prices}. Biggest sections: ${top}. Ask “/categories” for the full breakdown.`;
  }

  function categoriesText() {
    const st = catalogStats();
    return `All ${st.cats.length} categories: ` + st.cats.map(([c, n]) => `${c} — ${n.toLocaleString()}`).join(" · ") + ".";
  }

  // ---------- conversation context ----------
  let lastResults = [];
  let lastOffset = 0;
  let lastQuery = "";
  let lastPicks = [];

  const say = (text, sites, extra) => Object.assign({ text, sites: sites || [] }, extra || {});

  function searchChips(pick, mods) {
    const chips = [];
    if (pick.length) {
      chips.push("more", "save all", `alternatives to ${pick[0].title}`);
      if (lastQuery) chips.push("free only");
      const sameCat = pick.filter((s) => s.category === pick[0].category).length;
      if (pick[0].category && sameCat >= Math.min(3, pick.length)) chips.push(`filter grid to ${pick[0].category}`);
    }
    chips.push("surprise me", "what did I save");
    return [...new Set(chips)].slice(0, CFG.maxChips).map((label) => ({
      label,
      q: label === "free only" && lastQuery ? `${lastQuery} free` : label,
    }));
  }

  function answer(raw) {
    const q = raw.slice(0, CFG.maxInput).trim();
    const nq = norm(q);
    const mods = parseMods(q);
    const saved = savedSet();

    // ----- slash commands -----
    if (q.startsWith("/")) {
      const cmd = q.slice(1).split(/\s+/)[0];
      if (cmd === "help") return say(helpText(), [], { chips: helpChips() });
      if (cmd === "random" || cmd === "surprise") return randomAnswer(mods);
      if (cmd === "stats") return say(statsText(), [], { chips: helpChips() });
      if (cmd === "categories") return say(categoriesText(), [], { chips: [{ label: "/stats", q: "/stats" }, { label: "surprise me", q: "surprise me" }] });
      if (cmd === "saved") return savedAnswer(saved);
      if (cmd === "free") {
        const picks = sampleN(SITES.filter((s) => s.price === "Free"), CFG.page);
        lastResults = picks;
        lastOffset = picks.length;
        lastPicks = picks;
        return say(`Five random free picks — tap any card for details:`, picks, { chips: searchChips(picks, mods) });
      }
      return say(`Unknown command “/${esc(cmd)}”. ${helpText()}`, [], { chips: helpChips() });
    }

    // ----- social -----
    if (/^(hi|hello|hey|yo|sup)\b/.test(nq)) {
      return say(
        `Hi! Tell me what you're after — “hosting without credit card”, “free AI image generator”, “fonts I can use commercially”, “X vs Y”, “alternatives to Figma”, or “what did I save”. I match across all ${N.toLocaleString()} entries with typo tolerance — or tap a chip below.`,
        [],
        { chips: [{ label: "free hosting", q: "free hosting no credit card" }, { label: "AI image tools", q: "AI image generator" }, { label: "surprise me", q: "surprise me" }, { label: "/help", q: "/help" }] },
      );
    }
    if (/\b(thank|thanks|thx|ty)\b/.test(nq)) {
      return say("You're welcome! “Details” opens a site's full card, “save 2” bookmarks it, and “Research live details” fetches its real description from the web.", [], { chips: [{ label: "surprise me", q: "surprise me" }, { label: "/stats", q: "/stats" }] });
    }
    if (/^(bye|goodbye|see ya|later|good night|cya)\b/.test(nq)) {
      return say("Happy ungating! The chips and the search bar are always here when you come back.", [], { chips: [{ label: "surprise me", q: "surprise me" }] });
    }

    // ----- info commands -----
    if (mods.help) return say(helpText(), [], { chips: helpChips() });
    // category counts resolve BEFORE generic stats ("how many tools in Design")
    if (mods.count && !/^(tools?|sites?|entries|websites?)$/.test(mods.count)) {
      const cat = findCategory(mods.count);
      if (cat) {
        return say(countText(cat), [], {
          chips: [{ label: `filter grid to ${cat}`, q: `filter grid to ${cat}` }, { label: "/stats", q: "/stats" }],
        });
      }
    }
    if (mods.stats) return say(statsText(), [], { chips: helpChips() });
    if (mods.categories) return say(categoriesText(), [], { chips: [{ label: "/stats", q: "/stats" }, { label: "surprise me", q: "surprise me" }] });
    if (mods.random) return randomAnswer(mods);
    if (mods.clear) {
      if (!saved.size) return say("You haven't saved anything yet — nothing to clear.");
      const n = saved.size;
      return say(`Cleared ${n} saved site${n > 1 ? "s" : ""}.`, [], { clearSaved: true, chips: [{ label: "surprise me", q: "surprise me" }] });
    }

    // ----- coin flip (for the important decisions) -----
    if (mods.coin) {
      const flip = Math.random() < 0.5 ? "Heads" : "Tails";
      return say(`🪙 Coin flip: ${flip}.`, [], {
        chips: [{ label: "flip again", q: "flip a coin" }, { label: "brief me", q: "brief me" }, { label: "surprise me", q: "surprise me" }],
      });
    }

    // ----- export bookmarks as JSON -----
    if (mods.export) {
      if (!saved.size) return say("Nothing to export yet — bookmark a few tools first, then say “export my saved”.", [], { chips: [{ label: "surprise me", q: "surprise me" }] });
      return say(`Exporting ${saved.size} bookmark${saved.size > 1 ? "s" : ""} as a JSON file — it downloads instantly and nothing leaves your browser.`, [], {
        export: true,
        chips: [{ label: "what did I save", q: "what did I save" }, { label: "clear saved", q: "clear saved" }],
      });
    }

    // ----- briefing -----
    if (mods.brief) {
      return say(briefText(saved), [], {
        chips: [{ label: "surprise me", q: "surprise me" }, { label: "export my saved", q: "export my saved" }, { label: "/stats", q: "/stats" }],
      });
    }

    // ----- trending / most starred -----
    if (mods.trending) {
      const pool = (lastResults.length ? lastResults.slice() : SITES.slice()).sort(
        (a, b) => (b.stars || 0) - (a.stars || 0) || a.title.localeCompare(b.title),
      );
      const pick = pool.slice(0, CFG.page);
      lastResults = pool;
      lastOffset = pick.length;
      lastPicks = pick;
      return say("Trending now — the most-starred picks in the catalog:", pick, {
        meta: `sorted by ★ stars · ${N.toLocaleString()} entries scanned`,
        chips: searchChips(pick, mods),
      });
    }

    // ----- filter the catalog grid -----
    if (mods.filter) {
      const cat = findCategory(mods.filter);
      if (!cat) {
        const list = catalogStats().cats.slice(0, 9).map(([c]) => c).join(", ");
        return say(`No category called “${mods.filter}”. I know: ${list}.`, [], { chips: [{ label: "/categories", q: "/categories" }] });
      }
      return say(`Filtering the catalog grid to ${cat} — scroll up to see it update.`, [], {
        filter: cat,
        chips: [{ label: `surprise me in ${cat}`, q: cat }, { label: "show everything", q: "/stats" }],
      });
    }

    // ----- facts about one entry: "what is X" -----
    if (mods.facts) {
      const site = titleFind(mods.facts);
      if (site) return factsAnswer(site, saved);
      return say(`I don't have “${mods.facts}” in the catalog. Try the exact card title, or ask “/categories” to browse.`, [], { chips: helpChips() });
    }

    // ----- actions on the visible results (save 2 / open it / research 1 …) -----
    if (mods.action) {
      if (mods.target === "all" || mods.target === "these" || mods.target === "them") {
        if (!lastPicks.length) return say("Search for something first — then say “save all”.");
        const ids = lastPicks.map((s) => s.id);
        if (mods.action === "save") return say(`Saved ${ids.length} site${ids.length > 1 ? "s" : ""} — they'll show up under the Saved filter.`, lastPicks, { save: ids, chips: [{ label: "what did I save", q: "what did I save" }] });
        if (mods.action === "unsave") return say(`Removed ${ids.length} site${ids.length > 1 ? "s" : ""} from Saved.`, lastPicks, { unsave: ids });
        if (mods.action === "visit") return say(`Opening ${ids.length} site${ids.length > 1 ? "s" : ""} in new tabs…`, lastPicks, { visit: ids });
        if (mods.action === "copy") return say(`Copying ${ids.length} link${ids.length > 1 ? "s" : ""} — check your clipboard.`, lastPicks, { copy: ids });
        return say(`Researching ${ids.length} sites…`, lastPicks, { research: true, autoResearch: true });
      }
      const site = resolvePick(mods.target);
      if (!site) return say("I don't have a result list yet — search first, then say “save 1” or “open 2”.");
      const rank = lastPicks.indexOf(site) + 1;
      if (mods.action === "save") {
        if (saved.has(site.id)) return say(`“${site.title}” is already in your Saved list.`, [site]);
        return say(`Saved “${site.title}”${rank ? ` (#${rank})` : ""} — find it under the Saved filter.`, [site], { save: [site.id], chips: [{ label: "what did I save", q: "what did I save" }] });
      }
      if (mods.action === "unsave") {
        if (!saved.has(site.id)) return say(`“${site.title}” isn't in your Saved list.`, [site]);
        return say(`Removed “${site.title}” from Saved.`, [site], { unsave: [site.id] });
      }
      if (mods.action === "research") return say(`Researching “${site.title}” — fetching its live description…`, [site], { research: true, autoResearch: true });
      if (mods.action === "visit") return say(`Opening “${site.title}” in a new tab…`, [site], { visit: [site.id] });
      if (mods.action === "copy") return say(`Copying “${site.title}”'s link — check your clipboard.`, [site], { copy: [site.id] });
      return say(`Opening “${site.title}”…`, [site], { detail: site.id });
    }

    // ----- saved list -----
    if (mods.saved) return savedAnswer(saved);

    // ----- X vs Y -----
    if (mods.vs.length >= 2) {
      const a = titleFind(mods.vs[0]);
      const b = titleFind(mods.vs[1]);
      if (a && b && a.id !== b.id) {
        lastPicks = [a, b];
        lastResults = [a, b];
        lastOffset = 2;
        return say(`Comparing ${a.title} and ${b.title} — the essentials side by side:`, [a, b], {
          compare: { a, b },
          comparePage: { a: a.id, b: b.id },
          autoResearch: true,
          research: true,
          chips: [{ label: `alternatives to ${a.title}`, q: `alternatives to ${a.title}` }, { label: "surprise me", q: "surprise me" }],
        });
      }
      // note: say() text is HTML-escaped once at render time — don't double-escape here
      return say(`I couldn't match “${mods.vs[0]}” and “${mods.vs[1]}” to sites in the catalog. Name them like they appear on their cards, e.g. “GitHub vs GitLab”.`, []);
    }

    // ----- pasted URL → catalog lookup -----
    if (/^https?:\/\//i.test(q)) {
      let host = "";
      try {
        host = new URL(q).hostname.replace(/^www\./, "");
      } catch {
        /* fall through */
      }
      const hit = host && SITES.find((s) => {
        try {
          const sh = new URL(s.url).hostname.replace(/^www\./, "");
          return sh === host || sh.endsWith("." + host) || host.endsWith("." + sh);
        } catch {
          return false;
        }
      });
      if (hit) {
        lastPicks = [hit];
        return say(`That's ${hit.title} — it's already in the catalog:`, [hit], { detail: hit.id, chips: [{ label: `alternatives to ${hit.title}`, q: `alternatives to ${hit.title}` }] });
      }
      return say(host ? `I don't have ${host} in the catalog yet — hit “Submit a Site” and it can land in the next review.` : "That doesn't look like a URL I can parse.", [], { chips: [{ label: "surprise me", q: "surprise me" }] });
    }

    // ----- alternatives to X -----
    if (mods.subject) {
      const base = titleFind(mods.subject);
      if (!base) return say(`I couldn't find “${mods.subject}” in the catalog, so I can't spin off alternatives. Try the exact card title.`, [], { chips: [{ label: "/help", q: "/help" }] });
      const baseTagTokens = new Set((base.tags || []).flatMap((t) => tokensOf(t)));
      const pool = SITES.filter((s) => s.id !== base.id);
      const scored = pool
        .map((s) => {
          let sc = 0;
          if (s.category === base.category) sc += 5;
          for (const t of (s.tags || []).flatMap((x) => tokensOf(x))) if (baseTagTokens.has(t)) sc += 2;
          if (s.price === base.price) sc += 1;
          if (s._ht && baseTagTokens.size) sc += Math.min(2, [...baseTagTokens].filter((t) => s._ht.has(t)).length);
          return { s, sc };
        })
        .filter((x) => x.sc >= 5)
        .sort((a, b) => b.sc - a.sc);
      const picks = scored.slice(0, CFG.page).map((x) => x.s);
      if (!picks.length) {
        return say(`Nothing close enough to ${base.title} in the catalog yet — it's the only ${base.category} entry with that profile.`, [], {
          chips: [{ label: base.category, q: base.category }, { label: "surprise me", q: "surprise me" }],
        });
      }
      lastPicks = picks;
      lastResults = picks;
      lastOffset = picks.length;
      return say(`More like ${base.title} — same neighborhood of the catalog:`, picks, {
        chips: searchChips(picks, mods),
      });
    }

    // ----- search (new / more / back) -----
    const tk = tokenize(q);
    const intents = detectIntents(q);
    const phrase = q.replace(/^["']|["']$/g, "").trim().toLowerCase();
    const limit = mods.limit || CFG.page;

    let candidates;
    let offset = 0;
    let note = null;

    if ((mods.more || mods.back) && lastResults.length) {
      candidates = lastResults;
      offset = mods.back ? Math.max(0, lastOffset - limit * 2) : lastOffset;
    } else if (!tk.hard.length && !tk.soft.length && !intents.length && !mods.free) {
      return say(`I'm not sure what you're after — try “free host that needs no credit card”, “AI image generator”, or type /help for everything I can do.`, [], { chips: helpChips() });
    } else {
      const run = (hard, soft) => {
        const scored = SITES.map((s) => ({ s, sc: scoreSite(s, hard, soft, intents, mods.free, phrase) })).filter((x) => x.sc > 0.5);
        scored.sort((a, b) => b.sc - a.sc || a.s.title.localeCompare(b.s.title));
        return scored.map((x) => x.s);
      };
      candidates = run(tk.hard, tk.soft);
      if (!candidates.length && tk.corrected.length) {
        // corrections were already applied in tokenize — nothing more to try;
        // surface what we tidied so the user sees the path we took
        note = null;
      }
      if (tk.corrected.length && candidates.length) {
        note = "tidied: " + tk.corrected.map(([a, b]) => `${a}→${b}`).join(", ");
      }
      if (!candidates.length) {
        const tagList = catalogStats().cats.slice(0, 6).map(([c]) => c.toLowerCase()).join(", ");
        const tidied = tk.corrected.length ? ` (even after fixing ${tk.corrected.map(([a, b]) => `“${a}”→“${b}”`).join(", ")})` : "";
        return say(`No strong matches for “${q}”${tidied}. Try looser words, name a category directly (${tagList}…), or ask me to “research” a specific site.`, [], { chips: helpChips() });
      }
      lastQuery = q;
    }

    const pick = candidates.slice(offset, offset + limit);
    lastResults = candidates;
    lastOffset = offset + pick.length;
    lastPicks = pick;

    if (!pick.length) {
      return say(mods.back || mods.more ? "That's everything I have for that." : "No more results.", [], { chips: searchChips([], mods) });
    }

    const intentLine = intents[0] && intents[0].it.say ? intents[0].it.say : `Best matches for “${q}”:`;
    const meta =
      `${offset + 1}–${offset + pick.length} of ${candidates.length.toLocaleString()} matches · ${N.toLocaleString()} entries in catalog` +
      (mods.free ? " · free-tier focus" : "");
    return say(intentLine + (mods.free ? " (free-tier focus)" : ""), pick, {
      research: mods.research || pick.length >= 3,
      autoResearch: mods.research,
      chips: searchChips(pick, mods),
      meta,
      corrected: note ? tk.corrected : [],
      note,
    });
  }

  function savedAnswer(saved) {
    const mine = SITES.filter((s) => saved.has(s.id));
    if (!mine.length) return say("You haven't saved any sites yet. Tap the bookmark on any card — I'll remember them here and can research them on request.", [], { chips: [{ label: "surprise me", q: "surprise me" }] });
    lastPicks = mine.slice(0, CFG.page);
    lastResults = mine;
    lastOffset = lastPicks.length;
    return say(`You've saved ${mine.length} site${mine.length > 1 ? "s" : ""} so far:`, lastPicks, {
      chips: [{ label: "clear saved", q: "clear saved" }, { label: "export my saved", q: "export my saved" }, { label: "/stats", q: "/stats" }],
      meta: `${mine.length} saved`,
    });
  }

  function randomAnswer(mods) {
    const pool = mods.free ? SITES.filter((s) => s.price === "Free") : SITES;
    if (!pool.length) return say("Nothing in that pool to sample.");
    const picks = sampleN(pool, 3);
    lastResults = picks;
    lastOffset = picks.length;
    lastPicks = picks;
    return say(`Feeling lucky — three random ${mods.free ? "free " : ""}picks from ${N.toLocaleString()} entries:`, picks, {
      chips: [{ label: "surprise me again", q: "surprise me" }, { label: "/stats", q: "/stats" }],
    });
  }

  function helpChips() {
    return [
      { label: "free hosting", q: "free hosting no credit card" },
      { label: "X vs Y", q: "GitHub vs GitLab" },
      { label: "surprise me", q: "surprise me" },
      { label: "/stats", q: "/stats" },
    ];
  }

  // ---------- UI ----------
  const ICON = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`;

  function faviconFor(url) {
    const u = safeUrl(url);
    return u ? `https://www.google.com/s2/favicons?domain=${new URL(u).hostname}&sz=64` : "";
  }

  function siteCard(site, delay, rank) {
    const price = site.price || "Freemium";
    const isSaved = savedSet().has(site.id);
    const rankBadge = rank
      ? `<span class="chat-rank" title="Say “save ${rank}”, “open ${rank}” or “research ${rank}”">${rank}</span>`
      : "";
    return `<div class="chat-site" style="animation-delay:${delay}ms">
      ${rankBadge}
      <img class="chat-site-icon" src="${esc(faviconFor(site.url))}" alt="" loading="lazy" />
      <div class="chat-site-info">
        <strong>${esc(site.title)}</strong>
        <span class="chat-site-meta">${esc(site.category)} · ${esc(price)}</span>
      </div>
      <div class="chat-site-actions">
        <button class="chat-card-save${isSaved ? " saved" : ""}" data-save="${esc(site.id)}" type="button">${isSaved ? "Saved" : "Save"}</button>
        <button class="chat-site-link" data-detail="${esc(site.id)}" type="button">Details →</button>
      </div>
      <div class="chat-site-live" data-live="${esc(site.id)}"></div>
    </div>`;
  }

  function compareHtml({ a, b }) {
    const row = (k, va, vb) => `<tr><th>${esc(k)}</th><td>${esc(va)}</td><td>${esc(vb)}</td></tr>`;
    return `<table class="chat-compare">
      <thead><tr><th></th><th>${esc(a.title)}</th><th>${esc(b.title)}</th></tr></thead>
      <tbody>
        ${row("Price", a.price || "Freemium", b.price || "Freemium")}
        ${row("Category", a.category, b.category)}
        ${row("About", a.description, b.description)}
        ${row("URL", a.url, b.url)}
      </tbody>
    </table>`;
  }

  function chipsHtml(chips) {
    if (!chips || !chips.length) return "";
    return `<div class="chat-chips">${chips
      .map((c) => `<button class="chat-chip" type="button" data-q="${esc(c.q || c.label)}">${esc(c.label)}</button>`)
      .join("")}</div>`;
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

    // Typewriter stream for bot paragraphs with a blinking caret; human-readable
    // pace (adaptive chunk so long answers stay under ~2s), instant when the
    // user prefers reduced motion.
    function streamText(el, text) {
      const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduce) {
        el.textContent = text;
        return Promise.resolve();
      }
      const parts = text.split(/(\s+)/);
      const chunk = Math.max(CFG.streamChunk, Math.ceil(parts.length / 70));
      let i = 0;
      el.classList.add("streaming");
      return new Promise((resolve) => {
        const tick = () => {
          let budget = chunk;
          while (budget-- > 0 && i < parts.length) {
            el.textContent += parts[i++];
          }
          log.scrollTop = log.scrollHeight;
          if (i < parts.length) setTimeout(tick, CFG.streamDelayMs);
          else {
            el.classList.remove("streaming");
            resolve();
          }
        };
        tick();
      });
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
      await sleep(300);
      s1();
      const res = answer(q);
      const s2 = w.step(res.sites.length ? `Ranking top ${Math.min(res.sites.length, 10)} matches…` : "Working…");
      await sleep(220);
      s2();
      w.remove();

      // Apply side effects requested by the answer (chat is the only caller)
      if (res.detail && window.openSiteDetail) {
        window.openSiteDetail(res.detail);
        setOpen(false);
      }
      if (Array.isArray(res.save) && window.saveSiteFromChat) res.save.forEach((id) => window.saveSiteFromChat(id));
      if (Array.isArray(res.unsave) && window.unsaveSiteFromChat) res.unsave.forEach((id) => window.unsaveSiteFromChat(id));
      if (res.clearSaved && window.clearSavedFromChat) window.clearSavedFromChat();
      if (Array.isArray(res.visit) && window.visitSiteFromChat) res.visit.forEach((id) => window.visitSiteFromChat(id));
      if (Array.isArray(res.copy) && window.copySiteFromChat) res.copy.forEach((id) => window.copySiteFromChat(id));
      if (res.export && window.exportSavedFromChat) window.exportSavedFromChat();
      if (res.filter && window.applyCategoryFromChat) window.applyCategoryFromChat(res.filter);

      const m = msgEl("bot", "");
      log.appendChild(m);
      trimLog();
      const p = document.createElement("p");
      m.appendChild(p);
      await streamText(p, res.text);

      if (res.note) {
        const n = document.createElement("div");
        n.className = "chat-note";
        n.textContent = res.note;
        m.appendChild(n);
      }
      if (res.compare) m.insertAdjacentHTML("beforeend", compareHtml(res.compare));
      if (res.comparePage) {
        m.insertAdjacentHTML(
          "beforeend",
          `<a class="chat-compare-link" href="compare.html?a=${encodeURIComponent(res.comparePage.a)}&amp;b=${encodeURIComponent(res.comparePage.b)}" target="_blank" rel="noopener">Open full comparison page →</a>`,
        );
      }
      if (res.sites.length) m.insertAdjacentHTML("beforeend", res.sites.map((s, i) => siteCard(s, i * 70, i + 1)).join(""));
      if (res.meta) {
        const meta = document.createElement("div");
        meta.className = "chat-meta";
        meta.textContent = res.meta;
        m.appendChild(meta);
      }
      if (res.sites.length && res.research) {
        m.insertAdjacentHTML(
          "beforeend",
          `<button class="chat-research" data-research="${esc(res.sites.map((s) => s.id).join(","))}" type="button">${ICON}<span>Research live details</span></button>`,
        );
      }
      if (res.chips && res.chips.length) m.insertAdjacentHTML("beforeend", chipsHtml(res.chips));
      log.scrollTop = log.scrollHeight;

      if (res.autoResearch) {
        const btn = m.querySelector(".chat-research");
        if (btn) doResearch(btn, res.sites.map((s) => s.id));
      }
    }

    log.addEventListener("click", async (e) => {
      const chip = e.target.closest(".chat-chip");
      if (chip) {
        input.value = chip.dataset.q || chip.textContent.trim();
        ask();
        return;
      }
      const saveBtn = e.target.closest("[data-save]");
      if (saveBtn) {
        const id = saveBtn.dataset.save;
        if (window.saveSiteFromChat) {
          await window.saveSiteFromChat(id);
          const nowSaved = !!window.SavedSet && window.SavedSet.has(id);
          saveBtn.classList.toggle("saved", nowSaved);
          saveBtn.textContent = nowSaved ? "Saved" : "Save";
        }
        return;
      }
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

    document.getElementById("chat-close")?.addEventListener("click", () => setOpen(false));

    // Esc closes the chat — unless a higher-priority overlay (cmdk / modal) is open
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !open) return;
      const cmdk = document.getElementById("cmdk");
      if (cmdk && !cmdk.hidden) return;
      const detail = document.getElementById("detail-modal");
      if (detail && !detail.hidden) return;
      setOpen(false);
    });

    toggleBtn.addEventListener("click", () => {
      setOpen(!open);
      if (open && !log.dataset.seeded) {
        log.dataset.seeded = "1";
        log.appendChild(
          msgEl(
            "bot",
            `<p>Hi! I'm the Ungated assistant — I search all ${N.toLocaleString()} entries locally, typos welcome. Ask for “a free host that needs no credit card”, “GitHub vs GitLab”, “alternatives to Figma”, say “save 2” or “open 1”, or tap a chip.</p>${chipsHtml([
              { label: "free hosting", q: "free hosting no credit card" },
              { label: "AI image tools", q: "AI image generator" },
              { label: "surprise me", q: "surprise me" },
              { label: "/help", q: "/help" },
            ])}`,
          ),
        );
      }
    });
    window.toggleUngatedChat = () => toggleBtn.click();

    send.addEventListener("click", ask);
    input.addEventListener("keydown", (e) => e.key === "Enter" && ask());
  }

  // Test hook: chat.test.js injects this to assert on the real answer() logic
  if (typeof __UNGATED_CHAT_TEST__ !== "undefined") {
    __UNGATED_CHAT_TEST__.api = { answer, parseMods, correctToken, catalogStats, tokenize };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}).catch((e) => console.error("[Ungated] chat init failed:", e));
