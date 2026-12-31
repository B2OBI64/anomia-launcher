// ============================================================
// B2 Launcher 1.7.0 : fonctionnalités additionnelles
// (chargé après renderer.js, dont il réutilise les fonctions globales)
// ============================================================
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const api = window.anomia;
  let S = {};            // copie locale des réglages
  let appVersion = "";
  window.getLauncherSettings = () => S;
  const ready = api.getSettings().then((s) => { S = s || {}; }).catch(() => {});
  function save(patch) { Object.assign(S, patch); try { api.setSettings(patch); } catch (e) { /* ignore */ } }
  const esc = (t) => (typeof escapeHtml === "function" ? escapeHtml(String(t == null ? "" : t)) : String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const fmtDur = (ms) => { const m = Math.max(0, Math.floor(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`; };

  // ---------- Thèmes ----------
  const THEMES = { default: "#8b5cf6", neon: "#22d3ee", minecraft: "#5cb85c", retro: "#f59e0b", gold: "#facc15", matrix: "#00ff41", b2logo: "#a78bfa", anomia: "#2dd4bf", cubic: "#f97316", noel: "#ef4444", subman: "#a855f7", ggpadur: "#c04df0", vice: "#ff4fa3" };
  const THEME_LABELS = { gold: "Or", matrix: "Matrix", anomia: "Anomia", cubic: "Cubique", noel: "Noël", subman: "Subman", ggpadur: "GG Padur", vice: "Vice City" };
  function applyTheme(name, persist) {
    if (!THEMES[name] || (name === "subman" && !S.isSub && !allThemes())) name = "default";
    document.documentElement.setAttribute("data-theme", name);
    applyAccentColor(THEMES[name]);
    const cp = $("color-picker"), hx = $("color-picker-hex");
    if (cp) cp.value = THEMES[name];
    if (hx) hx.textContent = THEMES[name].toUpperCase();
    document.querySelectorAll("#theme-chips .theme-chip").forEach((c) => c.classList.toggle("active", c.dataset.theme === name));
    syncFx();
    if (persist) { save({ theme: name, accentColor: THEMES[name], customAccent: "" }); }
    try { document.dispatchEvent(new CustomEvent("launcher-theme")); } catch (e) { /* ignore */ }
  }
  // 2.1.0 : l'Hôtel Kannibal lit les thèmes débloqués pour synchroniser les styles d'appartement
  window.__launcherThemes = () => ({ unlocked: S.unlockedThemes || [], all: allThemes(), sub: Boolean(S.isSub), months: Number(window.__subMonths) || 0, current: document.documentElement.getAttribute("data-theme") || "default" });
  // Les admins ont tous les thèmes débloqués automatiquement (état mémorisé pour le prochain démarrage)
  const allThemes = () => Boolean(S.themesAll);
  window.addEventListener("admin-themes", (e) => {
    const v = Boolean(e.detail);
    if (v === allThemes()) return;
    S.themesAll = v; save({ themesAll: v }); refreshThemeChips();
    if (!v) { const cur = document.documentElement.getAttribute("data-theme"); if (cur === "subman" && !S.isSub) applyTheme("default", true); }
  });
  function refreshThemeChips() {
    const lr = $("theme-chips") && $("theme-chips").querySelector('[data-theme="subman"]');
    if (lr) lr.classList.toggle("hidden", !(S.isSub || allThemes()));
    applyBtnAnim();
    ["gold", "matrix", "anomia", "cubic", "noel", "ggpadur", "vice"].forEach((t) => {
      const chip = $("theme-chips") && $("theme-chips").querySelector(`[data-theme="${t}"]`);
      if (chip) chip.classList.toggle("hidden", !(allThemes() || (S.unlockedThemes || []).includes(t)));
    });
  }
  // ---------- Forme des boutons (2.1.0) : Classique / Cubique / Ronde / Vice City (verrouillée tant que le thème Vice City n'est pas débloqué) ----------
  const BTN_SHAPES = ["classic", "cubic", "round", "squircle", "hex", "bevel", "pixel", "leaf", "vice", "crystal"];
  const crystalUnlocked = () => allThemes() || (S.unlockedShapes || []).includes("crystal");
  const shapeLocked = (sh) => (sh === "vice" && !viceUnlocked()) || (sh === "crystal" && !crystalUnlocked());
  const viceUnlocked = () => allThemes() || (S.unlockedThemes || []).includes("vice");
  function applyBtnShape() {
    let v = BTN_SHAPES.includes(S.btnShape) ? S.btnShape : (document.documentElement.getAttribute("data-theme") === "vice" && viceUnlocked() ? "vice" : "classic");
    if (shapeLocked(v)) v = "classic";
    document.documentElement.setAttribute("data-btnshape", v);
    try { localStorage.setItem("btnShapeEff", v); } catch (e) { /* ignore */ }
    document.querySelectorAll("#shape-chips .theme-chip").forEach((c) => {
      const lock = shapeLocked(c.dataset.shape);
      c.classList.toggle("active", c.dataset.shape === v);
      c.classList.toggle("locked", lock);
      const l = c.querySelector(".shape-lock"); if (l) l.style.display = lock ? "" : "none";
      const nm = c.querySelector(".shape-name"); if (nm) nm.textContent = lock ? "???" : "Cristal ◆";
    });
    const hint = $("shape-hint");
    if (hint) hint.textContent = !viceUnlocked() ? "La forme Vice City se débloque avec le thème secret Vice City : trouve le code pour l'obtenir." : !crystalUnlocked() ? "Certaines formes se débloquent en trouvant des secrets…" : "Choisis la forme des boutons de la barre latérale et du launcher.";
  }
  document.querySelectorAll("#shape-chips .theme-chip").forEach((c) => c.addEventListener("click", () => {
    if (shapeLocked(c.dataset.shape)) { applyBtnShape(); return; }
    save({ btnShape: c.dataset.shape }); applyBtnShape();
  }));

  // 2.1.0 : style du profil (classique / minimaliste / grand format avec onglets)
  const PSTYLES = ["classic", "minimal", "wide"];
  const PT_MAP = { ov: ["#pp-level-box", ".pp-stats", ".pp-title-row"], ach: [".pp-rarity", ".pp-showcase-head", "#pp-showcase", "#pp-editor"], th: [".pp-collection-box"], tj: [".pp-servers-box"] };
  function applyProfileStyle(tab) {
    const panel = $("profile-panel"); if (!panel) return;
    const st = PSTYLES.includes(S.profileStyle) ? S.profileStyle : "classic";
    panel.setAttribute("data-pstyle", st);
    document.querySelectorAll("#pstyle-chips .theme-chip").forEach((c) => c.classList.toggle("active", c.dataset.pstyle === st));
    const t = typeof tab === "string" ? tab : (panel.getAttribute("data-ptab") || "ov");
    panel.setAttribute("data-ptab", t);
    const tabs = $("pp-tabs");
    if (tabs) { tabs.classList.toggle("hidden", st !== "wide"); tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.pt === t)); }
  }
  Object.keys(PT_MAP).forEach((k) => PT_MAP[k].forEach((sel) => { const el = document.querySelector("#profile-panel " + sel); if (el) el.setAttribute("data-sec", k); }));
  $("pp-tabs") && $("pp-tabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-pt]"); if (b) applyProfileStyle(b.dataset.pt); });
  $("pstyle-chips") && $("pstyle-chips").addEventListener("click", (e) => { const c = e.target.closest(".theme-chip[data-pstyle]"); if (!c) return; save({ profileStyle: c.dataset.pstyle }); applyProfileStyle("ov"); });
  ready.then(() => applyProfileStyle("ov"));
  ready.then(applyBtnShape);
  document.addEventListener("launcher-theme", applyBtnShape);
  // ---------- Animation des boutons au survol (avantage abonné) ----------
  // Néon : pour tout le monde. Les autres animations (Brillant et celles à venir) : abonnés Twitch + admins.
  const ANIMS = ["neon", "float", "shine", "pulse", "bounce", "wave", "glitch", "aurora"];
  const FREE_ANIMS = ["none", "neon", "float"];
  const canAnim = (v) => FREE_ANIMS.includes(v) || Boolean(S.isSub || allThemes());
  function applyBtnAnim() {
    const v = ANIMS.includes(S.btnAnim) && canAnim(S.btnAnim) ? S.btnAnim : "none";
    document.documentElement.setAttribute("data-btnanim", v);
    document.querySelectorAll("#anim-chips .theme-chip").forEach((c) => { c.classList.toggle("active", c.dataset.anim === v); c.classList.toggle("locked", !canAnim(c.dataset.anim)); });
    const hint = $("anim-hint");
    if (hint) hint.textContent = canAnim("shine") ? "Effet au survol des boutons (barre latérale et boutons du launcher). Indépendant du thème et de la forme." : "Néon et Flottant sont offerts à tous. Les autres animations sont réservées aux abonnés Twitch de la chaîne (et aux admins)."; 
  }
  document.querySelectorAll("#anim-chips .theme-chip").forEach((c) => c.addEventListener("click", () => {
    if (!canAnim(c.dataset.anim)) { applyBtnAnim(); return; }
    save({ btnAnim: c.dataset.anim }); applyBtnAnim();
  }));
  ready.then(applyBtnAnim);
  // ---------- Sauvegarde des réglages ----------
  const bkMsg = (t) => { const m = $("settings-backup-msg"); if (m) m.textContent = t; };
  $("settings-export").addEventListener("click", async () => {
    let r; try { r = await api.backupSettingsExport(); } catch (e) { r = { ok: false, reason: e.message }; }
    if (r && r.canceled) return;
    bkMsg(r && r.ok ? "Réglages enregistrés dans le fichier choisi ✓" : "Échec : " + ((r && r.reason) || "erreur inconnue"));
  });
  $("settings-import").addEventListener("click", async () => {
    let r; try { r = await api.backupSettingsImport(); } catch (e) { r = { ok: false, reason: e.message }; }
    if (r && r.canceled) return;
    if (r && r.ok) { bkMsg("Réglages restaurés ✓ Le launcher se recharge…"); setTimeout(() => location.reload(), 1200); }
    else bkMsg("Échec : " + ((r && r.reason) || "erreur inconnue"));
  });
  document.querySelectorAll("#theme-chips .theme-chip[data-theme]").forEach((c) => c.addEventListener("click", () => { applyTheme(c.dataset.theme, true); if (window.launcherAch) window.launcherAch.unlock("themeSwitch"); }));
  // un accent choisi à la main ne change PAS le thème : il ne recolore que les cadres/boutons (customAccent)

  // ---------- Fond animé ----------
  const fx = $("fx-bg");
  let fxOn = false, fxRaf = 0, parts = [];
  function fxResize() { fx.width = window.innerWidth; fx.height = window.innerHeight; }
  const RAIN_CHARS = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎ0123456789<>{}[]/=+*;:".split("");
  let rain = [], snow = [];
  const pong = { balls: [], l: 0, r: 0 };
  const LOGO_SRC = ["../assets/kannibaventure.png", "../assets/anomia-logo.png", "../assets/logo.png"] // 0 = KannibAventure, 1 = Anomia, 2 = Kannibal Team;
  const GG_IMG = new Image(); GG_IMG.src = "../assets/ggpadur.png";
  let ggs = [];
  const LOGO_IMGS = LOGO_SRC.map((src) => { const i = new Image(); i.src = src; return i; });
  function fxLoop() {
    if (!fxOn) return;
    const ctx = fx.getContext("2d");
    ctx.clearRect(0, 0, fx.width, fx.height);
    if (document.documentElement.getAttribute("data-theme") === "noel") {
      // Neige douce
      ctx.fillStyle = document.documentElement.getAttribute("data-mode") === "light" ? "#8aa4bd" : "#ffffff";
      snow.forEach((f) => {
        f.y += f.vy; f.x += Math.sin((f.y + f.ph) / 40) * 0.4;
        if (f.y > fx.height + 6) { f.y = -6; f.x = Math.random() * fx.width; }
        ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
      });
      ctx.globalAlpha = 1;
      fxRaf = requestAnimationFrame(fxLoop);
      return;
    }
    if (document.documentElement.getAttribute("data-theme") === "ggpadur") {
      // GG Padur : l'emote monte du bas vers le haut de l'écran
      if (!ggs.length) ggs = Array.from({ length: 16 }, () => ({ x: Math.random() * fx.width, y: Math.random() * fx.height, vy: 0.5 + Math.random() * 1.3, s: 38 + Math.random() * 62, a: 0.16 + Math.random() * 0.26, ph: Math.random() * 100 }));
      if (GG_IMG.complete && GG_IMG.naturalWidth) ggs.forEach((g) => {
        g.y -= g.vy; g.x += Math.sin((g.y + g.ph) / 55) * 0.5;
        if (g.y < -g.s) { g.y = fx.height + g.s; g.x = Math.random() * fx.width; }
        ctx.globalAlpha = g.a; ctx.drawImage(GG_IMG, g.x - g.s / 2, g.y - g.s / 2, g.s, g.s);
      });
      ctx.globalAlpha = 1;
      fxRaf = requestAnimationFrame(fxLoop);
      return;
    }
    if (document.documentElement.getAttribute("data-theme") === "subman") {
      // Subman : pong ! Les logos Anomia (gauche) et KannibAventure (droite) sont les raquettes, les logos Kannibal Team sont les balles
      const PS = 74, BS = 34, W = fx.width, H = fx.height;
      const clampY = (y, s) => Math.max(s / 2, Math.min(H - s / 2, y));
      const respawn = (b) => { b.x = W / 2; b.y = H * (0.2 + Math.random() * 0.6); const sp = 3 + Math.random() * 1.5; b.vx = (Math.random() < 0.5 ? -1 : 1) * sp; b.vy = (Math.random() - 0.5) * 4; };
      if (!pong.balls.length) { pong.balls = [0, 1, 2].map(() => { const b = {}; respawn(b); b.x = W * (0.3 + Math.random() * 0.4); return b; }); pong.l = H / 2; pong.r = H / 2; }
      pong.balls.forEach((b) => {
        b.x += b.vx; b.y += b.vy;
        if (b.y < BS / 2) { b.y = BS / 2; b.vy = Math.abs(b.vy); } else if (b.y > H - BS / 2) { b.y = H - BS / 2; b.vy = -Math.abs(b.vy); }
        const lx = 60, rx = W - 60;
        if (b.vx < 0 && b.x < lx + PS / 2) { if (Math.abs(b.y - pong.l) < PS / 2 + 6) { b.vx = Math.abs(b.vx); b.vy += (b.y - pong.l) * 0.06; } else if (b.x < -BS) respawn(b); }
        if (b.vx > 0 && b.x > rx - PS / 2) { if (Math.abs(b.y - pong.r) < PS / 2 + 6) { b.vx = -Math.abs(b.vx); b.vy += (b.y - pong.r) * 0.06; } else if (b.x > W + BS) respawn(b); }
        b.vy = Math.max(-6, Math.min(6, b.vy));
      });
      // Les raquettes suivent la balle la plus proche qui vient vers elles (vitesse limitée : elles ratent parfois)
      const follow = (cur, side) => {
        const cand = pong.balls.filter((b) => (side === "l" ? b.vx < 0 : b.vx > 0)).sort((a, c) => (side === "l" ? a.x - c.x : c.x - a.x))[0];
        const ty = cand ? cand.y : H / 2;
        return clampY(cur + Math.max(-4.2, Math.min(4.2, ty - cur)), PS);
      };
      pong.l = follow(pong.l, "l"); pong.r = follow(pong.r, "r");
      const draw = (img, x, y, s, a) => { if (!img.complete || !img.naturalWidth) return; ctx.globalAlpha = a; ctx.drawImage(img, x - s / 2, y - s / 2, s, s); };
      draw(LOGO_IMGS[1], 60, pong.l, PS, 0.8); draw(LOGO_IMGS[0], W - 60, pong.r, PS, 0.8);
      pong.balls.forEach((b) => draw(LOGO_IMGS[2], b.x, b.y, BS, 0.7));
      ctx.globalAlpha = 1;
      fxRaf = requestAnimationFrame(fxLoop);
      return;
    }
    if (document.documentElement.getAttribute("data-theme") === "matrix") {
      // Pluie de code façon Matrix : discrète pour ne pas gêner la lecture
      const light = document.documentElement.getAttribute("data-mode") === "light";
      ctx.font = "14px 'Mono', monospace";
      rain.forEach((c, i) => {
        c.y += c.speed;
        if (c.y - c.len * 16 > fx.height) { c.y = -Math.random() * 300; c.speed = 1.2 + Math.random() * 2.6; c.len = 8 + Math.floor(Math.random() * 14); }
        if (Math.random() < 0.08) c.glyphs[Math.floor(Math.random() * c.glyphs.length)] = RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)];
        for (let k = 0; k < c.len; k++) {
          const y = c.y - k * 16;
          if (y < -16 || y > fx.height + 16) continue;
          ctx.globalAlpha = k === 0 ? 0.55 : Math.max(0.03, 0.3 * (1 - k / c.len));
          ctx.fillStyle = light ? (k === 0 ? "#0b5d1f" : "#0a8a2c") : (k === 0 ? "#d6ffe0" : "#00ff41");
          ctx.fillText(c.glyphs[k % c.glyphs.length], i * 16, y);
        }
      });
      ctx.globalAlpha = 1;
      fxRaf = requestAnimationFrame(fxLoop);
      return;
    }
    const col = (getComputedStyle(document.documentElement).getPropertyValue("--teal") || "#8b5cf6").trim();
    ctx.fillStyle = col;
    parts.forEach((p) => {
      p.x += p.vx; p.y += p.vy;
      if (p.x < -5) p.x = fx.width + 5; if (p.x > fx.width + 5) p.x = -5;
      if (p.y < -5) p.y = fx.height + 5; if (p.y > fx.height + 5) p.y = -5;
      ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill();
    });
    ctx.globalAlpha = 1;
    fxRaf = requestAnimationFrame(fxLoop);
  }
  window.addEventListener("zen", (e) => { if (e.detail) setAnimatedBg(true); else syncFx(); });
  function applyUi() { const u = S.uiStyle === "classic" ? "classic" : "nocturne"; document.documentElement.setAttribute("data-ui", u); try { localStorage.setItem("uiStyle", u); } catch (e) {} }
  function applyPerf() { applyUi(); document.documentElement.classList.toggle("perf-lite", Boolean(S.perfMode)); }
  function syncFx() { applyPerf(); if (S.perfMode) { setAnimatedBg(false); return; } setAnimatedBg(Boolean(S.animatedBg) || ["matrix", "noel", "subman", "ggpadur"].includes(document.documentElement.getAttribute("data-theme"))); }
  function setAnimatedBg(on) {
    fxOn = on; fx.style.display = on ? "block" : "none";
    cancelAnimationFrame(fxRaf);
    if (on) {
      fxResize();
      snow = Array.from({ length: 90 }, () => ({ x: Math.random() * fx.width, y: Math.random() * fx.height, vy: 0.5 + Math.random() * 1.2, r: 1 + Math.random() * 2.2, a: 0.25 + Math.random() * 0.5, ph: Math.random() * 100 }));
      pong.balls = []; ggs = [];
      rain = Array.from({ length: Math.ceil(fx.width / 16) }, () => ({ y: -Math.random() * fx.height, speed: 1.2 + Math.random() * 2.6, len: 8 + Math.floor(Math.random() * 14), glyphs: Array.from({ length: 24 }, () => RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)]) }));
      parts = Array.from({ length: 55 }, () => ({ x: Math.random() * fx.width, y: Math.random() * fx.height, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35, r: 0.8 + Math.random() * 1.8, a: 0.12 + Math.random() * 0.3 }));
      fxLoop();
    }
  }
  window.addEventListener("resize", () => { if (fxOn) fxResize(); });
  document.addEventListener("visibilitychange", () => { if (fxOn) { cancelAnimationFrame(fxRaf); if (!document.hidden) fxLoop(); } });

  // ---------- Ouverture programmée de KannibAventure (minuteur) ----------
  function fmtLeft(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return d ? `${d} j ${String(h).padStart(2, "0")} h ${String(m).padStart(2, "0")} min` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
  }
  window.kbOpening = function () {
    const kb = typeof getServer === "function" ? getServer("kannibaventure") : null;
    if (!kb) return { open: false, scheduled: false };
    if (kb.status === "online") return { open: true, scheduled: false };
    const o = kb.opening;
    if (!o || !o.public) return { open: false, scheduled: false };
    const now = Date.now(), pub = Date.parse(o.public), sub = o.sub ? Date.parse(o.sub) : pub;
    const isSub = Boolean(S.isSub);
    if (now >= pub) return { open: true, scheduled: true };
    if (isSub && now >= sub) return { open: true, scheduled: true, early: true };
    const target = isSub ? sub : pub;
    const visible = !kb.timerAppearsAt || now >= Date.parse(kb.timerAppearsAt); // le compte à rebours n'est montré qu'à partir de cette date
    return { open: false, scheduled: true, visible, hasEarly: sub < pub, sub, pub, isSub, target, msLeft: target - now, label: fmtLeft(target - now), subTip: !isSub && sub < pub ? "Accès anticipé pour les abonnés Twitch" : "" };
  };
  // Voile du minuteur : visible UNIQUEMENT sur l'accueil de KannibAventure, il masque toutes ses infos (les onglets restent visibles).
  // Il apparaît à partir de kb.timerAppearsAt (si défini) et jusqu'à l'ouverture ; les admins KannibAventure ne le voient pas.
  function updateKbLock() {
    const view = $("view-kb-home"); if (!view) return;
    const kb = typeof getServer === "function" ? getServer("kannibaventure") : null;
    let lock = $("kb-lock");
    const op = window.kbOpening ? window.kbOpening() : { open: true };
    const started = op.visible !== false;
    const show = Boolean(kb && op.scheduled && !op.open && started && !(window.isKbAdmin && window.isKbAdmin()));
    if (!show) { if (lock) lock.remove(); return; }
    if (!lock) {
      lock = document.createElement("div"); lock.id = "kb-lock"; lock.className = "kb-lock";
      lock.innerHTML = `<img class="kb-lock-logo" src="${esc(kb.logo || "../assets/kannibaventure.png")}" alt="" /><div class="kb-lock-eyebrow" id="kb-lock-eyebrow"></div><div class="kb-lock-count" id="kb-lock-count"></div><div class="kb-lock-sub">KannibAventure</div><div class="kb-lock-hint hidden" id="kb-lock-hint"></div>`;
      view.appendChild(lock);
    }
    const s = Math.max(0, Math.floor(op.msLeft / 1000)), parts = [["jours", Math.floor(s / 86400)], ["heures", Math.floor((s % 86400) / 3600)], ["minutes", Math.floor((s % 3600) / 60)], ["secondes", s % 60]];
    const fmtD = (t) => { const d = new Date(t); return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) + " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h"); };
    const hint = $("kb-lock-hint");
    if (op.hasEarly) {
      const days = Math.max(1, Math.round((op.pub - op.sub) / 86400000));
      hint.innerHTML = op.isSub ? `<b>⭐ Avantage abonné</b> : tu entres ${days} jour${days > 1 ? "s" : ""} avant tout le monde.<br><small>Ouverture publique : ${fmtD(op.pub)}</small>` : `<b>⭐ Abonné Twitch ?</b> Tu peux entrer ${days} jour${days > 1 ? "s" : ""} avant, dès le ${fmtD(op.sub)}.<br><small>Ouverture pour tous : ${fmtD(op.pub)}</small>`;
      hint.classList.remove("hidden");
    } else hint.classList.add("hidden");
    $("kb-lock-eyebrow").textContent = op.isSub ? "ACCÈS ABONNÉ DANS" : "OUVERTURE DANS";
    $("kb-lock-count").innerHTML = parts.map(([l, v]) => `<div class="kb-lock-u"><b>${String(v).padStart(2, "0")}</b><small>${l}</small></div>`).join("");
  }
  window.updateKbLock = updateKbLock;
  setInterval(() => { try { updateKbLock(); const o = window.kbOpening(); if (o.scheduled && !o.open) refreshKbConnect(); } catch (e) {} }, 1000);

  // ---------- Rôle abonné (thème « Pluie de logos ») ----------
  async function checkSubRole() {
    let r; try { r = await api.checkSub(); } catch (e) { r = null; }
    if (!r || !r.ok) return; // hors ligne / pas connecté : on garde le dernier état connu
    if (Boolean(S.isSub) !== r.sub) { save({ isSub: r.sub }); }
    S.isSub = r.sub; window.__subMonths = r.sub ? (r.months || 0) : 0; refreshThemeChips();
    try { document.dispatchEvent(new CustomEvent("launcher-theme")); } catch (e) { /* ignore */ }
    if (!r.sub && !allThemes() && document.documentElement.getAttribute("data-theme") === "subman") applyTheme("default", true);
  }
  window.checkSubRole = checkSubRole;
  setTimeout(checkSubRole, 3000); setTimeout(checkSubRole, 12000); setInterval(checkSubRole, 180000);
  document.addEventListener("click", (e) => { if (e.target && e.target.closest && e.target.closest("#btn-settings")) checkSubRole(); });

  // ---------- Options ----------
  function applyHideOffline(on) { document.body.classList.toggle("hide-offline", on); }
  function applyStreamerMode(on) {
    streamerMode = on;
    document.body.classList.toggle("streamer-mode", on);
    if (typeof loadHomeMe === "function") loadHomeMe();
    if (!$("profile-panel").classList.contains("hidden")) fillProfilePanel();
  }
  $("opt-auto-pause").addEventListener("change", (e) => { save({ autoPause: e.target.checked }); $("opt-auto-pause-min").disabled = !e.target.checked; window.dispatchEvent(new Event("autopause-changed")); });
  $("opt-auto-pause-min").addEventListener("change", (e) => { save({ autoPauseMin: Number(e.target.value) }); window.dispatchEvent(new Event("autopause-changed")); });
  $("opt-animated-bg").addEventListener("change", (e) => { save({ animatedBg: e.target.checked }); syncFx(); });
  $("opt-classic-ui").addEventListener("change", (e) => { save({ uiStyle: e.target.checked ? "classic" : "nocturne" }); applyUi(); });
  $("opt-perf").addEventListener("change", (e) => { save({ perfMode: e.target.checked }); syncFx(); });
  $("opt-session-summary").addEventListener("change", (e) => save({ sessionSummary: e.target.checked }));
  api.onSessionEnded((d) => {
    if (!d) return;
    const h = Math.floor(d.seconds / 3600), mn = Math.floor((d.seconds % 3600) / 60);
    // toujours garder une trace dans le centre de notifications (même si la fenêtre de résumé est désactivée)
    try { if (window.__nc) window.__nc("sessionEnd", `Session ${d.label} terminée`, `Tu as joué ${h ? h + " h " : ""}${mn} min.`); } catch (e) { /* ignore */ }
    if (S.sessionSummary === false) return;
    const tod = d.todaySeconds || 0, th = Math.floor(tod / 3600), tm = Math.floor((tod % 3600) / 60);
    showInfo(`Session ${esc(d.label)} terminée`, `<div style="text-align:center;"><div style="font-size:34px;font-weight:700;color:var(--teal);">${h ? h + " h " : ""}${String(mn).padStart(h ? 2 : 1, "0")}${h ? "" : " min"}</div><p style="color:var(--text-dim);margin-top:6px;">de jeu sur ${esc(d.label)}</p>${tod > d.seconds + 60 ? `<p style="margin-top:10px;font-size:13px;">Aujourd'hui au total : <b>${th ? th + " h " : ""}${tm} min</b></p>` : ""}</div>`);
  });
  $("opt-hide-offline").addEventListener("change", (e) => { save({ hideOffline: e.target.checked }); applyHideOffline(e.target.checked); });
  $("opt-streamer-mode").addEventListener("change", (e) => { save({ streamerMode: e.target.checked }); applyStreamerMode(e.target.checked); });

  // KannibAventure : mémoire, dossier, journal, réparation
  $("opt-kb-mem").addEventListener("change", (e) => save({ kbMemoryGb: Number(e.target.value) }));
  $("kb-open-folder").addEventListener("click", () => api.openKbFolder());
  $("kb-open-log").addEventListener("click", async () => { const r = await api.openKbLog(); if (r && !r.ok) { $("kb-opt-msg").textContent = r.reason; } });
  $("kb-repair").addEventListener("click", async () => {
    const msg = $("kb-opt-msg"), btn = $("kb-repair");
    btn.disabled = true; msg.textContent = "Réparation…";
    api.onKbLaunchProgress((p) => { if (p && p.label) msg.textContent = p.label + (p.percent != null ? ` · ${p.percent}%` : ""); });
    let r; try { r = await api.repairKannibAventure(); } catch (e) { r = { ok: false, reason: e.message }; }
    btn.disabled = false;
    let rep = null; try { rep = await api.getKbReport(); } catch {}
    const sum = rep && rep.summary ? " " + rep.summary : "";
    msg.textContent = r && r.ok ? "Tout est en ordre ✓ (fichiers du jeu vérifiés)." + sum : "Échec : " + ((r && r.reason) || "erreur inconnue") + " Utilise « Copier le rapport » pour l'envoyer sur Discord.";
  });
  $("kb-copy-report").addEventListener("click", async () => {
    const msg = $("kb-opt-msg"); let rep = null;
    try { rep = await api.getKbReport(); } catch {}
    const text = (rep && rep.text) || "Aucun rapport disponible.";
    try { await navigator.clipboard.writeText(text); msg.textContent = "Rapport copié : colle-le sur le Discord pour demander de l'aide."; }
    catch { msg.textContent = "Impossible de copier automatiquement le rapport."; }
  });


  // ---------- Ordre des serveurs : maintiens le clic sur un logo et déplace-le (comme sur Discord) ----------
  function applyServerOrder() {
    const bar = $("server-bar"); if (!bar) return;
    const order = Array.isArray(S.serverOrder) ? S.serverOrder : [];
    const logos = [...bar.querySelectorAll(".server-logo")];
    const rank = (b) => { const i = order.indexOf(b.dataset.server); return i < 0 ? 999 + logos.indexOf(b) : i; };
    logos.sort((a, b) => rank(a) - rank(b)).forEach((b) => bar.appendChild(b));
  }
  let suppressClick = false;
  function enableServerDrag() {
    const bar = $("server-bar"); if (!bar || bar.dataset.dragReady) return;
    bar.dataset.dragReady = "1";
    bar.addEventListener("dragstart", (e) => e.preventDefault()); // empêche le glisser natif de l'image (qui annule nos événements)
    bar.addEventListener("click", (e) => { if (suppressClick) { e.stopImmediatePropagation(); e.preventDefault(); suppressClick = false; } }, true);
    bar.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest(".server-logo");
      if (!btn || e.button !== 0) return;
      const sx = e.clientX, sy = e.clientY;
      let dragging = false;
      const timer = setTimeout(() => {
        dragging = true; btn.classList.add("dragging");
      }, 250);
      const cleanup = () => { clearTimeout(timer); document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); document.removeEventListener("pointercancel", up); };
      const move = (ev) => {
        if (!dragging) { if (Math.abs(ev.clientX - sx) > 6 || Math.abs(ev.clientY - sy) > 6) cleanup(); return; }
        const others = [...bar.querySelectorAll(".server-logo")].filter((b) => b !== btn);
        const vert = document.documentElement.getAttribute("data-ui") === "nocturne"; // barre verticale : on glisse de haut en bas
        let before = null;
        for (const o of others) { const r = o.getBoundingClientRect(); if (vert ? ev.clientY < r.top + r.height / 2 : ev.clientX < r.left + r.width / 2) { before = o; break; } }
        if (before) bar.insertBefore(btn, before); else bar.appendChild(btn);
        btn.style.transform = "";
        const r = btn.getBoundingClientRect();
        btn.style.transform = vert ? `translateY(${ev.clientY - (r.top + r.height / 2)}px) scale(1.08)` : `translateX(${ev.clientX - (r.left + r.width / 2)}px) scale(1.08)`;
      };
      const up = () => {
        const was = dragging; cleanup();
        if (!was) return;
        btn.classList.remove("dragging"); btn.style.transform = "";
        suppressClick = true; setTimeout(() => { suppressClick = false; }, 300);
        save({ serverOrder: [...bar.querySelectorAll(".server-logo")].map((b) => b.dataset.server) });
      };
      document.addEventListener("pointermove", move); document.addEventListener("pointerup", up); document.addEventListener("pointercancel", up);
    });
  }
  if (typeof renderServerBar === "function") {
    const _renderServerBar = renderServerBar;
    renderServerBar = function () { _renderServerBar(); ready.then(() => { applyServerOrder(); enableServerDrag(); }); };
  }
  ready.then(() => { applyServerOrder(); enableServerDrag(); }); // si la barre a déjà été dessinée avant le chargement de ce fichier


  // ---------- Temps de jeu KannibAventure ----------
  const fmtSec = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}` : s >= 60 ? `${Math.floor(s / 60)} min` : s > 0 ? "< 1 min" : "0");
  let kbPlay = null;
  document.addEventListener("click", (e) => {
    if (!e.target || !e.target.closest || !e.target.closest("#kbs-time-item")) return;
    const r = kbPlay || {};
    const rows = [["Aujourd'hui", r.day], ["Cette semaine (7 jours)", r.week], ["Ce mois-ci (30 jours)", r.month], ["Cette année (12 mois)", r.year], ["Total", r.total]]
      .map(([l, s]) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);font-family:var(--font-mono);font-size:13px;"><span style="color:var(--text-dim);">${l}</span><span style="color:var(--teal);font-weight:700;">${fmtSec(s || 0)}</span></div>`).join("");
    showInfo("Temps de jeu · KannibAventure", `<div>${rows}</div>`);
  });
  async function loadKbPlaytime() {
    try {
      const r = await api.getKbPlaytime();
      if (!r || !r.ok) return;
      ["day", "week", "month", "year", "total"].forEach((k) => { const el = $("kbp-" + k); if (el) el.textContent = fmtSec(r[k] || 0); });
      const t = $("kbs-time"); if (t) t.textContent = fmtSec(r.total || 0);
      kbPlay = r;
    } catch (e) { /* ignore */ }
  }

  // ---------- État de KannibAventure (public) + maintenance propre à ce serveur ----------
  let kbMaintenance = false;
  async function loadKbState() {
    if (document.body.classList.contains("is-offline")) { const s0 = $("kbs-status"); if (s0) s0.textContent = "HORS LIGNE (TOI)"; return; }
    let r; try { r = await api.getKbStatus(); } catch (e) { r = null; }
    const st = $("kbs-status"); if (!st || !r || !r.ok) return;
    kbMaintenance = !!r.maintenance;
    const kb = typeof getServer === "function" ? getServer("kannibaventure") : null;
    $("kb-maintenance-banner").classList.toggle("hidden", !kbMaintenance);
    try {
      const dot = $("kb-status-dot"), tx = $("kb-status-text");
      const op = window.kbOpening ? window.kbOpening() : { open: r.online };
      // vert = ouvert · jaune = maintenance · rouge = serveur off (y compris avant l'ouverture)
      if (kbMaintenance) { dot.className = "status-dot maintenance"; tx.textContent = "Serveur en maintenance"; window.setServerDot("kannibaventure", "maintenance"); }
      else if (r.online) { dot.className = "status-dot online"; tx.textContent = "Serveur en ligne"; window.setServerDot("kannibaventure", "online"); }
      else { dot.className = "status-dot offline"; tx.textContent = op.open ? "Serveur hors ligne" : "Ouverture prochainement"; window.setServerDot("kannibaventure", "offline"); }
      $("kb-players-count").textContent = r.online ? `${r.players}/${r.maxPlayers}` : "–";
      $("kb-soon-chip").classList.toggle("hidden", !!(r.online || op.open));
    } catch (e) { /* ignore */ }
    st.classList.remove("maintenance-active");
    if (kbMaintenance) { st.textContent = "MAINTENANCE"; st.classList.add("maintenance-active"); }
    else if (r.online) st.textContent = "EN LIGNE";
    else st.textContent = kb && kb.status !== "online" ? "BIENTÔT" : "HORS LIGNE";
    $("kbs-players").textContent = r.online ? `${r.players}/${r.maxPlayers}` : "—";
    $("kbs-ping").textContent = r.online && r.latencyMs != null ? `${r.latencyMs} ms` : "—";
    $("kbs-ping").closest(".telemetry-item").classList.toggle("hidden", r.latencyMs == null);
    $("kbs-version").textContent = (kb && kb.minecraftVersion) || (r.online && r.version) || "—";
    refreshKbConnect();
    updateKbMaintUi();
  }
  function updateKbMaintUi() {
    const s = $("kbadm-maint-status"), b = $("kbadm-maint-btn"); if (!s || !b) return;
    s.textContent = kbMaintenance ? "Maintenance : 🛠️ activée (les joueurs ne peuvent pas lancer le jeu)" : "Maintenance : ✓ désactivée";
    b.textContent = kbMaintenance ? "Désactiver la maintenance" : "Activer la maintenance";
  }
  document.addEventListener("click", async (e) => {
    if (!e.target || e.target.id !== "kbadm-maint-btn") return;
    const enabling = !kbMaintenance;
    const ok = await showConfirm(enabling ? "Activer la maintenance de KannibAventure" : "Désactiver la maintenance", enabling ? "<p>Les joueurs verront un bandeau de maintenance et ne pourront plus lancer le jeu depuis le launcher (le staff en service peut toujours). Continuer ?</p>" : "<p>KannibAventure redevient accessible à tous. Continuer ?</p>");
    if (!ok) return;
    const r = await api.toggleKbMaintenance(enabling);
    if (r && r.ok) { kbMaintenance = enabling; updateKbMaintUi(); $("kb-maintenance-banner").classList.toggle("hidden", !kbMaintenance); refreshKbConnect(); }
    else showInfo("Erreur", `<p>${esc((r && r.error) || "Erreur inconnue")}</p>`);
  });


  // ---------- Codes secrets / Konami ----------
  async function sha256(t) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  const SECRET_HASHES = {
    "0b1f9e283a118939988d52447fe3bab4bc62ed8fd7acd62fe5796f9e5b376135": "gold",
    "7fa062c60ccc0f469427e8eecc53250bb252fbf0800503124136fb13f646745c": "gold",
    "8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918": "matrix",
    "8f0b49be84aba883a225569f87359227261e79b4d76cff56888ca4ab9c7a15ee": "fx:creeper",
    "4f3c4172a4fe308cebc840da665171f534849b1fca101eaf635d68fb453393db": "cubic",
    "0ab1b01ba5bfd5b5752d153f839112bdc137b3c8e57d374e6b3e5354e58f133a": "ach:peche",
    "3b671c2c32bbf137b03a1320452fde0d737716ae469952ea721296cf1ed7faba": "anomia",
    "805c05f36a21937c9f33760391b932615bce2598b9ac90266889078658a6bbbd": "ggpadur",
    "45eccc900d55780e881dd060a27a0fa483e9208a3f9fb54813d10cce7119fede": "vice",
    "0c49df6f7742098fcdb2e113e13c2f5fca230fc7e1c6b71a80677595b797a8bd": "shape:crystal"
  };
  function unlockTheme(name) {
    const list = new Set(S.unlockedThemes || []); const fresh = !list.has(name); list.add(name);
    save({ unlockedThemes: [...list] }); refreshThemeChips(); applyTheme(name, true);
    checkCollector();
    return fresh;
  }
  // Collectionneur : tous les thèmes secrets obtenus par code (les admins, qui ont tout d'office, ne comptent pas)
  const COLLECTION = ["gold", "matrix", "anomia", "cubic", "noel", "ggpadur", "vice"];
  function checkCollector() {
    const have = S.unlockedThemes || [];
    if (COLLECTION.every((t) => have.includes(t)) && window.launcherAch) window.launcherAch.unlock("collector");
  }
  ready.then(() => setTimeout(checkCollector, 2500));
  async function trySecret() {
    const input = $("secret-code"), msg = $("secret-code-msg");
    const code = input.value.trim().toLowerCase(); input.value = "";
    if (!code) return;
    try {
      const h = await sha256(code);
      if (SECRET_HASHES[h] === "ach:peche") { msg.textContent = "🎣 Tu as trouvé le B2oboi !"; if (window.launcherAch) window.launcherAch.unlock("peche"); }
      else if (SECRET_HASHES[h] === "fx:creeper") { msg.textContent = "Sssssss…"; creeperBoom(); }
      else if (SECRET_HASHES[h] === "ggpadur") {
        const fresh = unlockTheme("ggpadur"); msg.textContent = fresh ? "💜 GG Padur ! Thème débloqué et appliqué." : "Thème GG Padur réappliqué.";
        if (window.launcherAch) { window.launcherAch.unlock("riendur"); window.launcherAch.egg("ggpadur", "💜", "GG Padur !"); }
      }
      else if (SECRET_HASHES[h] === "shape:crystal") {
        const have = new Set(S.unlockedShapes || []); const fresh = !have.has("crystal"); have.add("crystal");
        save({ unlockedShapes: [...have], btnShape: "crystal" }); applyBtnShape();
        msg.textContent = fresh ? "◆ Forme secrète trouvée : Cristal ! Elle est appliquée." : "Forme Cristal réappliquée.";
        if (window.launcherAch) window.launcherAch.egg("crystal", "◆", "Forme secrète : Cristal");
      }
      else if (SECRET_HASHES[h] === "vice") {
        const fresh = unlockTheme("vice"); msg.textContent = fresh ? "🌴 Vice City ! Thème débloqué et appliqué." : "Thème Vice City réappliqué.";
        if (window.launcherAch) window.launcherAch.egg("vicecity", "🌴", "Bienvenue à Vice City");
      }
      else if (SECRET_HASHES[h]) { if (SECRET_HASHES[h] === "matrix" && window.launcherAch) window.launcherAch.unlock("error404"); const fresh = unlockTheme(SECRET_HASHES[h]); { const lb = THEME_LABELS[SECRET_HASHES[h]] || "secret"; msg.textContent = fresh ? `✨ Thème ${lb} débloqué et appliqué !` : `Thème ${lb} déjà débloqué (réappliqué).`; } }
      else msg.textContent = "Ce code ne donne rien… pour l'instant.";
    } catch (e) { msg.textContent = "Code impossible à vérifier."; }
  }
  $("secret-code-btn").addEventListener("click", trySecret);
  $("secret-code").addEventListener("keydown", (e) => { if (e.key === "Enter") trySecret(); });
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let kpos = 0;
  document.addEventListener("keydown", (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || "")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    kpos = k === KONAMI[kpos] ? kpos + 1 : (k === KONAMI[0] ? 1 : 0);
    if (kpos === KONAMI.length) { kpos = 0; if (unlockTheme("gold") && typeof showInfo === "function") showInfo("Code Konami !", "<p>✨ Tu as débloqué le thème <b>Or</b>. Retrouve-le dans les options, section Thème.</p>"); }
  });

  // ---------- Easter eggs 1.7.4 ----------
  function creeperBoom() {
    const d = document.createElement("div"); d.className = "creeper-boom"; d.textContent = "💥";
    if (window.launcherAch) window.launcherAch.egg("creeper", "💥", "Sssssss… BOUM.");
    document.body.appendChild(d); document.body.classList.add("shake");
    setTimeout(() => { d.remove(); document.body.classList.remove("shake"); }, 1700);
  }
  // 10 clics sur le logo B2 : mode arc-en-ciel pendant 10 s
  let logoClicks = 0, logoTimer = null;
  const tl = document.querySelector(".titlebar-logo");
  if (tl) tl.addEventListener("click", () => {
    logoClicks++; clearTimeout(logoTimer); logoTimer = setTimeout(() => { logoClicks = 0; }, 2500);
    if (logoClicks >= 10) { logoClicks = 0; document.documentElement.classList.add("rainbow-mode"); setTimeout(() => document.documentElement.classList.remove("rainbow-mode"), 10000); }
  });
  function dateEasterEggs() {
    const now = new Date();
    if (now.getMonth() === 11 && now.getDate() === 24 && unlockTheme("noel") && typeof showInfo === "function")
      showInfo("Joyeux réveillon ! 🎄", "<p>Le thème <b>Noël</b> vient d'être débloqué (neige incluse). Retrouve-le dans les options, section Thème.</p>");
    const h = now.getHours(), key = now.toISOString().slice(0, 10);
    if (h >= 3 && h < 5 && S.nightSeen !== key) { save({ nightSeen: key }); if (typeof showInfo === "function") showInfo("Il est tard…", "<p>🌙 Il est entre 3 h et 5 h du matin. Même les Creepers dorment à cette heure. Va te reposer !</p>"); }
  }

  // ---------- Accueil KannibAventure (même présentation que celui d'Anomia) ----------
  async function renderKbHome() {
    const kb = typeof getServer === "function" ? getServer("kannibaventure") : null;
    const rBtn = $("kb-rules-btn"); if (rBtn) rBtn.onclick = () => goToView("kb-rules");
    try {
      const comm = await api.getDiscordCommunities();
      const a = (comm || []).find((c) => /kannibaventure/i.test(c.name || ""));
      const chip = $("kb-discord-chip");
      if (a && a.online != null) { chip.textContent = `● ${a.online} en ligne sur Discord`; chip.classList.remove("hidden"); } else chip.classList.add("hidden");
    } catch (e) { /* ignore */ }
    try { if (typeof loadStreamers === "function") await loadStreamers(); } catch (e) { /* ignore */ }
    const live = (typeof STREAMER_DATA !== "undefined" ? STREAMER_DATA : []).filter((s) => s.live);
    const bar = $("kb-livebar"), lchip = $("kb-live-chip");
    if (live.length) {
      const s = live[0];
      lchip.textContent = `● ${s.displayName || s.channel} en live`; lchip.classList.remove("hidden");
      $("kb-livebar-text").textContent = `● ${s.displayName || s.channel} est en live${s.game ? " sur " + s.game : ""} · ${Number(s.viewers) || 0} viewers`;
      $("kb-livebar-btn").onclick = () => { selectStreamer(s); selectServer("hub"); };
      bar.classList.remove("hidden");
    } else { bar.classList.add("hidden"); lchip.classList.add("hidden"); }
  }

  // ---------- Accueil Anomia ----------
  async function renderAnomiaHome() {
    try { const news = await api.getNews(); const el = $("ah-t-news"); if (el && Array.isArray(news) && news[0] && news[0].title) el.textContent = news[0].title; } catch (e) { /* ignore */ }
    const anomia = typeof getServer === "function" ? getServer("anomia") : null;
    const dBtn = $("ah-discord"), rBtn = $("ah-rules");
    if (anomia && anomia.discordInvite) dBtn.onclick = () => api.openExternal(anomia.discordInvite); else dBtn.classList.add("hidden");
    rBtn.onclick = () => goToView("rules");
    $("ah-me-open").onclick = () => { const p = $("profile-panel"); if (p.classList.contains("hidden")) toggleProfilePanel(); };
    // Dernière actu
    // Discord en ligne
    try {
      const comm = await api.getDiscordCommunities();
      const a = (comm || []).find((c) => /anomia/i.test(c.name || ""));
      const chip = $("ah-discord-chip");
      if (a && a.online != null) { chip.textContent = `● ${a.online} en ligne sur Discord`; chip.classList.remove("hidden"); } else chip.classList.add("hidden");
    } catch (e) { /* ignore */ }
    // Streamers en live
    const live = (typeof STREAMER_DATA !== "undefined" ? STREAMER_DATA : []).filter((s) => s.live);
    const bar = $("ah-livebar"), lchip = $("ah-live-chip");
    if (live.length) {
      const s = live[0];
      lchip.textContent = `● ${s.displayName || s.channel} en live`; lchip.classList.remove("hidden");
      $("ah-livebar-text").textContent = `● ${s.displayName || s.channel} est en live${s.game ? " sur " + s.game : ""} · ${Number(s.viewers) || 0} viewers`;
      $("ah-livebar-btn").onclick = () => { selectStreamer(s); selectServer("hub"); };
      bar.classList.remove("hidden");
    } else { bar.classList.add("hidden"); lchip.classList.add("hidden"); }
    // Carte "mon profil"
    const me = $("ah-me");
    if (typeof discordProfile !== "undefined" && discordProfile) {
      $("ah-me-avatar").src = discordProfile.avatar || "../assets/logo.png";
      $("ah-me-name").textContent = streamerMode ? "Joueur" : (discordProfile.username || "Joueur");
      me.classList.remove("hidden");
      let r; try { r = await getAchData(); } catch (e) { r = null; }
      if (r && r.ok && r.linked) {
        const list = r.list || [], un = list.filter((d) => r.achievements && r.achievements[d.key]).length, secs = r.playtimeSeconds || 0;
        $("ah-me-hours").textContent = secs >= 3600 ? `${Math.floor(secs / 3600)} h` : `${Math.floor(secs / 60)} min`;
        $("ah-me-ach").textContent = `${un}/${list.length}`;
        const ta = $("ah-t-ach"); if (ta) ta.textContent = `${un}/${list.length} débloqués`;
        $("ah-me-line").textContent = "Ton suivi Anomia";
      } else { $("ah-me-hours").textContent = "—"; $("ah-me-ach").textContent = "—"; $("ah-me-line").textContent = "Connecte-toi une fois en jeu pour activer ton suivi."; }
    } else me.classList.add("hidden");
  }

  // ---------- Admin KannibAventure ----------
  let kbTimer = null;
  async function loadKbAdmin() {
    const msg = $("kbadm-msg"), grid = $("kbadm-grid");
    let r; try { r = await api.getKbStatus(); } catch (e) { r = { ok: false, error: "Erreur." }; }
    if (!r.ok) { msg.textContent = r.error || "Indisponible."; msg.classList.remove("hidden"); grid.classList.add("hidden"); return; }
    kbMaintenance = !!r.maintenance; updateKbMaintUi();
    if (!r.online) {
      msg.textContent = `Serveur hors ligne ou injoignable (${r.error || "pas de réponse"}). Normal tant qu'il n'est pas ouvert.`;
      msg.classList.remove("hidden"); grid.classList.add("hidden"); $("kbadm-names").innerHTML = ""; return;
    }
    msg.classList.add("hidden"); grid.classList.remove("hidden");
    grid.innerHTML = [["Statut", "En ligne"], ["Joueurs", `${r.players}/${r.maxPlayers}`], ["Latence", `${r.latencyMs} ms`], ["Version", r.version || "?"]]
      .map(([l, v]) => `<div class="health-item"><span>${l}</span><b>${esc(v)}</b></div>`).join("");
    $("kbadm-names").innerHTML = r.names && r.names.length ? `<div class="health-stops"><b>Joueurs connectés</b><span>${r.names.map(esc).join(", ")}</span></div>` : "";
  }
  $("kbadm-refresh").addEventListener("click", loadKbAdmin);
  // Admin en service : peut "rejoindre" KannibAventure même avant l'ouverture (copie l'adresse du serveur)
  window.refreshKbConnect = () => refreshKbConnect();
  function refreshKbConnect() {
    const b = $("kb-connect"), kb = typeof getServer === "function" ? getServer("kannibaventure") : null;
    if (!b || !kb) return;
    if (document.body.classList.contains("is-offline")) { b.disabled = true; b.textContent = "Hors ligne"; b.onclick = null; return; }
    const kbAdm = window.isKbAdmin && window.isKbAdmin();
    const op = window.kbOpening ? window.kbOpening() : { open: kb.status === "online" };
    const canPlay = (kbAdm || op.open) && kb.serverAddress;
    if (kbMaintenance && !kbAdm) { b.disabled = true; b.textContent = "Serveur en maintenance"; b.onclick = null; return; }
    if (!canPlay) { b.disabled = true; b.textContent = op.scheduled && op.visible ? `Ouverture dans ${op.label}` : (kb.connectLabel || "Bientôt"); b.title = op.subTip || ""; b.onclick = null; return; }
    if (window.__citizen && window.__citizen.kannibaventure === false && !kbAdm) { b.disabled = true; b.textContent = "Rôles requis"; b.title = "Rejoins le Discord pour passer ta douane"; b.onclick = null; return; }
    b.title = "";
    b.disabled = false; b.textContent = kbAdm && !op.open ? "Se connecter (admin)" : "Se connecter";
    b.onclick = async () => {
      if (typeof discordProfile !== "undefined" && !discordProfile && await api.isDiscordConfigured()) { showInfo("Connexion Discord requise", "<p>Lie ton compte Discord avant de rejoindre le serveur.</p>"); return; }
      b.disabled = true; b.textContent = "Lancement de Minecraft…";
      // Connexion directe : installe NeoForge + mods si besoin, puis lance Minecraft dans le serveur (repli : mode classique)
      let fallbackReason = null;
      api.onKbLaunchProgress((p) => {
        if (!p) return;
        b.classList.add("kb-loading"); b.style.setProperty("--kb-pct", (p.percent != null ? p.percent : 100) + "%");
        b.textContent = (p.label || "Préparation…") + (p.percent != null ? ` · ${p.percent}%` : "");
      });
      let d; try { d = await api.launchKannibAventureDirect(); } catch (e) { d = { ok: false, fallback: true, reason: e.message }; }
      if (d && d.ok) {
        b.disabled = false; b.classList.remove("kb-loading"); refreshKbConnect();
        showInfo("Minecraft démarre", `<p>Connexion directe au serveur en version <b>${esc(d.version)}</b>${d.player ? " avec le compte <b>" + esc(d.player) + "</b>" : ""}.</p>`);
        return;
      }
      if (d && d.fallback === false) { b.disabled = false; refreshKbConnect(); return; }
      fallbackReason = (d && d.reason) || "raison inconnue";
      b.classList.remove("kb-loading");
      let r; try { r = await api.launchKannibAventure(); } catch (e) { r = { ok: false, error: e.message }; }
      b.disabled = false; refreshKbConnect();
      if (!r || !r.ok) { showInfo("Impossible de lancer Minecraft", `<p>${esc((r && r.error) || "Erreur inconnue")}</p><p style="margin-top:8px;color:var(--text-dim);font-size:12px;">Installe le Minecraft Launcher officiel, puis relance KannibAventure depuis le launcher.</p>`); return; }
      showInfo("Minecraft se lance", `${fallbackReason ? '<p style="color:#fbbf24;font-size:12px;">Connexion directe impossible (' + esc(fallbackReason) + '). Mode classique :</p>' : ""}<p>Profil <b>KannibAventure</b> (version <b>${esc(r.version)}</b>) préparé${r.server === "ajoute" || r.server === "deja" ? ", serveur ajouté à ta liste Multijoueur" : ""}.</p><p style="margin-top:8px;">Dans le Minecraft Launcher : clique sur <b>Jouer</b>, puis Multijoueur → <b>KannibAventure</b>.</p>${r.profile ? "" : '<p style="margin-top:8px;color:var(--text-dim);font-size:12px;">Profil non créé automatiquement : lance Minecraft une première fois, puis recommence.</p>'}`);
    };
  }
  function refreshKbAdminTab() {
    refreshKbConnect();
    const tabs = $("tabbar-tabs");
    if (!tabs) return;
    const existing = tabs.querySelector('[data-view="kb-admin"]');
    if (currentServerId === "kannibaventure" && window.isKbAdmin && window.isKbAdmin()) {
      if (!existing) {
        const btn = document.createElement("button"); btn.className = "tab-item"; btn.dataset.view = "kb-admin"; btn.textContent = "Admin";
        btn.addEventListener("click", () => goToView("kb-admin")); tabs.appendChild(btn);
      }
    } else if (existing) existing.remove();
  }
  const _applyStaffRole = applyStaffRole, _clearStaffRole = clearStaffRole;
  applyStaffRole = function (r) { _applyStaffRole(r); refreshKbAdminTab(); };
  clearStaffRole = function () { _clearStaffRole(); refreshKbAdminTab(); };

  // ---------- Démarrage ----------
  function setOnline(on) {
    $("offline-banner").classList.toggle("hidden", on !== false);
    document.body.classList.toggle("is-offline", on === false);
    refreshKbConnect(); if (typeof updateConnectButtonState === "function") updateConnectButtonState();
    if (on === false) { const s = $("kbs-status"); if (s) { s.textContent = "HORS LIGNE (TOI)"; } }
    else if (currentServerId === "kannibaventure") loadKbState();
  }
  window.addEventListener("offline", () => setOnline(false));
  window.addEventListener("online", () => { setOnline(true); streamersFetchedAt = 0; if (typeof loadStreamers === "function") loadStreamers(); });
  api.isOnline().then(setOnline).catch(() => {});
  api.onNetworkStatus((on) => { const was = !$("offline-banner").classList.contains("hidden"); setOnline(on); if (on && was) { streamersFetchedAt = 0; if (typeof loadStreamers === "function") loadStreamers(); } });

  // ---------- Reprendre où tu en étais ----------
  const _selectServer = selectServer, _goToView = goToView;
  let restoring = false;
  selectServer = function (id) { if (id === "friends" && !(window.friendsAvailable && window.friendsAvailable())) { if (!restoring) _selectServer(id); return; } _selectServer(id); document.body.dataset.server = id; if (id === "kannibaventure") loadKbState(); refreshKbAdminTab(); if (!restoring) save({ lastServer: id, lastView: null }); };
  goToView = function (name) { _goToView(name); if (!restoring && name !== "admin" && (currentServerId !== "hub" || name.startsWith("hub-"))) save({ lastView: name }); onViewShown(name); };
  window.restoreLast = async function () {
    await ready;
    restoring = true;
    try {
      const id = S.lastServer;
      if (id && id !== "hub" && getServer(id)) {
        selectServer(id);
        const tab = (getServer(id).tabs || []).find((t) => t.view === S.lastView);
        if (tab) goToView(tab.view);
      } else {
        selectServer("hub");
        if (S.lastView && S.lastView.startsWith("hub-") && HUB_TABS.some((t) => t.view === S.lastView)) goToView(S.lastView);
      }
    } finally { restoring = false; }
  };

  function onViewShown(name) {
    if (name === "home") { renderAnomiaHome(); }
    if (name === "kb-settings") { const m = $("opt-kb-mem"); if (m) m.value = String(S.kbMemoryGb || 4); }
    if (name === "kb-home") { loadKbPlaytime(); loadKbState(); renderKbHome(); }
    if (name === "kb-admin") { loadKbAdmin(); clearInterval(kbTimer); kbTimer = setInterval(() => { if (!$("view-kb-admin").classList.contains("hidden")) loadKbAdmin(); }, 15000); } else if (kbTimer) { clearInterval(kbTimer); kbTimer = null; }
    if (name === "admin") { startHealthLoop(); } else stopHealthLoop();
  }

  // ---------- Dernier VOD ----------
  let vodUrl = null;
  async function updateVod() {
    const card = $("vod-card"); if (!card) return;
    const s = featuredNow, isMe = s && (s.channel || "").toLowerCase() === myChannelKey();
    if (!s || s.live || !isMe) { card.classList.add("hidden"); return; }
    let r; try { r = await api.getLastVideo(); } catch (e) { r = null; }
    if (!r || !r.ok) { card.classList.add("hidden"); return; }
    const v = r.video; vodUrl = v.url;
    const th = $("vod-thumb");
    if (typeof v.thumbnailUrl === "string" && /^https:\/\//.test(v.thumbnailUrl)) th.style.backgroundImage = `url("${v.thumbnailUrl.replace(/"/g, "%22")}")`;
    const d = v.createdAt ? new Date(v.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
    $("vod-meta").textContent = [d, v.duration, v.title].filter(Boolean).join(" · ");
    card.classList.remove("hidden");
  }
  $("vod-card").addEventListener("click", () => { if (vodUrl) api.openExternal(vodUrl); });
  $("vod-card").addEventListener("keydown", (e) => { if (e.key === "Enter" && vodUrl) api.openExternal(vodUrl); });
  const _renderFeatured = renderFeatured;
  renderFeatured = function () { _renderFeatured(); updateVod(); };

  // ---------- Santé du serveur (admin) ----------
  let healthTimer = null;
  const fmtUp = (s) => { const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d} j ${h} h` : `${h} h ${String(m).padStart(2, "0")}`; };
  async function loadHealth() {
    if (!staffRole) return;
    const msg = $("health-msg"), grid = $("health-grid");
    let r; try { r = await api.getServerHealth(); } catch (e) { r = { ok: false, error: "Erreur." }; }
    if (!r.ok) { msg.textContent = r.error || "Indisponible."; msg.classList.remove("hidden"); grid.classList.add("hidden"); $("health-stops").innerHTML = ""; return; }
    const h = r.health;
    msg.classList.add("hidden"); grid.classList.remove("hidden");
    const cls = (v, a, b) => (v < a ? "ping-good" : v < b ? "ping-mid" : "ping-bad");
    const miss = h.resourcesTotal - h.resourcesStarted;
    grid.innerHTML = [
      ["En ligne depuis", fmtUp(h.uptimeSeconds || 0), ""],
      ["Joueurs", `${h.players}/${h.maxClients || "?"}`, ""],
      ["Ping moyen", `${h.avgPing} ms`, cls(h.avgPing, 80, 150)],
      ["Ping max", `${h.maxPing} ms`, cls(h.maxPing, 120, 250)],
      ["Ressources", `${h.resourcesStarted}/${h.resourcesTotal}`, miss > 0 ? "ping-mid" : "ping-good"]
    ].map(([l, v, c]) => `<div class="health-item"><span>${l}</span><b class="${c}">${esc(v)}</b></div>`).join("");
    const stops = h.recentStops || [];
    $("health-stops").innerHTML = stops.length
      ? `<div class="health-stops"><b>Ressources arrêtées récemment</b>${stops.map((s) => `<span>${esc(s.name)} · il y a ${fmtDur(s.secondsAgo * 1000)}</span>`).join("")}</div>`
      : `<p class="health-ok">✓ Aucune ressource arrêtée depuis le démarrage.</p>`;
  }
  function startHealthLoop() { stopHealthLoop(); if (!staffRole) return; loadHealth(); healthTimer = setInterval(loadHealth, 15000); }
  function stopHealthLoop() { if (healthTimer) { clearInterval(healthTimer); healthTimer = null; } }
  $("health-refresh").addEventListener("click", loadHealth);

  // ---------- Profil : jeu en cours + titres ----------
  async function updateGameLine() {
    const el = $("pp-game"); if (!el) return;
    let g; try { g = await api.getGameState(); } catch (e) { g = null; }
    if (g && g.running && g.since) { el.textContent = `🎮 En jeu sur ${g.game || "Anomia"} depuis ${fmtDur(Date.now() - g.since)}`; el.classList.remove("hidden"); }
    else el.classList.add("hidden");
  }
  setInterval(() => { if (!$("profile-panel").classList.contains("hidden")) updateGameLine(); }, 30000);

  function populateTitleSelect() {
    const sel = $("pp-title-select"); if (!sel) return;
    sel.innerHTML = `<option value="">Automatique (le plus prestigieux)</option>`;
    const r = ppResult; if (!r) return;
    (r.list || []).filter((d) => r.achievements && r.achievements[d.key]).forEach((d) => {
      const o = document.createElement("option"); o.value = d.key; o.textContent = d.label; sel.appendChild(o);
    });
    sel.value = (r.achievements && r.achievements[chosenTitleKey]) ? chosenTitleKey : "";
  }
  $("pp-title-select").addEventListener("change", (e) => {
    chosenTitleKey = e.target.value; save({ chosenTitle: chosenTitleKey });
    refreshAchievementTitle();
  });
  const _fillProfilePanel = fillProfilePanel;
  fillProfilePanel = async function () { await _fillProfilePanel(); populateTitleSelect(); updateGameLine(); };

  // ---------- Profil : bannière, badges, niveau, collection de thèmes ----------
  const BANNERS = {
    aurore: { name: "Aurore", css: "linear-gradient(120deg,#3b1d86,#8b5cf6 55%,#2dd4bf)" },
    nuit: { name: "Nuit", css: "linear-gradient(120deg,#0b0814,#1a1038 60%,#3b1d86)" },
    foret: { name: "Forêt", css: "linear-gradient(120deg,#0f2a14,#2f7d3a 60%,#9be15d)" },
    neon: { name: "Néon", css: "linear-gradient(120deg,#05243a,#22d3ee 60%,#3b82f6)" },
    vice: { name: "Coucher de soleil", css: "linear-gradient(120deg,#6a3a9c,#ff4fa3 55%,#ffb36b)", theme: "vice" },
    gold: { name: "Or", css: "linear-gradient(120deg,#5a4300,#facc15 60%,#fff3b0)", theme: "gold" },
    matrix: { name: "Matrix", css: "linear-gradient(120deg,#001a08,#00a62a 60%,#00ff41)", theme: "matrix" }
  };
  const bannerOk = (k) => BANNERS[k] && (!BANNERS[k].theme || allThemes() || (S.unlockedThemes || []).includes(BANNERS[k].theme));
  function applyBanner() {
    const k = bannerOk(S.profileBanner) ? S.profileBanner : "aurore";
    $("pp-banner").style.background = BANNERS[k].css;
    const pk = $("pp-banner-picker");
    pk.innerHTML = Object.entries(BANNERS).map(([id, b]) => `<button class="pp-bn${id === k ? " on" : ""}${bannerOk(id) ? "" : " locked"}" data-b="${id}" title="${b.name}${bannerOk(id) ? "" : " (à débloquer)"}" style="background:${b.css}"></button>`).join("");
    pk.querySelectorAll(".pp-bn").forEach((el) => el.addEventListener("click", () => { if (!bannerOk(el.dataset.b)) return; save({ profileBanner: el.dataset.b }); applyBanner(); }));
  }
  $("pp-banner-change").addEventListener("click", () => $("pp-banner-picker").classList.toggle("hidden"));
  // Niveau : calculé en local à partir du temps de jeu et des succès (aucune donnée serveur en plus)
  const RARITY_XP = { bronze: 50, silver: 100, gold: 250, secret: 400 };
  function levelInfo(r) {
    const hours = Math.floor(((r && r.playtimeSeconds) || 0) / 3600);
    const unlocked = ((r && r.list) || []).filter((d) => r.achievements && r.achievements[d.key]);
    const xp = hours * 10 + unlocked.reduce((n, d) => n + (RARITY_XP[d.rarity] || 50), 0);
    const level = 1 + Math.floor(Math.sqrt(xp / 60));
    const lo = 60 * (level - 1) ** 2, hi = 60 * level ** 2;
    return { xp, level, pct: Math.round(((xp - lo) / (hi - lo)) * 100), next: hi };
  }
  function renderProfileExtras() {
    applyBanner();
    const li = levelInfo(ppResult);
    $("pp-level").textContent = String(li.level);
    $("pp-xp").textContent = ppResult ? `${li.xp} / ${li.next} XP` : "—";
    $("pp-level-bar").style.width = (ppResult ? li.pct : 0) + "%";
    const badges = [];
    if (S.isSub) badges.push(`<span class="pp-badge sub">Abonné Twitch</span>`);
    if (ppResult) badges.push(`<span class="pp-badge">Compte lié</span>`);
    $("pp-badges").innerHTML = badges.join("");
    $("pp-badges").style.display = badges.length ? "" : "none";
    const have = S.unlockedThemes || [];
    $("pp-collection").innerHTML = COLLECTION.map((t) => `<i class="${have.includes(t) ? "on" : ""}" style="--c:${THEMES[t]}" title="${THEME_LABELS[t] || t}"></i>`).join("");
    $("pp-collection-n").textContent = `${COLLECTION.filter((t) => have.includes(t)).length}/${COLLECTION.length}`;
  }
  const _fillProfilePanel2 = fillProfilePanel;
  fillProfilePanel = async function () { await _fillProfilePanel2(); renderProfileExtras(); };

  // ---------- Bloc-notes ----------
  let notes = [], curNote = null, noteTimer = null;
  const TAGS = { general: "Général", anomia: "Anomia", kannibaventure: "KannibAventure" };
  function renderNotesList() {
    const q = ($("notes-search").value || "").trim().toLowerCase();
    const list = $("notes-list"); list.innerHTML = "";
    const shown = notes.filter((n) => !q || (n.title + " " + n.body).toLowerCase().includes(q)).sort((a, b) => b.updatedAt - a.updatedAt);
    shown.forEach((n) => {
      const el = document.createElement("button");
      el.className = "note-item" + (curNote && curNote.id === n.id ? " active" : "");
      el.innerHTML = `<b>${esc(n.title || "Sans titre")}</b><small class="tag-${n.tag}">${TAGS[n.tag] || "Général"}</small>`;
      el.addEventListener("click", () => openNote(n.id));
      list.appendChild(el);
    });
    $("notes-empty").classList.toggle("hidden", notes.length > 0);
    $("notes-editor").classList.toggle("hidden", !curNote);
  }
  function openNote(id) { curNote = notes.find((n) => n.id === id) || null; if (curNote) { $("notes-title").value = curNote.title; $("notes-tag").value = curNote.tag; $("notes-body").value = curNote.body; $("notes-saved").textContent = ""; } renderNotesList(); }
  function flushNotes() { clearTimeout(noteTimer); noteTimer = null; return api.setNotes(notes).then((r) => { $("notes-saved").textContent = r && r.ok ? "Enregistré ✓" : "Enregistrement impossible"; }).catch(() => {}); }
  function touchNote() {
    if (!curNote) return;
    curNote.title = $("notes-title").value; curNote.tag = $("notes-tag").value; curNote.body = $("notes-body").value; curNote.updatedAt = Date.now();
    $("notes-saved").textContent = "…";
    clearTimeout(noteTimer); noteTimer = setTimeout(() => { flushNotes(); renderNotesList(); }, 600);
  }
  ["notes-title", "notes-body"].forEach((id) => $(id).addEventListener("input", touchNote));
  $("notes-tag").addEventListener("change", touchNote);
  $("notes-search").addEventListener("input", renderNotesList);
  $("notes-new").addEventListener("click", () => {
    const n = { id: "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: "", tag: "general", body: "", updatedAt: Date.now() };
    notes.unshift(n); curNote = n; openNote(n.id); flushNotes(); $("notes-title").focus();
  });
  $("notes-delete").addEventListener("click", async () => {
    if (!curNote) return;
    const ok = typeof showConfirm === "function" ? await showConfirm("Supprimer la note", "Cette note sera supprimée définitivement.") : true;
    if (!ok) return;
    notes = notes.filter((n) => n.id !== curNote.id); curNote = null; flushNotes(); renderNotesList();
  });
  $("btn-notes").addEventListener("click", async () => {
    try { notes = await api.getNotes(); } catch (e) { notes = []; }
    curNote = null; renderNotesList(); $("notes-overlay").classList.remove("hidden");
    if (notes.length) openNote(notes.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0].id);
  });
  $("notes-close").addEventListener("click", async () => { if (noteTimer) await flushNotes(); $("notes-overlay").classList.add("hidden"); });

  // ---------- Quoi de neuf ----------
  async function openWhatsNew() {
    let log; try { log = await api.getChangelog(); } catch (e) { log = []; }
    const box = $("whatsnew-list"); box.innerHTML = "";
    (Array.isArray(log) ? log : []).forEach((v, i) => {
      const el = document.createElement("div");
      el.className = "wn-version" + (v.version === appVersion ? " current" : "");
      el.innerHTML = `<div class="wn-head"><b>v${esc(v.version)}</b>${v.version === appVersion ? '<em>version installée</em>' : ""}<span>${esc(v.date || "")}</span></div>${v.title ? `<div class="wn-title">${esc(v.title)}</div>` : ""}<ul>${(v.items || []).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
      box.appendChild(el);
    });
    if (!box.children.length) box.innerHTML = `<p style="color:var(--text-dim);">Aucune note de version disponible.</p>`;
    $("whatsnew-overlay").classList.remove("hidden");
    $("whatsnew-dot").classList.add("hidden");
    save({ lastSeenVersion: appVersion });
  }
  $("btn-whatsnew").addEventListener("click", openWhatsNew);
  $("whatsnew-close").addEventListener("click", () => $("whatsnew-overlay").classList.add("hidden"));

  // ---------- Annonces importantes : plusieurs annonces (flou + compteur puis révélation), défilement auto + flèches ----------
  (function teaserInit() {
    let items = [], idx = 0, rotMs = 8000, tickTimer = null, rotTimer = null, pausedUntil = 0;
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const p2 = (n) => String(n).padStart(2, "0");
    const units = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return [[Math.floor(s / 86400), "jours"], [Math.floor(s % 86400 / 3600), "heures"], [Math.floor(s % 3600 / 60), "min"], [s % 60, "sec"]].map(([n, l]) => `<span class="tc-u"><b>${p2(n)}</b><small>${l}</small></span>`).join(""); };
    const at = (t) => (t.revealAt ? new Date(t.revealAt).getTime() : 0);
    const isLocked = (t) => at(t) && at(t) > Date.now();
    function slideHtml(t, i) {
      return `<div class="ann-slide" data-i="${i}"><div class="teaser-body">${t.image ? `<img class="teaser-img" src="${esc(t.image)}" alt="${esc(t.title)}" draggable="false" />` : `<div class="teaser-title">${esc(t.title)}</div><p>${esc(t.text)}</p>${t.code ? `<div class="teaser-code">${esc(t.code)}</div>` : ""}`}
        ${t.code ? `<button class="btn-copy" data-copy="${i}">Copier le code</button>` : ""}${t.link ? `<button class="btn-copy" data-link="${i}">${esc(t.linkLabel || "Ouvrir")}</button>` : ""}</div>
        <div class="teaser-lock"><div class="teaser-lock-ico">&#128274;</div><div class="teaser-lock-txt">${esc(t.lockedText || "Dévoilement dans")}</div><div class="teaser-count"></div></div></div>`;
    }
    function show(i, manual) {
      if (!items.length) return;
      idx = (i + items.length) % items.length;
      const card = $("teaser-card");
      card.querySelectorAll(".ann-slide").forEach((s) => s.classList.toggle("on", +s.dataset.i === idx));
      card.querySelectorAll(".ann-dot").forEach((d) => d.classList.toggle("on", +d.dataset.i === idx));
      $("ann-title").textContent = items[idx].label || "";
      updateDel();
      if (manual) pausedUntil = Date.now() + 25000; // le joueur a choisi : on laisse l'annonce affichée un moment
      tick();
    }
    function tick() {
      const card = $("teaser-card"); if (!card || !card.offsetParent) return;
      items.forEach((t, i) => {
        const s = card.querySelector(`.ann-slide[data-i="${i}"]`); if (!s) return;
        const left = at(t) - Date.now();
        if (at(t) && left > 0) { s.classList.add("locked"); s.querySelector(".teaser-count").innerHTML = units(left); }
        else if (s.classList.contains("locked")) { s.classList.remove("locked"); s.classList.add("revealing"); }
      });
    }
    function build() {
      const card = $("teaser-card");
      clearInterval(tickTimer); clearInterval(rotTimer);
      card.innerHTML = `<div class="ann-label" id="ann-title"></div><div class="ann-stage">${items.map(slideHtml).join("")}</div>
        ${items.length > 1 ? `<button class="ann-arrow l" data-dir="-1" aria-label="Précédente">&#10094;</button><button class="ann-arrow r" data-dir="1" aria-label="Suivante">&#10095;</button>
        <div class="ann-dots">${items.map((_, i) => `<button class="ann-dot" data-i="${i}" aria-label="Annonce ${i + 1}"></button>`).join("")}</div>` : ""}`;
      card.classList.remove("hidden");
      show(Math.min(idx, items.length - 1));
      tickTimer = setInterval(tick, 1000);
      // défilement automatique (compteurs actifs ou non), sauf juste après un choix manuel du joueur
      if (items.length > 1) rotTimer = setInterval(() => { if (card.offsetParent && Date.now() > pausedUntil && !card.matches(":hover") && !$("lightbox")) show(idx + 1); }, rotMs);
    }
    let canManage = false;
    const updateDel = () => { const b = $("ann-del"); if (b) b.disabled = !(items[idx] && (items[idx].sid || items[idx].key)); };
    async function loadTeaser() {
      let t; try { t = await api.getTeaser(); } catch (e) { t = null; }
      const list = t && Array.isArray(t.announcements) ? t.announcements : (t && t.enabled ? [t] : []);
      items = list.filter((x) => x && x.enabled !== false && (x.image || x.code || x.title));
      rotMs = Math.max(3, (t && +t.rotateSeconds) || 8) * 1000;
      window.__teaserOn = items.length > 0;
      canManage = !!(t && t.canManage);
      $("ann-admin").classList.toggle("hidden", !canManage);
      $("teaser-panel").classList.toggle("hidden", !window.__teaserOn && !canManage);
      if (!window.__teaserOn) { $("teaser-card").classList.add("hidden"); clearInterval(tickTimer); clearInterval(rotTimer); updateDel(); return; }
      build();
    }
    document.addEventListener("click", (e) => {
      const card = $("teaser-card"); if (!card || !card.contains(e.target)) return;
      const ar = e.target.closest(".ann-arrow"), dot = e.target.closest(".ann-dot"), cp = e.target.closest("[data-copy]"), lk = e.target.closest("[data-link]"), im = e.target.closest(".teaser-img");
      if (ar) show(idx + +ar.dataset.dir, true);
      else if (dot) show(+dot.dataset.i, true);
      else if (cp) { const t = items[+cp.dataset.copy]; try { navigator.clipboard.writeText(t.code); } catch (er) {} cp.textContent = "Copié ✓"; setTimeout(() => (cp.textContent = "Copier le code"), 1800); }
      else if (lk) api.openExternal(items[+lk.dataset.link].link);
      else if (im && !im.closest(".ann-slide").classList.contains("locked") && window.openLightbox) window.openLightbox([{ url: im.src, author: items[idx].title || "", date: "" }], 0);
    });

    // Création / suppression d'annonces par les admins Kannibal Team (le serveur vérifie le rôle)
    $("ann-new").addEventListener("click", () => {
      const ov = document.createElement("div"); ov.className = "modal-overlay";
      ov.innerHTML = `<div class="modal-box glass poll-form" style="max-width:520px;"><button class="modal-close" aria-label="Fermer">&#10005;</button><h3>Nouvelle annonce importante</h3>
        <label>Image (obligatoire)</label>${window.imageDropHtml("an")}
        <label>Titre (facultatif)</label><input type="text" id="an-t" maxlength="60" placeholder="Annonce importante" />
        <label>Texte révélé au dévoilement (facultatif)</label><textarea id="an-d" maxlength="800"></textarea>
        <label>Lien (facultatif, https://…)</label><input type="text" id="an-l" maxlength="200" />
        <label>Date de dévoilement (vide = visible tout de suite)</label><input type="datetime-local" id="an-at" />
        <p id="an-msg" style="color:#f87171;font-size:12px;min-height:16px;"></p>
        <div class="poll-actions"><button class="btn-connect" id="an-ok">Publier</button></div></div>`;
      document.body.appendChild(ov);
      const close = () => ov.remove(), msg = ov.querySelector("#an-msg"); let image = "";
      window.bindImageDrop(ov, "an", (i) => { image = i; if (i) msg.textContent = ""; }, (m) => { msg.textContent = m; });
      ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });
      ov.querySelector(".modal-close").addEventListener("click", close);
      ov.querySelector("#an-ok").addEventListener("click", async () => {
        if (!image) { msg.textContent = "Ajoute une image."; return; }
        const raw = ov.querySelector("#an-at").value, at = raw ? Math.floor(new Date(raw).getTime() / 1000) : 0;
        const link = ov.querySelector("#an-l").value.trim();
        if (link && !/^https:\/\//.test(link)) { msg.textContent = "Le lien doit commencer par https://"; return; }
        const btn = ov.querySelector("#an-ok"); btn.disabled = true;
        const r = await api.adminContent("announce", "create", { img: image, title: ov.querySelector("#an-t").value.trim(), text: ov.querySelector("#an-d").value.trim(), link, at });
        if (r && r.ok) { close(); loadTeaser(); } else { btn.disabled = false; msg.textContent = (r && r.body && r.body.error === "kt_admin_only") ? "Réservé aux admins Kannibal Team." : (r && r.body && r.body.error === "bad_image") ? "Image refusée (trop lourde ?)." : "Impossible de publier l'annonce."; }
      });
    });
    $("ann-del").addEventListener("click", async () => {
      const it = items[idx]; if (!it || !(it.sid || it.key)) return;
      if (!confirm("Supprimer cette annonce pour tout le monde ?")) return;
      const r = it.sid ? await api.adminContent("announce", "delete", { id: it.sid }) : await api.adminContent("announce", "hide", { key: it.key });
      if (r && r.ok) { idx = 0; loadTeaser(); }
      else showInfo("Annonce", (r && r.body && r.body.error === "kt_admin_only") ? "Réservé aux admins Kannibal Team." : "Suppression impossible : vérifie que le serveur (b2_staffpanel) est à jour et en ligne.");
    });
    window.loadTeaser = loadTeaser;
    setTimeout(loadTeaser, 1500);
    setInterval(loadTeaser, 10 * 60 * 1000);
  })();

  // ---------- Sondages (colonne de gauche de l'accueil + fenêtre pop-up) ----------
  const polls = { list: [], canManage: false, openId: null };
  const pEsc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const linked = () => typeof discordProfile !== "undefined" && !!discordProfile;
  function fmtEnd(p) {
    if (p.closed) return "Sondage terminé";
    if (!p.endsAt) return "Sans date de fin";
    return "Se termine le " + new Date(p.endsAt * 1000).toLocaleString("fr-FR", { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" });
  }
  function pollState(p) {
    if (typeof p.myVote === "number") return { cls: "done", txt: "✓ Répondu" };
    if (p.closed) return { cls: "closed", txt: "Terminé" };
    return { cls: "new", txt: "● À répondre" };
  }
  function renderPolls() {
    const panel = $("polls-panel"), box = $("polls-list");
    $("poll-new").classList.toggle("hidden", !polls.canManage);
    panel.classList.toggle("hidden", !polls.list.length && !polls.canManage);
    box.innerHTML = "";
    if (!polls.list.length) { box.innerHTML = `<p class="polls-empty">Aucun sondage en cours.</p>`; }
    polls.list.forEach((p) => {
      const st = pollState(p);
      const el = document.createElement("button"); el.type = "button"; el.className = "poll-item " + st.cls; el.dataset.pid = p.id;
      el.innerHTML = `<span class="poll-item-q">${pEsc(p.question)}</span><span class="poll-item-st">${st.txt}</span><span class="poll-item-end">${pEsc(fmtEnd(p))}</span>`;
      box.appendChild(el);
    });
    if (polls.openId) { const p = polls.list.find((x) => x.id === polls.openId); if (p) renderPollModal(p); else closePollModal(); }
  }
  // --- pop-up : se ferme avec la croix, un clic à côté ou Échap ; ne bloque jamais le launcher ---
  function closePollModal() { polls.openId = null; const m = $("poll-modal"); if (m) m.remove(); }
  function renderPollModal(p) {
    let ov = $("poll-modal");
    if (!ov) {
      ov = document.createElement("div"); ov.id = "poll-modal"; ov.className = "modal-overlay";
      ov.addEventListener("mousedown", (e) => { if (e.target === ov) closePollModal(); });
      document.body.appendChild(ov);
    }
    const voted = typeof p.myVote === "number", canVote = !voted && !p.closed && linked();
    let html = `<div class="modal-box glass poll-pop"><button class="modal-close" id="poll-x" aria-label="Fermer">&#10005;</button><div class="poll-q">${pEsc(p.question)}</div>`;
    p.options.forEach((o, i) => {
      const pct = polls.canManage && p.total ? Math.round(((p.counts && p.counts[i]) || 0) * 100 / p.total) : 0;
      const cnt = polls.canManage ? ` · ${(p.counts && p.counts[i]) || 0} vote(s)${p.total ? " (" + pct + "%)" : ""}` : "";
      html += `<button class="poll-opt${p.myVote === i + 1 ? " mine" : ""}" data-pid="${pEsc(p.id)}" data-opt="${i + 1}" ${canVote ? "" : "disabled"}>${polls.canManage ? `<i class="bar" style="width:${pct}%"></i>` : ""}<span>${p.myVote === i + 1 ? "✓ " : ""}${pEsc(o)}${cnt}</span></button>`;
    });
    let meta = pEsc(fmtEnd(p));
    if (polls.canManage) meta += ` · ${p.total || 0} vote(s) au total`;
    if (voted) meta += ` · ✓ Ta réponse : « ${pEsc(p.options[p.myVote - 1])} »`;
    else if (!p.closed && !linked()) meta += " · Lie ton Discord pour répondre";
    html += `<div class="poll-meta">${meta}</div>`;
    if (polls.canManage) html += `<div class="poll-actions">${p.closed ? "" : `<button class="btn-copy" data-act="close" data-pid="${pEsc(p.id)}">Terminer</button>`}<button class="btn-copy" data-act="delete" data-pid="${pEsc(p.id)}">Supprimer</button></div>`;
    html += `</div>`;
    ov.innerHTML = html;
    ov.querySelector("#poll-x").addEventListener("click", closePollModal);
  }
  async function loadPolls() {
    let r; try { r = await api.pollsCall("list", {}); } catch (e) { r = null; }
    if (!r || !r.ok || !r.body) return;
    polls.list = r.body.polls || []; polls.canManage = !!r.body.canManage;
    renderPolls();
  }
  window.loadPolls = loadPolls;
  $("polls-list").addEventListener("click", (e) => {
    const it = e.target.closest(".poll-item"); if (!it) return;
    const p = polls.list.find((x) => x.id === it.dataset.pid); if (!p) return;
    polls.openId = p.id; renderPollModal(p);
  });
  document.addEventListener("click", async (e) => {
    const ov = $("poll-modal"); if (!ov || !ov.contains(e.target)) return;
    const opt = e.target.closest(".poll-opt"), act = e.target.closest("[data-act]");
    if (opt && !opt.disabled) {
      const r = await api.pollsCall("vote", { id: opt.dataset.pid, opt: opt.dataset.opt });
      const err = r && r.body && r.body.error;
      if (!(r && r.ok)) {
        if (err === "not_in_guild") showInfo("Vote impossible", "<p>Rejoins le Discord Kannibal Team pour pouvoir répondre.</p>");
        else if (err === "closed") showInfo("Sondage terminé", "<p>Ce sondage est déjà terminé.</p>");
        else if (err !== "already_voted") showInfo("Vote impossible", "<p>Le serveur de sondages est injoignable, réessaie dans un instant.</p>");
      }
      loadPolls();
    } else if (act) {
      const label = act.dataset.act === "delete" ? "Supprimer ce sondage ? Les votes seront perdus." : "Terminer ce sondage maintenant ?";
      if (!(await showConfirm("Sondage", label))) return;
      await api.pollsCall(act.dataset.act, { id: act.dataset.pid });
      if (act.dataset.act === "delete") closePollModal();
      loadPolls();
    }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("poll-modal")) closePollModal(); });
  $("poll-new").addEventListener("click", () => {
    const ov = document.createElement("div"); ov.className = "modal-overlay";
    ov.innerHTML = `<div class="modal-box glass poll-form" style="max-width:520px;"><button class="modal-close" aria-label="Fermer">&#10005;</button><h3>Nouveau sondage</h3>
      <label>Question</label><input type="text" id="pf-q" maxlength="200" />
      <label>Réponses (une par ligne, de 2 à 6)</label><textarea id="pf-o" maxlength="480"></textarea>
      <label>Durée</label><label style="display:flex;gap:8px;align-items:center;color:var(--text);"><input type="checkbox" id="pf-inf" checked /> Sans date de fin</label>
      <input type="datetime-local" id="pf-end" disabled />
      <p id="pf-msg" style="color:#f87171;font-size:12px;min-height:16px;"></p>
      <div class="poll-actions"><button class="btn-connect" id="pf-ok">Publier</button></div></div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.addEventListener("mousedown", (ev) => { if (ev.target === ov) close(); });
    ov.querySelector(".modal-close").addEventListener("click", close);
    ov.querySelector("#pf-inf").addEventListener("change", (ev) => { ov.querySelector("#pf-end").disabled = ev.target.checked; });
    ov.querySelector("#pf-ok").addEventListener("click", async () => {
      const q = ov.querySelector("#pf-q").value.trim(), opts = ov.querySelector("#pf-o").value.split("\n").map((x) => x.replace(/\|/g, "/").trim()).filter(Boolean);
      const inf = ov.querySelector("#pf-inf").checked, endv = ov.querySelector("#pf-end").value, msg = ov.querySelector("#pf-msg");
      if (!q) { msg.textContent = "Écris une question."; return; }
      if (opts.length < 2 || opts.length > 6) { msg.textContent = "Il faut entre 2 et 6 réponses."; return; }
      let end = 0;
      if (!inf) { end = Math.floor(new Date(endv).getTime() / 1000); if (!endv || !(end > Date.now() / 1000)) { msg.textContent = "Choisis une date de fin dans le futur."; return; } }
      const r = await api.pollsCall("create", { q, o: opts.join("|"), end });
      if (r && r.ok) { close(); loadPolls(); } else msg.textContent = (r && r.body && r.body.error === "kt_admin_only") ? "Réservé aux fondateurs/admins Kannibal Team." : "Impossible de créer le sondage.";
    });
  });
  setInterval(loadPolls, 60000);
  setTimeout(loadPolls, 3500);
  // ---------- Événements ----------
  const evs = { list: [], canManage: false };
  const evImgCache = new Map();
  const fmtEvDate = (ts) => { const d = new Date(ts * 1000); return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) + " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h"); };
  const evSeen = () => new Set(Array.isArray(S.eventsSeen) ? S.eventsSeen : []);
  // Pastille « 1 » façon Discord : événements que le joueur n'a encore jamais vus
  function updateEvBadge() {
    const b = $("ev-badge"); if (!b) return;
    const seen = evSeen(), n = evs.list.filter((e) => !seen.has(e.id)).length;
    b.textContent = n > 9 ? "9+" : String(n); b.classList.toggle("hidden", n === 0);
  }
  function markEventsSeen() {
    const seen = evSeen(); evs.list.forEach((e) => seen.add(e.id));
    const keep = [...seen].filter((id) => evs.list.some((e) => e.id === id)); // on oublie les événements disparus
    S.eventsSeen = keep; save({ eventsSeen: keep }); updateEvBadge();
  }
  async function fillEvImage(el, id) {
    if (!evImgCache.has(id)) { const r = await api.eventsCall("img", { id }).catch(() => null); evImgCache.set(id, r && r.ok && r.body && r.body.img ? r.body.img : ""); }
    const img = evImgCache.get(id); if (img && /^data:image\//.test(img)) { el.style.backgroundImage = `url('${img}')`; el.classList.add("on"); }
  }
  function renderEvents() {
    const box = $("ev-list"); if (!box) return;
    $("ev-new").classList.toggle("hidden", !evs.canManage);
    $("ev-empty").classList.toggle("hidden", evs.list.length > 0);
    updateEvBadge();
    const seenNow = !$("view-events").classList.contains("hidden");
    box.innerHTML = evs.list.map((e) => {
      const live = e.startsAt * 1000 <= Date.now();
      return `<article class="ev-card glass${e.mine ? " mine" : ""}">
        ${e.hasImg ? `<div class="ev-img" data-evimg="${esc(e.id)}"></div>` : ""}
        <div class="ev-body">
          <div class="ev-when">${live ? "EN COURS" : esc(fmtEvDate(e.startsAt))}</div>
          <h3>${esc(e.title)}</h3>
          ${e.desc ? `<p class="ev-desc">${esc(e.desc)}</p>` : ""}
          <div class="ev-foot"><span class="ev-count">👥 ${e.going} participant${e.going > 1 ? "s" : ""}</span>
            <span class="ev-btns">${e.mine ? `<button class="btn-copy" data-ev="leave" data-id="${esc(e.id)}">✓ Inscrit</button>` : `<button class="btn-connect" data-ev="join" data-id="${esc(e.id)}">Je participe</button>`}
            ${evs.canManage ? `<button class="btn-copy" data-ev="delete" data-id="${esc(e.id)}">Supprimer</button>` : ""}</span></div>
          ${evs.canManage && e.names && e.names.length ? `<div class="ev-names">${e.names.map(esc).join(", ")}</div>` : ""}
        </div></article>`;
    }).join("");
    box.querySelectorAll("[data-evimg]").forEach((el) => fillEvImage(el, el.dataset.evimg));
    if (seenNow) markEventsSeen();
  }
  async function loadEvents() {
    let r; try { r = await api.eventsCall("list", {}); } catch (e) { r = null; }
    if (!r || !r.ok || !r.body) return;
    evs.list = r.body.events || []; evs.canManage = !!r.body.canManage; renderEvents();
  }
  window.loadEvents = loadEvents;
  $("ev-list").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-ev]"); if (!b || b.disabled) return;
    b.disabled = true;
    const r = await api.eventsCall(b.dataset.ev, { id: b.dataset.id });
    if (r && !r.ok && r.body) {
      const err = r.body.error;
      showInfo("Événement", err === "discord_required" ? "Connecte ton compte Discord pour participer." : err === "not_in_guild" ? "Tu dois être membre du Discord Kannibal Team pour participer." : err === "ended" ? "Cet événement est terminé." : "Action impossible pour le moment.");
    }
    loadEvents();
  });
  // Réduit l'image (max 960 px, JPEG) pour qu'elle reste légère à stocker et à envoyer
  function fileToEventImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error("Ce fichier n'est pas une image."));
      // FileReader (data:) : la CSP du launcher n'autorise pas les URL blob:
      const fr = new FileReader(), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 960 / Math.max(im.width, im.height)), cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k));
        const cx = cv.getContext("2d"); cx.fillStyle = "#000"; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
        let q = 0.85, out = cv.toDataURL("image/jpeg", q);
        while (out.length > 280000 && q > 0.35) { q -= 0.1; out = cv.toDataURL("image/jpeg", q); }
        out.length > 290000 ? reject(new Error("Image trop lourde, choisis-en une plus simple.")) : resolve(out);
      };
      im.onerror = () => reject(new Error("Image illisible."));
      fr.onerror = () => reject(new Error("Image illisible."));
      fr.onload = () => { im.src = String(fr.result); };
      fr.readAsDataURL(file);
    });
  }
  // Zone « glisser une image ou choisir un fichier » réutilisable (annonces…) : retourne le HTML, puis bindImageDrop() la branche
  window.imageDropHtml = (p) => `<div class="ev-drop" id="${p}-drop"><span id="${p}-drop-txt">🖼️ Glisse une image ici</span><button type="button" class="btn-copy" id="${p}-pick">Choisir une image</button><input type="file" id="${p}-file" accept="image/*" hidden /></div>`;
  window.bindImageDrop = (ov, p, onImage, onError) => {
    const drop = ov.querySelector(`#${p}-drop`);
    const take = async (file) => {
      try { const img = await fileToEventImage(file); drop.style.backgroundImage = `url('${img}')`; drop.classList.add("has"); ov.querySelector(`#${p}-drop-txt`).textContent = ""; onImage(img); }
      catch (err) { onImage(""); onError(err.message); }
    };
    ov.querySelector(`#${p}-pick`).addEventListener("click", () => ov.querySelector(`#${p}-file`).click());
    ov.querySelector(`#${p}-file`).addEventListener("change", (e) => take(e.target.files[0]));
    ["dragenter", "dragover"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => take(e.dataTransfer.files[0]));
  };
  $("ev-new").addEventListener("click", () => {
    const ov = document.createElement("div"); ov.className = "modal-overlay";
    ov.innerHTML = `<div class="modal-box glass poll-form" style="max-width:520px;"><button class="modal-close" aria-label="Fermer">&#10005;</button><h3>Nouvel événement</h3>
      <label>Image (glisse-la ici ou clique)</label>
      <div class="ev-drop" id="ef-drop"><span id="ef-drop-txt">🖼️ Glisse une image ici</span><button type="button" class="btn-copy" id="ef-pick">Choisir une image</button><input type="file" id="ef-file" accept="image/*" hidden /></div>
      <label>Titre</label><input type="text" id="ef-t" maxlength="80" />
      <label>Description</label><textarea id="ef-d" maxlength="600"></textarea>
      <label>Date et heure</label><input type="datetime-local" id="ef-at" />
      <p id="ef-msg" style="color:#f87171;font-size:12px;min-height:16px;"></p>
      <div class="poll-actions"><button class="btn-connect" id="ef-ok">Publier</button></div></div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove(), msg = ov.querySelector("#ef-msg"), drop = ov.querySelector("#ef-drop");
    let image = "";
    const take = async (file) => {
      try { image = await fileToEventImage(file); drop.style.backgroundImage = `url('${image}')`; drop.classList.add("has"); ov.querySelector("#ef-drop-txt").textContent = ""; msg.textContent = ""; }
      catch (err) { image = ""; msg.textContent = err.message; }
    };
    ov.querySelector("#ef-pick").addEventListener("click", () => ov.querySelector("#ef-file").click());
    ov.querySelector("#ef-file").addEventListener("change", (e) => take(e.target.files[0]));
    ["dragenter", "dragover"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => take(e.dataTransfer.files[0]));
    ov.addEventListener("mousedown", (ev) => { if (ev.target === ov) close(); });
    ov.querySelector(".modal-close").addEventListener("click", close);
    ov.querySelector("#ef-ok").addEventListener("click", async () => {
      const t = ov.querySelector("#ef-t").value.trim();
      const at = Math.floor(new Date(ov.querySelector("#ef-at").value).getTime() / 1000);
      if (!t) { msg.textContent = "Écris un titre."; return; }
      if (!(at > Date.now() / 1000)) { msg.textContent = "Choisis une date dans le futur."; return; }
      const btn = ov.querySelector("#ef-ok"); btn.disabled = true;
      const r = await api.eventsCall("create", { t, d: ov.querySelector("#ef-d").value.trim(), at, img: image });
      if (r && r.ok) { close(); loadEvents(); } else { btn.disabled = false; msg.textContent = (r && r.body && r.body.error === "kt_admin_only") ? "Réservé aux fondateurs/admins Kannibal Team." : (r && r.body && r.body.error === "bad_image") ? "Image refusée (trop lourde ou format non géré)." : "Impossible de créer l'événement."; }
    });
  });
  setInterval(loadEvents, 120000);
  setTimeout(loadEvents, 4500);


  // ---------- Versions précédentes (réservé aux admins) ----------
  window.syncVersionsBtn = () => { const adm = staffRole === "admin", tb = $("set-tab-version"); if (tb) tb.classList.toggle("hidden", !adm); if (!adm && window.setSettingsTab && document.querySelector(".set-tab.active") === tb) window.setSettingsTab("look"); };
  window.syncVersionsBtn();
  $("settings-versions").addEventListener("click", async () => {
    $("settings-overlay").classList.add("hidden");
    $("versions-overlay").classList.remove("hidden");
    const box = $("versions-list"); box.textContent = "Chargement…";
    let r; try { r = await api.listReleases(); } catch (e) { r = null; }
    if (!r || !r.ok) { box.textContent = (r && r.error) || "Impossible de récupérer la liste."; return; }
    box.innerHTML = "";
    r.releases.forEach((rel) => {
      const row = document.createElement("div"); row.className = "version-row";
      const isCur = rel.tag.replace(/^v/, "") === r.current;
      row.innerHTML = `<span><b>${esc(rel.tag)}</b> <small>${esc(rel.date)}${isCur ? " · installée" : ""}</small></span>`;
      const btn = document.createElement("button"); btn.className = "btn-copy"; btn.textContent = isCur ? "Actuelle" : "Télécharger"; btn.disabled = isCur;
      btn.addEventListener("click", () => api.openExternal(rel.installer || rel.page));
      row.appendChild(btn); box.appendChild(row);
    });
    if (!r.releases.length) box.textContent = "Aucune version publiée trouvée.";
  });
  $("versions-close").addEventListener("click", () => $("versions-overlay").classList.add("hidden"));

  // ---------- Fermeture des overlays avec Échap ----------
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    ["versions-overlay", "whatsnew-overlay"].forEach((id) => $(id).classList.add("hidden"));
  });

  // ---------- Démarrage ----------
  (async function init() {
    await ready;
    try { appVersion = await api.getAppVersion(); } catch (e) { appVersion = ""; }
    chosenTitleKey = S.chosenTitle || "";
    if (S.theme === "logorain") S.theme = "default";
    // ancien réglage "custom" : on revient au thème par défaut en gardant la couleur choisie
    if (S.theme === "custom") { S.customAccent = S.customAccent || S.accentColor || ""; save({ theme: "default", customAccent: S.customAccent }); S.theme = "default"; }
    const theme = THEMES[S.theme] ? S.theme : "default";
    applyTheme(theme, false);
    if (S.customAccent) { applyAccentColor(S.customAccent); const cp = $("color-picker"), hx = $("color-picker-hex"); if (cp) cp.value = S.customAccent; if (hx) hx.textContent = S.customAccent.toUpperCase(); }
    refreshThemeChips();
    dateEasterEggs();
    $("opt-animated-bg").checked = Boolean(S.animatedBg); $("opt-perf").checked = Boolean(S.perfMode); $("opt-classic-ui").checked = S.uiStyle === "classic"; syncFx();
    $("opt-auto-pause").checked = S.autoPause !== false; $("opt-auto-pause-min").value = String(S.autoPauseMin || 5); $("opt-auto-pause-min").disabled = S.autoPause === false;
    window.dispatchEvent(new Event("autopause-changed"));
    $("opt-session-summary").checked = S.sessionSummary !== false;
    $("opt-hide-offline").checked = Boolean(S.hideOffline); applyHideOffline(Boolean(S.hideOffline));
    $("opt-kb-mem").value = String(S.kbMemoryGb || 4);
    $("opt-streamer-mode").checked = Boolean(S.streamerMode); streamerMode = Boolean(S.streamerMode);
    document.body.classList.toggle("streamer-mode", streamerMode);
    // Quoi de neuf : pastille tant que la version n'a pas été vue, ouverture automatique après une mise à jour
    if (appVersion && S.lastSeenVersion !== appVersion) {
      $("whatsnew-dot").classList.remove("hidden");
      if (S.onboardingSeen) setTimeout(() => { if (S.lastSeenVersion !== appVersion) openWhatsNew(); }, 2500);
    }
  })();
})();
