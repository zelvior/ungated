// UNGATED — Multi-source data loader
// Loads the three split data files in parallel, merges them, exposes window.SITES.
// If any file fails, the others still load. Callbacks are always notified — even on
// total failure (empty array) — so the UI can show an error instead of hanging.

(function () {
  const dataFiles = [
    { src: "data-core.min.js",    global: "SITES_CORE" },
    { src: "data-github.min.js",  global: "SITES_GITHUB" },
    { src: "data-agentic.min.js", global: "SITES_AGENTIC" },
  ];

  // Deliberately NO cache-busting query string: browsers revalidate via
  // etag/304 (Vercel sends cache-control: must-revalidate), so repeat visits
  // don't re-download ~1.2 MB, and data changes still appear on the next load.
  // Appending Date.now() here used to force a full download on every visit.

  let mergedSites = [];
  let loadedCount = 0;
  let failedCount = 0;

  window.onSitesLoaded = window.onSitesLoaded || [];

  function loadScript(src) {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve({ ok: true, src });
      script.onerror = () => resolve({ ok: false, src });
      document.head.appendChild(script);
    });
  }

  function notifyCallbacks(sites) {
    window.onSitesLoaded.forEach((cb) => cb(sites));
    window.onSitesLoaded = [];
  }

  async function loadAll() {
    const results = await Promise.all(dataFiles.map((f) => loadScript(f.src)));

    for (let i = 0; i < results.length; i++) {
      const { ok, src } = results[i];
      const global = dataFiles[i].global;
      if (ok && window[global] && Array.isArray(window[global])) {
        mergedSites.push(...window[global]);
        loadedCount++;
        console.log("[Ungated] Loaded:", src, "(" + window[global].length + " sites)");
      } else {
        failedCount++;
        console.warn("[Ungated] Failed to load:", src);
      }
    }

    // Deduplicate by URL
    const seen = new Set();
    const unique = mergedSites.filter((s) => {
      if (seen.has(s.url)) return false;
      seen.add(s.url);
      return true;
    });

    window.SITES = unique;
    console.log("[Ungated] Total merged:", unique.length, "(loaded:", loadedCount, "failed:", failedCount + ")");

    // Trigger all waiting callbacks (even when unique.length === 0 — the UI
    // renders an error state instead of an infinite skeleton)
    notifyCallbacks(unique);
  }

  // Start loading immediately
  loadAll();
})();
