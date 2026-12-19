/*
 * UNGATED — floating bottom nav behavior. Loaded on EVERY page so the bottom
 * nav works identically site-wide. Plain links (Home/Search/API/About/Submit)
 * navigate natively; the two buttons delegate to page-level handlers when a
 * page has them (app.js exports toggleUngatedSaved, chat.js exports
 * toggleUngatedChat) and fall back to deep links otherwise.
 */
(function () {
  var fnav = document.getElementById("fnav");
  if (!fnav) return;
  fnav.addEventListener("click", function (e) {
    var item = e.target.closest(".fnav-item");
    if (!item || item.tagName === "A") return; // plain links navigate natively
    e.preventDefault();
    var kind = item.getAttribute("data-fnav");
    if (kind === "saved") {
      if (window.toggleUngatedSaved) window.toggleUngatedSaved();
      else location.href = "index.html?cat=Saved";
    } else if (kind === "ask") {
      if (window.toggleUngatedChat) window.toggleUngatedChat();
      else {
        var toggle = document.getElementById("chat-toggle");
        if (toggle) toggle.click();
      }
    }
  });
})();
