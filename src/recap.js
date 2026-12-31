// 2.1.0 — Récap annuel « Ton année Kannibal » : animation avec le logo du launcher, puis une image à partager.
(function () {
  const $ = (id) => document.getElementById(id);
  const YEAR = new Date().getFullYear();
  const HIDDEN_THEMES = ["gold", "matrix", "anomia", "cubic", "noel", "ggpadur", "vice"]; // les thèmes cachés (voir features.js)
  const SLIDE_MS = 4600;
  let data = null, slides = [], idx = 0, timer = null, tick = null, demoMode = false;

  const hoursOf = (s) => { const h = (Number(s) || 0) / 3600; return h >= 10 ? Math.round(h) : Math.round(h * 10) / 10; };
  const fmtDate = (ts) => new Date(ts * 1000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  async function collect(demo) {
    if (demo) {
      return { demo: true, name: "Joueur exemple", since: Math.floor(Date.now() / 1000) - 211 * 86400, anomiaSec: 142 * 3600, kbSec: 61 * 3600,
        arcade: { qub3z: { score: 48250, rank: 3 }, galaxor: { score: 126400, rank: 1 } }, polls: 9, themes: ["gold", "matrix", "noel", "vice"] };
    }
    let r = { ok: false, since: 0, anomiaSec: 0, kbSec: 0, arcade: {}, polls: 0 };
    try { r = (await window.anomia.getRecap()) || r; } catch { /* hors ligne */ }
    let have = [];
    try { const t = window.__launcherThemes && window.__launcherThemes(); have = ((t && t.unlocked) || []).filter((x) => HIDDEN_THEMES.includes(x)); } catch { /* ignore */ }
    const dp = typeof discordProfile !== "undefined" ? discordProfile : null;
    return Object.assign({ name: (dp && (dp.globalName || dp.username || dp.name)) || "Joueur", themes: have }, r);
  }

  function buildSlides(d) {
    const total = (d.anomiaSec || 0) + (d.kbSec || 0);
    const days = d.since ? Math.max(1, Math.floor((Date.now() / 1000 - d.since) / 86400)) : 0;
    const q = d.arcade && d.arcade.qub3z, g = d.arcade && d.arcade.galaxor;
    const demoTag = d.demo ? '<small class="recap-demo">DONNÉES D\'EXEMPLE</small>' : "";
    const S = [];
    S.push(`<div class="recap-logo"><i></i><i></i><img src="../assets/launcher-logo.png" alt=""></div><h1>Ton année ${YEAR}</h1><p>Kannibal Launcher</p>${demoTag}`);
    S.push(d.since
      ? `<span class="recap-k">Compte lié</span><h2>Depuis le<br><b>${esc(fmtDate(d.since))}</b></h2><p><b data-count="${days}">0</b> jours avec nous</p>`
      : `<span class="recap-k">Bienvenue</span><h2>Ton aventure<br><b>commence ici</b></h2><p>Connecte ton compte Discord pour garder tes stats.</p>`);
    S.push(`<span class="recap-k">Heures de jeu</span><h2><b data-count="${hoursOf(total)}" data-dec="${hoursOf(total) < 10 ? 1 : 0}">0</b> h</h2><p>Anomia RP : ${hoursOf(d.anomiaSec)} h · KannibAventure : ${hoursOf(d.kbSec)} h</p>`);
    S.push(`<span class="recap-k">Mini-jeux</span><div class="recap-duo"><div><em>QUB3Z</em><b data-count="${q ? q.score : 0}">0</b><small>${q ? "Rang #" + q.rank : "Pas encore joué"}</small></div><div><em>GALAXOR</em><b data-count="${g ? g.score : 0}">0</b><small>${g ? "Rang #" + g.rank : "Pas encore joué"}</small></div></div>`);
    S.push(`<span class="recap-k">Sondages</span><h2><b data-count="${d.polls || 0}">0</b></h2><p>sondage${d.polls > 1 ? "s" : ""} auquel${d.polls > 1 ? "s" : ""} tu as répondu</p>`);
    const n = (d.themes || []).length;
    S.push(`<span class="recap-k">Thèmes cachés</span><h2><b data-count="${n}">0</b> / ${HIDDEN_THEMES.length}</h2><div class="recap-dots">${HIDDEN_THEMES.map((t) => `<i class="${(d.themes || []).includes(t) ? "on" : ""}"></i>`).join("")}</div><p>${n >= HIDDEN_THEMES.length ? "Collectionneur : tu les as tous trouvés !" : "Il en reste à découvrir…"}</p>`);
    return S;
  }

  function countUp(root) {
    root.querySelectorAll("[data-count]").forEach((el) => {
      const end = Number(el.dataset.count) || 0, dec = Number(el.dataset.dec) || 0, t0 = performance.now(), dur = 1300;
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3), v = end * e;
        el.textContent = (dec ? v.toFixed(dec) : Math.round(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  function show(i) {
    clearTimeout(timer);
    idx = i;
    if (i >= slides.length) { finalView(); return; }
    $("recap-final").classList.add("hidden");
    $("recap-stage").classList.remove("hidden");
    document.querySelector(".recap-nav").classList.remove("hidden");
    $("recap-bar-i").style.transition = "none"; $("recap-bar-i").style.width = "0";
    const st = $("recap-stage");
    st.innerHTML = `<div class="recap-slide">${slides[i]}</div>`;
    countUp(st);
    requestAnimationFrame(() => { $("recap-bar-i").style.transition = `width ${i === 0 ? 3400 : SLIDE_MS}ms linear`; $("recap-bar-i").style.width = "100%"; });
    timer = setTimeout(() => show(i + 1), i === 0 ? 3400 : SLIDE_MS);
  }

  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  async function drawFinal(d) {
    const c = $("recap-canvas"), ctx = c.getContext("2d"), W = c.width, H = c.height;
    const accent = (getComputedStyle(document.documentElement).getPropertyValue("--teal") || "#8b5cf6").trim() || "#8b5cf6";
    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#0b0714"); bg.addColorStop(1, "#1b1033");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const gl = ctx.createRadialGradient(W * 0.8, 0, 10, W * 0.8, 0, 700); gl.addColorStop(0, accent + "66"); gl.addColorStop(1, "transparent");
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = accent; ctx.lineWidth = 5; rr(ctx, 18, 18, W - 36, H - 36, 30); ctx.stroke();
    // logo + titre
    const logo = await loadImageSafe("../assets/launcher-logo.png");
    if (logo) ctx.drawImage(logo, W - 190, 60, 110, 110);
    ctx.fillStyle = "#fff"; ctx.textBaseline = "alphabetic";
    ctx.font = "800 76px Rajdhani, Arial, sans-serif"; ctx.fillText("MON ANNÉE " + YEAR, 70, 130);
    ctx.fillStyle = accent; ctx.font = "600 30px Arial, sans-serif"; ctx.fillText("KANNIBAL LAUNCHER", 74, 175);
    // avatar + nom
    const dp = typeof discordProfile !== "undefined" ? discordProfile : null;
    const url = !d.demo && !(typeof streamerMode !== "undefined" && streamerMode) && dp && dp.avatar ? dp.avatar.replace("size=64", "size=256") : null;
    const av = (url && (await loadImageSafe(url))) || (await loadImageSafe("../assets/logo.png"));
    const ax = 70, ay = 240, ar = 110;
    ctx.save(); ctx.beginPath(); ctx.arc(ax + ar, ay + ar, ar, 0, Math.PI * 2); ctx.clip();
    if (av) ctx.drawImage(av, ax, ay, ar * 2, ar * 2); ctx.restore();
    ctx.strokeStyle = accent; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(ax + ar, ay + ar, ar + 3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = "700 64px Arial, sans-serif";
    let nm = String(d.name || "Joueur"); while (nm.length > 1 && ctx.measureText(nm).width > W - 420) nm = nm.slice(0, -1);
    ctx.fillText(nm, 330, 300);
    ctx.fillStyle = "#b9aedc"; ctx.font = "400 32px Arial, sans-serif";
    ctx.fillText(d.since ? "Membre depuis le " + fmtDate(d.since) : "Nouveau dans l'aventure", 332, 355);
    // 4 tuiles
    const total = (d.anomiaSec || 0) + (d.kbSec || 0);
    const q = d.arcade && d.arcade.qub3z, g = d.arcade && d.arcade.galaxor;
    const tiles = [
      { t: "HEURES DE JEU", v: hoursOf(total) + " h", s: "Anomia " + hoursOf(d.anomiaSec) + " h · Kannib. " + hoursOf(d.kbSec) + " h" },
      { t: "MINI-JEUX", v: (q || g) ? Math.max(q ? q.score : 0, g ? g.score : 0).toLocaleString("fr-FR") : "—", s: "QUB3Z " + (q ? "#" + q.rank : "–") + " · GALAXOR " + (g ? "#" + g.rank : "–") },
      { t: "SONDAGES RÉPONDUS", v: String(d.polls || 0), s: "Ta voix compte" },
      { t: "THÈMES CACHÉS", v: (d.themes || []).length + " / " + HIDDEN_THEMES.length, s: (d.themes || []).length >= HIDDEN_THEMES.length ? "Collectionneur !" : "Il en reste à trouver" }
    ];
    const gx = 70, gy = 560, gw = (W - 140 - 30) / 2, gh = 330;
    tiles.forEach((t, i) => {
      const x = gx + (i % 2) * (gw + 30), y = gy + Math.floor(i / 2) * (gh + 30);
      ctx.fillStyle = "rgba(255,255,255,.06)"; rr(ctx, x, y, gw, gh, 26); ctx.fill();
      ctx.strokeStyle = accent + "88"; ctx.lineWidth = 3; rr(ctx, x, y, gw, gh, 26); ctx.stroke();
      ctx.fillStyle = accent; ctx.font = "700 28px Arial, sans-serif"; ctx.fillText(t.t, x + 32, y + 62);
      ctx.fillStyle = "#fff"; ctx.font = "800 88px Rajdhani, Arial, sans-serif";
      let v = t.v; while (v.length > 1 && ctx.measureText(v).width > gw - 64) v = v.slice(0, -1);
      ctx.fillText(v, x + 32, y + 175);
      ctx.fillStyle = "#b9aedc"; ctx.font = "400 25px Arial, sans-serif";
      let s = t.s; while (s.length > 1 && ctx.measureText(s).width > gw - 64) s = s.slice(0, -1);
      ctx.fillText(s, x + 32, y + 250);
    });
    ctx.fillStyle = "#8f84b8"; ctx.font = "400 28px Arial, sans-serif"; ctx.textAlign = "center";
    ctx.fillText(d.demo ? "Données d'exemple" : "Récap " + YEAR + " · Kannibal Launcher", W / 2, H - 52); ctx.textAlign = "left";
  }

  async function finalView() {
    clearTimeout(timer);
    $("recap-stage").classList.add("hidden");
    document.querySelector(".recap-nav").classList.add("hidden");
    $("recap-bar-i").style.transition = "none"; $("recap-bar-i").style.width = "100%";
    $("recap-final").classList.remove("hidden");
    $("recap-msg").textContent = "";
    try { await drawFinal(data); } catch (e) { $("recap-msg").textContent = "Image indisponible."; }
  }

  async function open(opts) {
    demoMode = !!(opts && opts.demo);
    const ov = $("recap-overlay");
    ov.classList.remove("hidden");
    $("recap-stage").innerHTML = '<div class="recap-slide"><div class="recap-logo"><i></i><i></i><img src="../assets/launcher-logo.png" alt=""></div><p>Préparation de ton récap…</p></div>';
    data = await collect(demoMode);
    slides = buildSlides(data);
    show(0);
  }
  function close() { clearTimeout(timer); $("recap-overlay").classList.add("hidden"); }

  document.addEventListener("DOMContentLoaded", () => {});
  $("btn-recap") && $("btn-recap").addEventListener("click", () => open());
  $("recap-close").addEventListener("click", close);
  $("recap-next").addEventListener("click", () => show(idx + 1));
  $("recap-skip").addEventListener("click", () => show(slides.length));
  $("recap-replay").addEventListener("click", () => show(0));
  $("recap-stage").addEventListener("click", () => show(idx + 1));
  document.addEventListener("keydown", (e) => {
    if ($("recap-overlay").classList.contains("hidden")) return;
    if (e.key === "Escape") close(); else if (e.key === "ArrowRight" || e.key === " ") show(idx + 1);
  });
  $("recap-copy").addEventListener("click", async () => {
    try { const blob = await new Promise((r) => $("recap-canvas").toBlob(r, "image/png")); await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); $("recap-msg").textContent = "Image copiée : colle-la dans Discord (Ctrl+V)."; }
    catch { $("recap-msg").textContent = "Copie impossible, utilise « Enregistrer en PNG »."; }
  });
  $("recap-save").addEventListener("click", async () => {
    try { const r = await window.anomia.saveImage($("recap-canvas").toDataURL("image/png"), "mon-annee-" + YEAR + ".png"); $("recap-msg").textContent = r && r.ok ? "Image enregistrée." : (r && r.canceled ? "" : "Échec de l'enregistrement."); }
    catch { $("recap-msg").textContent = "Échec de l'enregistrement (image bloquée ?)."; }
  });
  window.openRecap = open;
})();
