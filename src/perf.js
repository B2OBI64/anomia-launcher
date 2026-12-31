// 2.1.0 : applique l'apparence tout de suite (avant le premier affichage) pour éviter un flash.
try { document.documentElement.setAttribute("data-ui", localStorage.getItem("uiStyle") === "classic" ? "classic" : "nocturne"); } catch (e) { document.documentElement.setAttribute("data-ui", "nocturne"); }
try { document.documentElement.setAttribute("data-btnshape", localStorage.getItem("btnShapeEff") || "classic"); } catch (e) { document.documentElement.setAttribute("data-btnshape", "classic"); }
// Économie de ressources (2.0.9 : aussi les minuteurs d'1 s, et les animations CSS sont suspendues) : les actualisations périodiques sont suspendues quand la fenêtre est réduite ou cachée,
// puis une actualisation unique est faite au retour.
(function () {
  const si = window.setInterval.bind(window);
  window.setInterval = function (fn, ms) {
    const rest = Array.prototype.slice.call(arguments, 2);
    if (typeof fn !== "function" || !(ms >= 1000)) return si.apply(null, arguments);
    return si(function () { if (!document.hidden) return fn.apply(this, arguments); }, ms, ...rest);
  };
  let hiddenAt = 0;
  document.addEventListener("visibilitychange", function () {
    document.documentElement.classList.toggle("is-hidden", document.hidden);
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 30000) {
      try { if (typeof refreshStatus === "function") refreshStatus(); } catch (e) { /* ignore */ }
      try { if (typeof refreshPlaytime === "function") refreshPlaytime(); } catch (e) { /* ignore */ }
    }
  });
})();

// (2.0.9) Les images ajoutées après coup (actus, médias, clips, avatars…) se chargent seulement quand elles deviennent visibles.
(function () {
  function tune(img) {
    if (!img || img.tagName !== "IMG") return;
    if (!img.hasAttribute("decoding")) img.decoding = "async";
    if (!img.hasAttribute("loading") && !/^data:/.test(img.getAttribute("src") || "")) img.loading = "lazy";
  }
  new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1) return;
        if (n.tagName === "IMG") tune(n); else if (n.querySelectorAll) n.querySelectorAll("img").forEach(tune);
      });
    });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
