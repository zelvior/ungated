/* Ungated — standalone comparison page (compare.html).
 * Reads ?a=<id|slug|title>&b=<id|slug|title>, renders two cards + a diff table,
 * keeps the URL in sync so the matchup is shareable. Zero dependencies; only
 * needs window.SITES (load-data.js) — no app.js/chat.js/db.js on this page. */
(function () {
  "use strict";

  var PRICE_RANK = { Free: 3, Freemium: 2, Paid: 1 };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function tagsOf(site) {
    if (Array.isArray(site.tags)) return site.tags;
    return String(site.tags || "")
      .split(/[,\s]+/)
      .filter(Boolean);
  }

  function find(SITES, ref) {
    if (!ref) return null;
    var r = String(ref).trim().toLowerCase();
    if (!r) return null;
    return (
      SITES.find(function (s) { return s.id === r; }) ||
      SITES.find(function (s) { return s.slug === r; }) ||
      SITES.find(function (s) { return String(s.title || "").toLowerCase() === r; }) ||
      SITES.find(function (s) { return String(s.title || "").toLowerCase().replace(/\s+/g, "-") === r; }) ||
      SITES.find(function (s) { return String(s.title || "").toLowerCase().indexOf(r) !== -1; }) ||
      null
    );
  }

  function toast(msg) {
    var host = document.getElementById("toasts");
    if (!host) return;
    var el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = '<span class="toast-msg">' + esc(msg) + "</span>";
    host.appendChild(el);
    setTimeout(function () { el.remove(); }, 3200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch (e) {
      return false;
    }
  }

  function cardHtml(site) {
    if (!site) return '<p class="cmp-empty">Pick a tool above.</p>';
    var tags = tagsOf(site)
      .slice(0, 8)
      .map(function (t) { return '<span class="detail-tag">' + esc(t) + "</span>"; })
      .join("");
    return (
      '<div class="detail-head">' +
      "<div>" +
      '<h2 class="detail-title">' + esc(site.title) + "</h2>" +
      '<div class="detail-tags"><span class="card-tag">' + esc(site.category) + '</span><span class="card-price price-' +
      esc(String(site.price || "Freemium").toLowerCase()) + '">' + esc(site.price || "Freemium") + "</span>" + tags + "</div>" +
      "</div></div>" +
      '<p class="detail-desc">' + esc(site.description || "No description.") + "</p>" +
      '<p class="detail-url">' + esc(site.url) + "</p>" +
      '<div class="detail-actions">' +
      '<a class="btn btn-primary" href="' + esc(site.url) + '" target="_blank" rel="noopener">Visit site</a>' +
      '<a class="btn btn-ghost" href="index.html#tool-' + esc(site.id) + '">Open in catalog</a>' +
      "</div>"
    );
  }

  function row(label, aVal, bVal, winner) {
    var cls = winner === "a" ? ' class="cmp-win"' : winner === "b" ? ' class="cmp-win cmp-win-b"' : "";
    return (
      "<tr><th scope=\"row\">" + esc(label) + "</th>" +
      "<td" + cls + ">" + aVal + "</td>" +
      "<td" + (winner === "b" ? ' class="cmp-win"' : "") + ">" + bVal + "</td></tr>"
    );
  }

  function render(SITES) {
    var params = new URLSearchParams(location.search);
    var a = find(SITES, params.get("a"));
    var b = find(SITES, params.get("b"));

    // Sensible defaults so an empty /compare still shows something useful.
    if (!a && !b) {
      var byStars = SITES.slice().sort(function (x, y) { return (y.stars || 0) - (x.stars || 0); });
      a = a || byStars[0];
      b = b || byStars[1];
    }

    var err = document.getElementById("cmp-error");
    var missing = (params.get("a") && !a) || (params.get("b") && !b);
    err.hidden = !missing;
    if (missing) err.textContent = "One of those tools wasn't in the catalog — showing the top-starred matchup instead.";

    document.getElementById("cmp-a").innerHTML = cardHtml(a);
    document.getElementById("cmp-b").innerHTML = cardHtml(b);

    // Diff table with simple winners (Free > Freemium > Paid; more stars wins).
    var priceWin =
      !a || !b ? null : (PRICE_RANK[a.price] || 2) > (PRICE_RANK[b.price] || 2) ? "a" : (PRICE_RANK[b.price] || 2) > (PRICE_RANK[a.price] || 2) ? "b" : null;
    var starWin = !a || !b ? null : (a.stars || 0) > (b.stars || 0) ? "a" : (b.stars || 0) > (a.stars || 0) ? "b" : null;
    var table = document.getElementById("cmp-table");
    table.innerHTML =
      "<thead><tr><th></th><th>" + esc(a ? a.title : "—") + "</th><th>" + esc(b ? b.title : "—") + "</th></tr></thead>" +
      "<tbody>" +
      row("Category", esc(a ? a.category : "—"), esc(b ? b.category : "—")) +
      row("Price", esc(a ? a.price || "Freemium" : "—"), esc(b ? b.price || "Freemium" : "—"), priceWin) +
      row("Stars", a && a.stars ? "★ " + esc(a.stars) : "—", b && b.stars ? "★ " + esc(b.stars) : "—", starWin) +
      row("Tags", esc(tagsOf(a || {}).join(", ") || "—"), esc(tagsOf(b || {}).join(", ") || "—")) +
      row("Description", esc((a && a.description) || "—"), esc((b && b.description) || "—")) +
      row("URL", a ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(a.url) + "</a>" : "—", b ? '<a href="' + esc(b.url) + '" target="_blank" rel="noopener">' + esc(b.url) + "</a>" : "—") +
      "</tbody>";

    // Keep selects in sync with the rendered matchup.
    var selA = document.getElementById("cmp-pick-a");
    var selB = document.getElementById("cmp-pick-b");
    if (selA.options.length === 0) {
      var opts = SITES.slice()
        .sort(function (x, y) { return String(x.title).localeCompare(String(y.title)); })
        .map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.title) + " — " + esc(s.category) + "</option>"; })
        .join("");
      selA.innerHTML = opts;
      selB.innerHTML = opts;
    }
    if (a) selA.value = a.id;
    if (b) selB.value = b.id;

    // Sync URL without reloading.
    try {
      var next = new URLSearchParams();
      if (a) next.set("a", a.id);
      if (b) next.set("b", b.id);
      history.replaceState(null, "", location.pathname + "?" + next.toString());
    } catch (e) { /* history may be sandboxed */ }
  }

  function boot() {
    if (window.SITES && window.SITES.length) {
      render(window.SITES);
      wire();
      return;
    }
    var tries = 0;
    var timer = setInterval(function () {
      if (window.SITES && window.SITES.length) {
        clearInterval(timer);
        render(window.SITES);
        wire();
      } else if (++tries > 240) {
        clearInterval(timer);
        var err = document.getElementById("cmp-error");
        err.hidden = false;
        err.textContent = "Couldn't load the catalog — refresh the page.";
      }
    }, 50);
  }

  var wired = false;
  function wire() {
    if (wired) return;
    wired = true;
    function refocus() {
      var SITES = window.SITES;
      var params = new URLSearchParams(location.search);
      var a = find(SITES, params.get("a"));
      var b = find(SITES, params.get("b"));
      render(SITES);
      return { a: a, b: b };
    }
    document.getElementById("cmp-pick-a").addEventListener("change", function () {
      var params = new URLSearchParams(location.search);
      params.set("a", this.value);
      try { history.replaceState(null, "", location.pathname + "?" + params.toString()); } catch (e) {}
      render(window.SITES);
    });
    document.getElementById("cmp-pick-b").addEventListener("change", function () {
      var params = new URLSearchParams(location.search);
      params.set("b", this.value);
      try { history.replaceState(null, "", location.pathname + "?" + params.toString()); } catch (e) {}
      render(window.SITES);
    });
    document.getElementById("cmp-swap").addEventListener("click", function () {
      var params = new URLSearchParams(location.search);
      var a = params.get("a");
      var b = params.get("b");
      if (a) params.set("b", a);
      if (b) params.set("a", b);
      try { history.replaceState(null, "", location.pathname + "?" + params.toString()); } catch (e) {}
      render(window.SITES);
    });
    document.getElementById("cmp-copy").addEventListener("click", function () {
      var url = location.origin + location.pathname + location.search;
      copyText(url).then(function (ok) {
        toast(ok ? "Comparison link copied — share it anywhere" : "Copy failed — " + url);
      });
    });
    void refocus;
  }

  boot();
})();
