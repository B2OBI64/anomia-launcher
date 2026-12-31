// ============================================================
// 2.1.0 : Kannibal Hôtel (mini monde multijoueur façon Habbo, jouable uniquement dans le launcher)
// Le jeu vit dans src/hotel/ et tourne dans un iframe plein écran (même principe que les mini-jeux).
// Ce fichier fait le lien : ouverture, données du compte (succès, easter eggs, couleurs) et appels serveur.
// ============================================================
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const api = window.anomia;
  let opened = false;

  // Succès du compte (Anomia + launcher), easter eggs trouvés, pseudo et couleurs du thème actif
  async function collect() {
    const out = { a: "init", remote: true, dev: false, achievements: {}, eggs: {}, user: {}, vars: {}, themes: null };
    try { const r = await api.getAchievements(); if (r && r.achievements) out.achievements = r.achievements; } catch (e) { /* ignore */ }
    // Succès KannibAventure (heures de jeu, progrès) : ils servent aussi à débloquer du mobilier
    try { const k = await api.getKbAchSelf(); if (k && k.unlocked) Object.keys(k.unlocked).forEach((key) => { if (k.unlocked[key]) out.achievements[key] = true; }); } catch (e) { /* ignore */ }
    try { if (window.__launcherThemes) out.themes = window.__launcherThemes(); } catch (e) { /* ignore */ }
    try { const s = await api.getLauncherAchState(); if (s && s.eggs) out.eggs = s.eggs; } catch (e) { /* ignore */ }
    try { const p = await api.getDiscordProfile(); if (p) out.user = { name: p.username || "Joueur", id: p.id };
    try { out.user.admin = Boolean(window.isHotelAdmin && window.isHotelAdmin()); } catch (e) { /* ignore */ } } catch (e) { /* ignore */ }
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    out.vars = { violet: v("--violet") || "", bg: v("--bg") || "", panel: v("--bg-elevated") || "" };
    if (!out.vars.violet) delete out.vars.violet;
    if (!out.vars.bg) delete out.vars.bg;
    if (!out.vars.panel) delete out.vars.panel;
    return out;
  }

  // Débloque un succès du launcher puis renvoie les nouveaux déblocages au jeu (récompenses en pièces)
  async function unlockAndSync(key) {
    if (!window.launcherAch) return;
    try { await window.launcherAch.unlock(key); } catch (e) { return; }
    const f = $("hotel-frame");
    if (!opened || !f || !f.contentWindow) return;
    const d = await collect();
    f.contentWindow.postMessage({ a: "unlocks", achievements: d.achievements, eggs: d.eggs, themes: d.themes }, "*");
  }

  function open() {
    const full = $("hotel-full");
    full.style.top = (($("titlebar") || {}).offsetHeight || 40) + "px";
    full.classList.remove("hidden");
    opened = true;
    const f = $("hotel-frame");
    f.src = "hotel/hotel.html";
    unlockAndSync("hotelWelcome");
    f.onload = () => { try { f.focus(); f.contentWindow.focus(); } catch (e) { /* ignore */ } };
  }
  window.quitHotel = function () {
    if (!opened) return;
    opened = false;
    $("hotel-full").classList.add("hidden");
    $("hotel-frame").src = "about:blank"; // coupe le jeu
  };

  // Gain de pièces : seulement si le launcher est visible et au premier plan, et si aucun jeu n'est lancé
  let busy = false, busyAt = 0;
  setInterval(async () => {
    const f = $("hotel-frame");
    if (!opened || !f || !f.contentWindow) return;
    try {
      if (Date.now() - busyAt > 30000) { busyAt = Date.now(); const b = await api.hotelBusy(); busy = Boolean(b && b.busy); }
    } catch (e) { /* ignore */ }
    const visible = !document.hidden && !document.documentElement.classList.contains("is-hidden") && document.hasFocus();
    f.contentWindow.postMessage({ a: "presence", active: visible && !busy, dt: 5 }, "*");
  }, 5000);

  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("#hotel-enter")) open();
    if (e.target.closest && e.target.closest("#hotel-quit")) window.quitHotel();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && opened && document.activeElement !== $("hotel-frame")) window.quitHotel(); });

  window.addEventListener("message", async (ev) => {
    const f = $("hotel-frame");
    if (!f || !opened || ev.source !== f.contentWindow) return;
    const d = ev.data || {};
    if (d.a === "hotelQuit") { window.quitHotel(); return; }
    // Succès du launcher liés à l'hôtel (seules les clés « hotel… » sont acceptées)
    if (d.a === "hotelAch") { if (/^hotel[A-Za-z]+$/.test(String(d.key)) && window.launcherAch) unlockAndSync(String(d.key)); return; }
    if (d.a === "hotelReady") { f.contentWindow.postMessage(await collect(), "*"); return; }
    if (d.a === "hotelCall") {
      let r;
      try { r = await api.hotelCall(d.action, d.payload); } catch (e) { r = { ok: false, status: 0 }; }
      f.contentWindow.postMessage(Object.assign({ a: "hotelResult", id: d.id }, r || { ok: false, status: 0 }), "*");
    }
  });

  // Un succès ou un easter egg vient d'être débloqué pendant que l'hôtel est ouvert : on prévient le jeu
  if (api.onLauncherAch) api.onLauncherAch(async () => {
    const f = $("hotel-frame");
    if (!opened || !f) return;
    const d = await collect();
    f.contentWindow.postMessage({ a: "unlocks", achievements: d.achievements, eggs: d.eggs, themes: d.themes }, "*");
  });
  // Un thème vient d'être débloqué ou changé : on met à jour les styles d'appartement
  document.addEventListener("launcher-theme", async () => {
    const f = $("hotel-frame");
    if (!opened || !f) return;
    const d = await collect();
    f.contentWindow.postMessage({ a: "unlocks", achievements: d.achievements, eggs: d.eggs, themes: d.themes }, "*");
  });
})();
