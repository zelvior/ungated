// UNGATED — Multi-source data loader
// Loads multiple data files, merges them, exposes global SITES array.
// If any file fails, others still load. Errors logged to console.

(function () {
  const dataFiles = [
    { src: "data-core.min.js",    global: "SITES_CORE" },
    { src: "data-github.min.js",  global: "SITES_GITHUB" },
    { src: "data-agentic.min.js", global: "SITES_AGENTIC" },
  ];

  let mergedSites = [];
  let loadedCount = 0;
  let failedCount = 0;
  const callbacks = [];

  function loadScript(src) {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = src + "?v=" + Date.now();
      script.onload = () => resolve({ ok: true, src });
      script.onerror = () => resolve({ ok: false, src });
      document.head.appendChild(script);
    });
  }

  window.onSitesLoaded = [];

  function notifyCallbacks(sites) {
    window.onSitesLoaded.forEach(cb => cb(sites));
    window.onSitesLoaded = [];
  };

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
    const unique = mergedSites.filter(s => {
      if (seen.has(s.url)) return false;
      seen.add(s.url);
      return true;
    });

    window.SITES = unique;
    console.log("[Ungated] Total merged:", unique.length, "(loaded:", loadedCount, "failed:", failedCount + ")");

    // Trigger all waiting callbacks
    notifyCallbacks(unique);
  }

  // Start loading immediately
  loadAll();
})();