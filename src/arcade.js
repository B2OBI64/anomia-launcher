// ============================================================
// 2.0.8 : Mini-jeux (QUB3Z / GALAXOR) réservés aux abonnés Twitch + classement partagé
// L'accès est vérifié côté serveur (rôle abonné sur Discord) : le launcher ne fait que l'afficher.
// ============================================================
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const api = window.anomia;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NAMES = { qub3z: "QUB3Z", galaxor: "GALAXOR" };
  let boardGame = "qub3z", playing = null, boardOpen = false;
  const fmt = (n) => Number(n || 0).toLocaleString("fr-FR");

  function lock(which, msg) {
    const isBoard = which === "board";
    $(isBoard ? "arcade-board-main" : "arcade-main").classList.add("hidden");
    const l = $(isBoard ? "arcade-board-locked" : "arcade-locked");
    l.classList.remove("hidden");
    const p = l.querySelector("p"); if (p && msg) p.textContent = msg;
  }
  const NEED_DISCORD = "Connecte ton compte Discord (Paramètres) pour accéder aux mini-jeux.";
  // renvoie le corps si OK, null si accès refusé, undefined si injoignable
  async function call(which, action, game, score, level) {
    const r = await api.arcadeCall(action, game, score, level);
    if (r && r.status === 403) { lock(which); return null; }
    if (r && r.status === 401) { lock(which, NEED_DISCORD); return null; }
    return r && r.ok && r.body ? r.body : undefined;
  }
  function renderBoard(b) {
    $("arcade-board-game").textContent = NAMES[boardGame];
    $("arcade-mine").textContent = b.rank ? `Ton meilleur : ${fmt(b.mine)} pts · #${b.rank} sur ${b.total}` : "Pas encore de score — lance une partie !";
    const ol = $("arcade-list");
    ol.innerHTML = b.top && b.top.length
      ? b.top.map((e) => `<li class="${e.me ? "me" : ""}"><span class="r">${e.rank}</span><span class="n">${esc(e.name)}</span><span class="s">${fmt(e.score)}</span></li>`).join("")
      : '<li class="arcade-empty">Sois le premier au classement.</li>';
  }
  async function loadBoard() {
    $("arcade-mine").textContent = "Chargement du classement…";
    $("arcade-list").innerHTML = "";
    $("arcade-board-game").textContent = NAMES[boardGame];
    document.querySelectorAll(".arcade-game").forEach((b) => b.classList.toggle("active", b.dataset.game === boardGame));
    const b = await call("board", "scores", boardGame);
    if (b) renderBoard(b); else if (b === undefined) $("arcade-mine").textContent = "Classement injoignable pour le moment.";
  }

  // Onglet « Jeux »
  window.openArcade = async function () {
    $("arcade-locked").classList.add("hidden");
    $("arcade-main").classList.add("hidden");
    const b = await call("games", "scores", "qub3z");
    if (b) $("arcade-main").classList.remove("hidden");
    else if (b === undefined) lock("games", "Serveur injoignable pour le moment. Réessaie dans un instant.");
  };
  // Onglet « Classement » (catégorie dans la section Jeux)
  window.openArcadeBoard = async function () {
    boardOpen = true;
    $("arcade-board-locked").classList.add("hidden");
    $("arcade-board-main").classList.remove("hidden");
    await loadBoard();
  };

  // Plein écran dans le launcher : le jeu (800x640) prend le maximum de place en gardant ses proportions
  function fit() {
    const st = document.querySelector(".arcade-full-stage"), f = $("arcade-frame");
    if (!st || !f || !playing) return;
    const w = st.clientWidth - 16, h = st.clientHeight - 16;
    const k = Math.max(0.3, Math.min(w / 800, h / 640));
    f.style.width = Math.floor(800 * k) + "px"; f.style.height = Math.floor(640 * k) + "px";
  }
  window.addEventListener("resize", fit);
  function play(game) {
    playing = game;
    const full = $("arcade-full");
    full.style.top = (($("titlebar") || {}).offsetHeight || 40) + "px";
    $("arcade-full-title").textContent = NAMES[game];
    $("arcade-full-score").textContent = "Entrée pour rejouer · Échap pour quitter";
    full.classList.remove("hidden");
    fit();
    const f = $("arcade-frame");
    f.onload = () => { try { f.contentWindow.postMessage({ a: "start" }, "*"); f.focus(); f.contentWindow.focus(); } catch (e) { /* ignore */ } };
    f.src = `arcade/${game}.html?mode=game&res=launcher`;
  }
  window.quitArcade = function () {
    if (!playing) return;
    playing = null;
    $("arcade-full").classList.add("hidden");
    $("arcade-frame").src = "about:blank"; // coupe le jeu et la musique
  };
  document.addEventListener("click", (e) => {
    const pl = e.target.closest && e.target.closest(".arcade-play");
    if (pl) { play(pl.dataset.game); return; }
    const g = e.target.closest && e.target.closest(".arcade-game");
    if (g && g.dataset.game !== boardGame) { boardGame = g.dataset.game; loadBoard(); }
    if (e.target.closest && e.target.closest("#arcade-quit")) window.quitArcade();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && playing) window.quitArcade(); });
  window.addEventListener("message", async (ev) => {
    const f = $("arcade-frame");
    const d = ev.data || {};
    if (f && playing && ev.source === f.contentWindow && d.a === "arcadeQuit") { window.quitArcade(); return; }
    if (!f || !playing || ev.source !== f.contentWindow || d.a !== "arcadeScore" || d.game !== playing) return;
    const score = Math.floor(Number(d.score) || 0);
    if (score <= 0) return;
    const el = $("arcade-full-score");
    el.textContent = "Envoi du score…";
    const r = await api.arcadeCall("submit", playing, score, d.level);
    if (r && r.ok && r.body) el.textContent = `${fmt(score)} pts · #${r.body.rank} au classement${r.body.saved ? " · Nouveau record !" : ""} · Entrée pour rejouer`;
    else el.textContent = r && r.status === 429 ? "Score non envoyé (trop rapide)." : "Score non envoyé (serveur injoignable).";
  });
})();
