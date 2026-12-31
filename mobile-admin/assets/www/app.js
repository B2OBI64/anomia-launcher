"use strict";
/* Kannibal Admin — interface de l'appli mobile (WebView Android).
   Tous les appels serveur passent par le pont natif (Android.api) : l'interface ne connaît
   aucune adresse de serveur, et n'en affiche ni n'en journalise jamais. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const N = window.Android || null;

document.documentElement.setAttribute("data-style", "studio");

const S = { sub: null, role: null, scopes: {}, me: null, tab: "home", seg: { ann: "ann", ev: "ev" }, rt: 0, timer: null };
const TITLES = { home: "Accueil", ann: "Annonces", ev: "Événements", hotel: "Hôtel", srv: "Serveurs", more: "Plus" };
const SCOPE_NAMES = { kt: "Kannibal Team", anomia: "Anomia", kb: "KannibAventure" };

/* ---------- pont natif ---------- */
let cbId = 0;
const cbs = {};
window.__nativeCb = (id, status, text) => {
  const c = cbs[id]; if (!c) return; delete cbs[id];
  let body = null; try { body = JSON.parse(text); } catch (e) { /* corps non JSON */ }
  c({ status, body });
};
function api(route, body) {
  return new Promise((resolve) => {
    if (!N) { resolve({ status: 0, body: null }); return; }
    const id = ++cbId;
    cbs[id] = resolve;
    setTimeout(() => { if (cbs[id]) { delete cbs[id]; resolve({ status: 0, body: null }); } }, 30000);
    try { N.api(id, route, body ? JSON.stringify(body) : ""); } catch (e) { delete cbs[id]; resolve({ status: 0, body: null }); }
  });
}
async function loadJson(name) {
  try {
    if (N && N.readAsset) return JSON.parse(N.readAsset("www/data/" + name));
    const r = await fetch("data/" + name); return await r.json();
  } catch (e) { return null; }
}

/* ---------- utilitaires d'interface ---------- */
let toastT = null;
function toast(msg, kind) {
  const t = $("#toast"); t.textContent = msg; t.className = "toast " + (kind || ""); clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.add("hidden"), 3200);
}
function openSheet(html) { $("#sheet").innerHTML = html; $("#sheet").classList.remove("hidden"); $("#sheet-back").classList.remove("hidden"); }
function closeSheet() { $("#sheet").classList.add("hidden"); $("#sheet-back").classList.add("hidden"); $("#sheet").innerHTML = ""; }
$("#sheet-back").addEventListener("click", closeSheet);
function confirmSheet({ title, text, ok, danger }) {
  return new Promise((resolve) => {
    openSheet(`<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p><div class="actions"><button class="btn" id="c-no">Annuler</button><button class="btn ${danger ? "danger" : "primary"}" id="c-ok">${esc(ok || "Confirmer")}</button></div>`);
    $("#c-no").onclick = () => { closeSheet(); resolve(false); };
    $("#c-ok").onclick = () => { closeSheet(); resolve(true); };
  });
}
window.__back = () => {
  if (S.hotelOpen) { closeHotel(); return true; }
  if (S.gameOpen) { closeGame(); return true; }
  if (S.tab === "more" && S.sub && $("#sheet").classList.contains("hidden")) { S.sub = null; render(true); return true; }
  if (!$("#sheet").classList.contains("hidden")) { closeSheet(); return true; }
  if (S.tab !== "home" && !$("#app").classList.contains("hidden")) { go("home"); return true; }
  return false;
};
const setView = (html) => { $("#view").innerHTML = html; };
const loading = () => setView('<div class="empty">Chargement…</div>');
function dateFr(ts) {
  if (!ts) return "—";
  return new Date(ts * 1000).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function dur(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  return d ? `${d} j ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}
function ago(sec) { return sec < 90 ? "à l'instant" : "il y a " + dur(sec); }
function errMsg(r) {
  const e = r.body && (r.body.error || r.body.reason);
  if (r.status === 0) return "Serveur injoignable. Vérifie ta connexion.";
  if (r.status === 429) return "Trop de tentatives, réessaie dans une minute.";
  if (e === "kt_admin_only") return "Réservé aux admins Kannibal Team.";
  if (e === "kb_admin_only") return "Réservé aux admins KannibAventure.";
  if (e === "admin_only") return "Tu n'as pas les droits pour cette action.";
  if (e === "bad_image") return "Image refusée (trop lourde ou format invalide).";
  if (e === "bad_date") return "La date doit être dans le futur.";
  if (e === "bad_event" || e === "bad_entry" || e === "bad_poll") return "Champs invalides : complète le formulaire.";
  if (e === "not_found") return "Élément introuvable (déjà supprimé ?).";
  if (r.body && r.body.reason === "token_expired") return "Session expirée.";
  return "Erreur " + r.status + (e ? " (" + e + ")" : "");
}
function sessionDead(r) { return r.status === 403 && r.body && r.body.reason === "token_expired"; }
function forceLogin(msg) { if (N) N.logout(); showLogin(msg || "Session expirée, reconnecte-toi."); }
function isImg(d) { return typeof d === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(d); }
function setBg(el, d) { if (el && isImg(d)) el.style.backgroundImage = `url("${d}")`; }
const can = (k) => !!S.scopes[k];
const lockNote = (t) => `<p class="msg">${esc(t)}</p>`;

async function compressImage(file, maxW = 1280, maxLen = 270000) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    let scale = Math.min(1, maxW / img.width), q = 0.86, out = "";
    for (let k = 0; k < 10; k++) {
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * scale)); c.height = Math.max(1, Math.round(img.height * scale));
      const x = c.getContext("2d"); x.fillStyle = "#101018"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      out = c.toDataURL("image/jpeg", q);
      if (out.length <= maxLen) return out;
      if (q > 0.5) q -= 0.12; else scale *= 0.8;
    }
    return "";
  } finally { URL.revokeObjectURL(url); }
}
function wireImagePicker(root) {
  const st = { data: "" };
  const inp = $("#f-img", root), prev = $("#f-prev", root);
  inp.addEventListener("change", async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    prev.textContent = "…";
    try { st.data = await compressImage(f); } catch (e) { st.data = ""; }
    prev.textContent = "";
    if (!st.data) { toast("Image illisible ou trop lourde", "bad"); return; }
    setBg(prev, st.data);
  });
  return st;
}
const dtToTs = (v) => { if (!v) return 0; const t = new Date(v).getTime(); return isNaN(t) ? 0 : Math.floor(t / 1000); };
function wireCount(inputId, max) {
  const i = $("#" + inputId), c = $("#" + inputId + "-c");
  if (!i || !c) return;
  const f = () => { c.textContent = i.value.length + "/" + max; };
  i.addEventListener("input", f); f();
}
const field = (id, label, max, tag, extra) => `<label class="f">${label}<span class="count" id="${id}-c"></span></label>` +
  (tag === "ta" ? `<textarea id="${id}" maxlength="${max}" ${extra || ""}></textarea>` : `<input type="text" id="${id}" maxlength="${max}" ${extra || ""}>`);

/* ---------- connexion ---------- */
function showLogin(msg) {
  $("#app").classList.add("hidden"); $("#login").classList.remove("hidden");
  const m = $("#login-msg"); if (msg) { m.textContent = msg; m.classList.remove("hidden"); } else m.classList.add("hidden");
}
$("#btn-login").addEventListener("click", () => { if (N) N.login(); else showLogin("Cette appli doit être ouverte depuis l'APK Android."); });

async function boot() {
  $$("#tabbar button").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
  $("#btn-refresh").addEventListener("click", () => render(true));
  if (!N) { showLogin("Cette appli doit être ouverte depuis l'APK Android."); return; }
  if (!N.getToken()) { showLogin(); return; }
  const r = await api("role");
  if (sessionDead(r)) { forceLogin(); return; }
  if (r.status === 0) { showLogin("Serveur injoignable. Vérifie ta connexion puis réessaie."); return; }
  if (r.status !== 200 || !r.body || r.body.role !== "admin") {
    N.logout();
    showLogin("Accès refusé : cette application est réservée aux administrateurs (rôle Discord requis).");
    return;
  }
  S.role = r.body.role; S.scopes = r.body.scopes || {};
  const me = await api("@me");
  if (me.status === 200 && me.body) S.me = me.body;
  $("#login").classList.add("hidden"); $("#app").classList.remove("hidden");
  go("home");
}

/* ---------- navigation ---------- */
function go(tab, sub) {
  S.tab = tab; S.sub = sub || null;
  $$("#tabbar button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  $("#top-title").textContent = TITLES[tab];
  const nm = S.me ? (S.me.global_name || S.me.username) : "";
  $("#top-sub").textContent = nm ? "Connecté : " + nm : "";
  closeSheet(); render(false);
}
async function render(manual) {
  const tk = ++S.rt;
  clearInterval(S.timer); S.timer = null;
  const btn = $("#btn-refresh"); btn.classList.add("spin");
  const fn = { home: renderHome, ann: renderAnn, ev: renderEv, hotel: renderHotel, srv: renderSrv, more: renderMore }[S.tab];
  if (manual || !$("#view").firstChild || S.tab !== S._shown) loading();
  S._shown = S.tab;
  try { await fn(tk); } catch (e) { if (tk === S.rt) setView(lockNote("Erreur d'affichage : " + (e && e.message ? e.message : e))); }
  if (tk === S.rt) btn.classList.remove("spin");
  if (tk === S.rt && (S.tab === "home" || S.tab === "srv")) S.timer = setInterval(() => { const ae = document.activeElement; if ($("#sheet").classList.contains("hidden") && !(ae && ae.id === "p-filter")) render(false); }, 30000);
}
const stale = (tk) => tk !== S.rt;

/* ---------- état des serveurs (commun accueil / serveurs) ---------- */
function anomiaState(st) {
  const d = st.body && st.body.dyn, p = st.body && st.body.ping;
  if (!d) return { cls: "bad", label: "Hors ligne", players: null, max: null, ping: p && typeof p.avgPing === "number" ? p.avgPing : null, maint: !!(p && p.maintenance) };
  const maint = !!(p && p.maintenance);
  return { cls: maint ? "warn" : "ok", label: maint ? "Maintenance" : "En ligne", players: d.clients, max: d.sv_maxclients, ping: p && typeof p.avgPing === "number" ? p.avgPing : null, maint, host: d.hostname };
}
function kbState(k) {
  const b = k.body || {}, kb = b.kb;
  if (b.kbMaintenance) return { cls: "warn", label: "Maintenance", maint: true, players: kb && kb.players, max: kb && kb.maxPlayers, version: kb && kb.version };
  if (!kb) return { cls: "", label: "Statut inconnu", maint: false };
  return { cls: kb.online ? "ok" : "bad", label: kb.online ? "En ligne" : "Hors ligne", maint: false, players: kb.players, max: kb.maxPlayers, version: kb.version };
}
const pill = (s) => `<span class="pill ${s.cls}"><i></i>${esc(s.label)}</span>`;

/* ---------- ACCUEIL ---------- */
async function renderHome(tk) {
  const [st, kbR, ev, an, po] = await Promise.all([api("@status"), api("kbstatus"), api("events/list"), api("announce/list"), api("polls/list")]);
  if (stale(tk)) return;
  if (sessionDead(ev) || sessionDead(an)) { forceLogin(); return; }
  const a = anomiaState(st), k = kbState(kbR);
  const events = (ev.body && ev.body.events) || [], next = events[0];
  const anns = (an.body && an.body.announcements) || [];
  const polls = ((po.body && po.body.polls) || []).filter((p) => !p.closed);
  const nm = S.me ? esc(S.me.global_name || S.me.username) : "";
  const scopes = Object.keys(S.scopes).filter((x) => S.scopes[x]).map((x) => SCOPE_NAMES[x]).filter(Boolean);
  setView(`
    <div class="card glass"><h3>Salut ${nm || "admin"} 👋</h3>
      <div class="muted tiny">Admin · ${esc(scopes.join(" · ") || "aucun périmètre")}</div></div>

    <div class="card glass">
      <div class="srv-head"><img src="img/anomia.webp" alt=""><span class="nm">Anomia RP</span>${pill(a)}</div>
      <div class="grid2">
        <div class="stat"><b>${a.players == null ? "—" : a.players + (a.max ? "/" + a.max : "")}</b><span>Joueurs en ligne</span></div>
        <div class="stat"><b>${a.ping == null ? "—" : a.ping + " ms"}</b><span>Ping moyen</span></div>
      </div></div>

    <div class="card glass">
      <div class="srv-head"><img src="img/kb.webp" alt=""><span class="nm">KannibAventure</span>${pill(k)}</div>
      <div class="grid2">
        <div class="stat"><b>${k.players == null ? "—" : k.players + (k.max ? "/" + k.max : "")}</b><span>Joueurs en ligne</span></div>
        <div class="stat"><b>${esc(k.version || "—")}</b><span>Version</span></div>
      </div></div>

    <div class="card glass"><h3>Prochain événement</h3>
      ${next ? `<div class="ttl"><b>${esc(next.title)}</b></div><div class="muted">${esc(dateFr(next.startsAt))} · ${next.going} inscrit${next.going > 1 ? "s" : ""}${next.max ? " / " + next.max : ""}</div>` : '<div class="muted">Aucun événement prévu.</div>'}
    </div>

    <div class="grid2" style="margin-bottom:12px">
      <div class="stat glass"><b>${anns.length}</b><span>Annonce${anns.length > 1 ? "s" : ""} active${anns.length > 1 ? "s" : ""}</span></div>
      <div class="stat glass"><b>${polls.length}</b><span>Sondage${polls.length > 1 ? "s" : ""} en cours</span></div>
    </div>

    <div class="grid2">
      <button class="btn primary ${can("kt") ? "" : "lock"}" id="q-ann">＋ Annonce</button>
      <button class="btn primary ${can("kt") ? "" : "lock"}" id="q-ev">＋ Événement</button>
    </div>`);
  $("#q-ann").onclick = () => { if (!can("kt")) return toast("Réservé aux admins Kannibal Team", "bad"); S.seg.ann = "ann"; go("ann"); setTimeout(openAnnForm, 60); };
  $("#q-ev").onclick = () => { if (!can("kt")) return toast("Réservé aux admins Kannibal Team", "bad"); S.seg.ev = "ev"; go("ev"); setTimeout(openEvForm, 60); };
}

/* ---------- ANNONCES ---------- */
const seg = (key, a, b) => `<div class="seg" id="seg-${key}"><button data-s="${a[0]}" class="${S.seg[key] === a[0] ? "on" : ""}">${a[1]}</button><button data-s="${b[0]}" class="${S.seg[key] === b[0] ? "on" : ""}">${b[1]}</button></div>`;
function bindSeg(key) { $$(`#seg-${key} button`).forEach((b) => b.addEventListener("click", () => { S.seg[key] = b.dataset.s; render(true); })); }

async function renderAnn(tk) {
  if (S.seg.ann === "kb") return renderDevlog(tk);
  const r = await api("announce/list");
  if (stale(tk)) return;
  if (sessionDead(r)) { forceLogin(); return; }
  const list = (r.body && r.body.announcements) || [];
  const now = Math.floor(Date.now() / 1000);
  setView(seg("ann", ["ann", "Annonces"], ["kb", "Journal KannibAventure"]) + (r.status !== 200 ? lockNote(errMsg(r)) : "") +
    (!can("kt") ? lockNote("Création et suppression réservées aux admins Kannibal Team.") : "") +
    (list.length ? list.slice().reverse().map((a) => `
      <div class="item glass"><div class="thumb" data-img="${esc(a.id)}"></div><div class="body">
        <div class="ttl">${esc(a.title || "(sans titre)")}</div><div class="txt">${esc(a.text)}</div>
        <div class="meta">${a.revealAt > now ? `<span class="pill warn"><i></i>Programmée · ${esc(dateFr(a.revealAt))}</span>` : '<span class="pill ok"><i></i>Visible</span>'}
        ${a.link ? '<span class="pill">🔗 lien</span>' : ""}
        ${can("kt") ? `<button class="btn danger sm" data-del="${esc(a.id)}">Supprimer</button>` : ""}</div></div></div>`).join("")
      : '<div class="empty">Aucune annonce publiée.</div>') +
    (can("kt") ? '<button class="fab" id="fab" aria-label="Nouvelle annonce">＋</button>' : ""));
  bindSeg("ann");
  if ($("#fab")) $("#fab").onclick = openAnnForm;
  $$("[data-del]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmSheet({ title: "Supprimer l'annonce ?", text: "Elle disparaîtra pour tous les joueurs.", ok: "Supprimer", danger: true }))) return;
    const d = await api("announce/delete?id=" + encodeURIComponent(b.dataset.del));
    if (d.status === 200) { toast("Annonce supprimée", "ok"); render(true); } else toast(errMsg(d), "bad");
  }));
  loadThumbs("announce/img?id=", tk);
}
async function loadThumbs(route, tk) {
  for (const el of $$("[data-img]")) {
    if (stale(tk)) return;
    const r = await api(route + encodeURIComponent(el.dataset.img));
    if (r.status === 200 && r.body) setBg(el, r.body.img);
  }
}
function openAnnForm() {
  if (!can("kt")) return toast("Réservé aux admins Kannibal Team", "bad");
  openSheet(`<h2>Nouvelle annonce</h2>
    <label class="f">Image (obligatoire)</label>
    <div class="pick"><div class="prev" id="f-prev"></div><label class="btn sm" style="margin:0">Choisir…<input type="file" id="f-img" accept="image/*" hidden></label></div>
    ${field("f-title", "Titre", 60)}${field("f-text", "Texte", 800, "ta")}
    ${field("f-link", "Lien (https://…, facultatif)", 200, null, 'inputmode="url"')}
    <label class="f">Afficher à partir de (facultatif)</label><input type="datetime-local" id="f-at">
    <div class="actions"><button class="btn" id="f-no">Annuler</button><button class="btn primary" id="f-ok">Publier</button></div>`);
  const img = wireImagePicker($("#sheet"));
  wireCount("f-title", 60); wireCount("f-text", 800); wireCount("f-link", 200);
  $("#f-no").onclick = closeSheet;
  $("#f-ok").onclick = async () => {
    const title = $("#f-title").value.trim(), text = $("#f-text").value.trim(), link = $("#f-link").value.trim();
    if (!img.data) return toast("Choisis une image", "bad");
    if (!title) return toast("Ajoute un titre", "bad");
    if (link && !/^https:\/\//i.test(link)) return toast("Le lien doit commencer par https://", "bad");
    const b = $("#f-ok"); b.disabled = true; b.textContent = "Envoi…";
    const r = await api("announce/create", { img: img.data, title, text, link, at: dtToTs($("#f-at").value) });
    if (r.status === 200) { closeSheet(); toast("Annonce publiée ✔", "ok"); render(true); }
    else { toast(errMsg(r), "bad"); b.disabled = false; b.textContent = "Publier"; }
  };
}

/* Journal de dev KannibAventure */
async function renderDevlog(tk) {
  const r = await api("kbdevlog/list");
  if (stale(tk)) return;
  const list = (r.body && r.body.entries) || [];
  setView(seg("ann", ["ann", "Annonces"], ["kb", "Journal KannibAventure"]) + (r.status !== 200 ? lockNote(errMsg(r)) : "") +
    (!can("kb") ? lockNote("Écriture réservée aux admins KannibAventure.") : "") +
    (list.length ? list.slice().reverse().map((e) => `
      <div class="item glass"><div class="body">
        <div class="meta" style="margin:0 0 6px"><span class="pill"><i></i>${esc(e.tag)}</span><span class="tiny muted">${esc(e.date)}</span></div>
        <div class="ttl">${esc(e.title)}</div><div class="txt">${esc(e.content)}</div>
        ${can("kb") ? `<div class="meta"><button class="btn danger sm" data-dd="${esc(e.id)}">Supprimer</button></div>` : ""}</div></div>`).join("")
      : '<div class="empty">Aucune entrée.</div>') +
    (can("kb") ? '<button class="fab" id="fab" aria-label="Nouvelle entrée">＋</button>' : ""));
  bindSeg("ann");
  if ($("#fab")) $("#fab").onclick = openDevForm;
  $$("[data-dd]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmSheet({ title: "Supprimer l'entrée ?", text: "Elle disparaîtra du journal de dev.", ok: "Supprimer", danger: true }))) return;
    const d = await api("kbdevlog/delete?id=" + encodeURIComponent(b.dataset.dd));
    if (d.status === 200) { toast("Entrée supprimée", "ok"); render(true); } else toast(errMsg(d), "bad");
  }));
}
function openDevForm() {
  openSheet(`<h2>Nouvelle entrée</h2>
    <label class="f">Catégorie</label><select id="f-tag"><option>ANNONCE</option><option>MISE À JOUR</option><option>MODS</option><option>ÉVÉNEMENT</option><option>SERVEUR</option></select>
    ${field("f-title", "Titre", 90)}${field("f-text", "Contenu", 3000, "ta", 'style="min-height:140px"')}
    <div class="actions"><button class="btn" id="f-no">Annuler</button><button class="btn primary" id="f-ok">Publier</button></div>`);
  wireCount("f-title", 90); wireCount("f-text", 3000);
  $("#f-no").onclick = closeSheet;
  $("#f-ok").onclick = async () => {
    const title = $("#f-title").value.trim(), content = $("#f-text").value.trim();
    if (!title || !content) return toast("Titre et contenu requis", "bad");
    const b = $("#f-ok"); b.disabled = true; b.textContent = "Envoi…";
    const r = await api("kbdevlog/create", { tag: $("#f-tag").value, title, content });
    if (r.status === 200) { closeSheet(); toast("Entrée publiée ✔", "ok"); render(true); }
    else { toast(errMsg(r), "bad"); b.disabled = false; b.textContent = "Publier"; }
  };
}

/* ---------- ÉVÉNEMENTS + SONDAGES ---------- */
async function renderEv(tk) {
  if (S.seg.ev === "po") return renderPolls(tk);
  const r = await api("events/list");
  if (stale(tk)) return;
  if (sessionDead(r)) { forceLogin(); return; }
  const list = (r.body && r.body.events) || [];
  setView(seg("ev", ["ev", "Événements"], ["po", "Sondages"]) + (r.status !== 200 ? lockNote(errMsg(r)) : "") +
    (!can("kt") ? lockNote("Création et suppression réservées aux admins Kannibal Team.") : "") +
    (list.length ? list.map((e) => `
      <div class="item glass"><div class="thumb" data-img="${esc(e.id)}"></div><div class="body">
        <div class="ttl">${esc(e.title)}</div><div class="txt">${esc(e.desc)}</div>
        <div class="meta"><span class="pill"><i></i>${esc(dateFr(e.startsAt))}</span>
          <span class="pill ok"><i></i>${e.going} inscrit${e.going > 1 ? "s" : ""}${e.max ? " / " + e.max : ""}</span></div>
        <div class="meta">${e.names && e.names.length ? `<button class="btn sm" data-names="${esc(e.id)}">Voir les inscrits</button>` : ""}
          ${can("kt") ? `<button class="btn danger sm" data-del="${esc(e.id)}">Supprimer</button>` : ""}</div></div></div>`).join("")
      : '<div class="empty">Aucun événement à venir.</div>') +
    (can("kt") ? '<button class="fab" id="fab" aria-label="Nouvel événement">＋</button>' : ""));
  bindSeg("ev");
  if ($("#fab")) $("#fab").onclick = openEvForm;
  $$("[data-names]").forEach((b) => b.addEventListener("click", () => {
    const e = list.find((x) => x.id === b.dataset.names); if (!e) return;
    openSheet(`<h2>Inscrits</h2><p class="muted">${esc(e.title)}</p><div class="plist">${e.names.map((n) => `<div class="p">${esc(n)}</div>`).join("")}</div><div class="actions"><button class="btn" id="c-no">Fermer</button></div>`);
    $("#c-no").onclick = closeSheet;
  }));
  $$("[data-del]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmSheet({ title: "Supprimer l'événement ?", text: "Les inscriptions seront perdues.", ok: "Supprimer", danger: true }))) return;
    const d = await api("events/delete?id=" + encodeURIComponent(b.dataset.del));
    if (d.status === 200) { toast("Événement supprimé", "ok"); render(true); } else toast(errMsg(d), "bad");
  }));
  loadThumbs("events/img?id=", tk);
}
function openEvForm() {
  if (!can("kt")) return toast("Réservé aux admins Kannibal Team", "bad");
  openSheet(`<h2>Nouvel événement</h2>
    ${field("f-title", "Titre", 80)}${field("f-text", "Description", 600, "ta")}
    <label class="f">Date et heure</label><input type="datetime-local" id="f-at">
    <label class="f">Image (facultative)</label>
    <div class="pick"><div class="prev" id="f-prev"></div><label class="btn sm" style="margin:0">Choisir…<input type="file" id="f-img" accept="image/*" hidden></label></div>
    <div class="actions"><button class="btn" id="f-no">Annuler</button><button class="btn primary" id="f-ok">Créer</button></div>`);
  const img = wireImagePicker($("#sheet"));
  wireCount("f-title", 80); wireCount("f-text", 600);
  $("#f-no").onclick = closeSheet;
  $("#f-ok").onclick = async () => {
    const t = $("#f-title").value.trim(), d = $("#f-text").value.trim(), at = dtToTs($("#f-at").value);
    if (!t) return toast("Ajoute un titre", "bad");
    if (!at || at <= Math.floor(Date.now() / 1000)) return toast("Choisis une date dans le futur", "bad");
    const b = $("#f-ok"); b.disabled = true; b.textContent = "Envoi…";
    const r = await api("events/create", { t, d, at, img: img.data || "" });
    if (r.status === 200) { closeSheet(); toast("Événement créé ✔", "ok"); render(true); }
    else { toast(errMsg(r), "bad"); b.disabled = false; b.textContent = "Créer"; }
  };
}

async function renderPolls(tk) {
  const r = await api("polls/list");
  if (stale(tk)) return;
  if (sessionDead(r)) { forceLogin(); return; }
  const list = (r.body && r.body.polls) || [];
  setView(seg("ev", ["ev", "Événements"], ["po", "Sondages"]) + (r.status !== 200 ? lockNote(errMsg(r)) : "") +
    (list.length ? list.map((p) => {
      const tot = p.total || 0;
      return `<div class="card glass"><div class="row sp"><b>${esc(p.question)}</b><span class="pill ${p.closed ? "bad" : "ok"}"><i></i>${p.closed ? "Clos" : "En cours"}</span></div>
        ${(p.options || []).map((o, i) => { const c = p.counts ? p.counts[i] || 0 : 0, pc = tot ? Math.round((c * 100) / tot) : 0; return `<div style="margin-top:8px"><div class="row sp tiny"><span>${esc(o)}</span><span class="muted">${c} · ${pc}%</span></div><div style="height:7px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden"><div style="height:100%;width:${pc}%;background:linear-gradient(90deg,var(--b),var(--a))"></div></div></div>`; }).join("")}
        <div class="tiny muted" style="margin-top:8px">${tot} vote${tot > 1 ? "s" : ""}${p.endsAt ? " · fin " + esc(dateFr(p.endsAt)) : ""}</div>
        ${can("kt") ? `<div class="meta" style="margin-top:8px">${p.closed ? "" : `<button class="btn sm" data-close="${esc(p.id)}">Clôturer</button>`}<button class="btn danger sm" data-pdel="${esc(p.id)}">Supprimer</button></div>` : ""}</div>`;
    }).join("") : '<div class="empty">Aucun sondage.</div>') +
    (can("kt") ? '<button class="fab" id="fab" aria-label="Nouveau sondage">＋</button>' : lockNote("Création réservée aux admins Kannibal Team.")));
  bindSeg("ev");
  if ($("#fab")) $("#fab").onclick = openPollForm;
  $$("[data-close]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmSheet({ title: "Clôturer le sondage ?", text: "Plus personne ne pourra voter.", ok: "Clôturer" }))) return;
    const d = await api("polls/close?id=" + encodeURIComponent(b.dataset.close));
    if (d.status === 200) { toast("Sondage clôturé", "ok"); render(true); } else toast(errMsg(d), "bad");
  }));
  $$("[data-pdel]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await confirmSheet({ title: "Supprimer le sondage ?", text: "Les résultats seront perdus.", ok: "Supprimer", danger: true }))) return;
    const d = await api("polls/delete?id=" + encodeURIComponent(b.dataset.pdel));
    if (d.status === 200) { toast("Sondage supprimé", "ok"); render(true); } else toast(errMsg(d), "bad");
  }));
}
function openPollForm() {
  const optRow = (n) => `<input type="text" class="po" maxlength="60" placeholder="Option ${n}" style="margin-top:6px">`;
  openSheet(`<h2>Nouveau sondage</h2>${field("f-q", "Question", 120)}
    <label class="f">Options (2 à 6)</label><div id="opts">${optRow(1)}${optRow(2)}</div>
    <button class="btn sm" id="add-opt" style="margin-top:8px">＋ Ajouter une option</button>
    <label class="f">Date de fin (facultative)</label><input type="datetime-local" id="f-at">
    <div class="actions"><button class="btn" id="f-no">Annuler</button><button class="btn primary" id="f-ok">Créer</button></div>`);
  wireCount("f-q", 120);
  $("#add-opt").onclick = () => { const n = $$(".po").length; if (n >= 6) return toast("6 options maximum", "bad"); $("#opts").insertAdjacentHTML("beforeend", optRow(n + 1)); };
  $("#f-no").onclick = closeSheet;
  $("#f-ok").onclick = async () => {
    const q = $("#f-q").value.trim(), opts = $$(".po").map((i) => i.value.trim().replace(/\|/g, " ")).filter(Boolean);
    const end = dtToTs($("#f-at").value);
    if (!q) return toast("Ajoute une question", "bad");
    if (opts.length < 2) return toast("Il faut au moins 2 options", "bad");
    if (end && end <= Math.floor(Date.now() / 1000)) return toast("La date de fin doit être dans le futur", "bad");
    const b = $("#f-ok"); b.disabled = true; b.textContent = "Envoi…";
    const r = await api("polls/create?q=" + encodeURIComponent(q) + "&o=" + encodeURIComponent(opts.join("|")) + "&end=" + end);
    if (r.status === 200) { closeSheet(); toast("Sondage créé ✔", "ok"); render(true); }
    else { toast(errMsg(r), "bad"); b.disabled = false; b.textContent = "Créer"; }
  };
}

/* ---------- HÔTEL (même jeu que sur PC, commandes tactiles) ---------- */
S.hotelOpen = false;
async function renderHotel() {
  setView(`<div class="card glass hero"><div class="pic" style="background-image:url('hotel/logo.jpg')"></div><div class="in">
      <h3>Kannibal Hôtel</h3>
      <p class="muted" style="margin:0 0 12px">Le mini monde des joueurs : ta chambre, les salons publics, la boutique et le tchat. Tu as tous les objets et des pièces illimitées en tant qu'admin.</p>
      <button class="btn primary big" id="hotel-enter">Entrer dans l'hôtel</button></div></div>
    <div class="card glass"><h3>Comment jouer au doigt</h3>
      <div class="muted" style="font-size:13.5px;line-height:1.6">• Touche le sol pour déplacer ton personnage.<br>• « Décorer » : touche un meuble pour le sélectionner, puis le sol pour le poser ; « Pivoter » et « Ranger » dans la barre du bas.<br>• Le panneau sous la scène donne l'inventaire, la boutique, la pièce, ton look et les succès.<br>• Le tchat est sous la scène.</div></div>`);
  $("#hotel-enter").onclick = openHotel;
}
function openHotel() {
  S.hotelOpen = true;
  $("#hotel-full").classList.remove("hidden");
  $("#hotel-frame").src = "hotel/hotel.html";
}
function closeHotel() {
  S.hotelOpen = false;
  $("#hotel-full").classList.add("hidden");
  $("#hotel-frame").src = "about:blank"; // coupe le jeu
}
$("#hotel-quit").addEventListener("click", closeHotel);
const hotelId = (v) => String(v || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
async function hotelCall(action, payload) {
  const p = payload && typeof payload === "object" ? payload : {};
  let r;
  if (action === "me" || action === "rooms" || action === "lounges") r = await api("hotel/" + action);
  else if (action === "room" || action === "lounge") r = await api("hotel/" + action + "?id=" + encodeURIComponent(hotelId(p.id)));
  else if (action === "save" || action === "lounge_save" || action === "sync") {
    if (JSON.stringify(p).length > (action === "sync" ? 4000 : 60000)) return { ok: false, status: 413 };
    r = await api(action === "save" ? "hotel/save" : action === "sync" ? "hotel/sync" : "hotel/lounge/save", p);
  } else if (action === "lounge_delete") r = await api("hotel/lounge/delete", { id: hotelId(p.id) });
  else return { ok: false, status: 0 };
  if (sessionDead(r)) forceLogin();
  return { ok: r.status === 200, status: r.status, body: r.body };
}
window.addEventListener("message", async (ev) => {
  const f = $("#hotel-frame");
  if (!S.hotelOpen || !f || ev.source !== f.contentWindow) return;
  const d = ev.data || {};
  if (d.a === "hotelQuit") closeHotel();
  else if (d.a === "hotelReady") {
    const nm = S.me ? (S.me.global_name || S.me.username) : "Admin";
    f.contentWindow.postMessage({ a: "init", remote: true, dev: false, achievements: {}, eggs: {}, themes: null, vars: {}, user: { name: nm, id: S.me ? S.me.id : "", admin: S.role === "admin" } }, "*");
  } else if (d.a === "hotelCall") {
    let r; try { r = await hotelCall(d.action, d.payload); } catch (e) { r = { ok: false, status: 0 }; }
    if (S.hotelOpen && f.contentWindow) f.contentWindow.postMessage(Object.assign({ a: "hotelResult", id: d.id }, r || { ok: false, status: 0 }), "*");
  }
});
// Gain de pièces et présence : seulement quand l'appli est visible
setInterval(() => {
  const f = $("#hotel-frame");
  if (S.hotelOpen && f && f.contentWindow) f.contentWindow.postMessage({ a: "presence", active: !document.hidden, dt: 5 }, "*");
}, 5000);

/* ---------- SERVEURS ---------- */
async function renderSrv(tk) {
  const needA = can("anomia");
  const [st, kbR, hl, pl, on] = await Promise.all([
    api("@status"), api("kbstatus"),
    needA ? api("health") : Promise.resolve(null), needA ? api("players") : Promise.resolve(null), needA ? api("online") : Promise.resolve(null)
  ]);
  if (stale(tk)) return;
  if ((hl && sessionDead(hl)) || sessionDead(kbR)) { forceLogin(); return; }
  const a = anomiaState(st), k = kbState(kbR);
  const h = hl && hl.status === 200 && hl.body ? hl.body.health : null;
  const names = {};
  ((on && on.body && on.body.players) || []).forEach((p) => { if (p.discordName) names[String(p.name).toLowerCase()] = p.discordName; });
  const players = (pl && pl.status === 200 && pl.body && pl.body.players) || [];

  setView(`
    <div class="card glass">
      <div class="srv-head"><img src="img/anomia.webp" alt=""><span class="nm">Anomia RP</span>${pill(a)}</div>
      <div class="grid2">
        <div class="stat"><b>${a.players == null ? "—" : a.players + (a.max ? "/" + a.max : "")}</b><span>Joueurs</span></div>
        <div class="stat"><b>${a.ping == null ? "—" : a.ping + " ms"}</b><span>Ping moyen</span></div>
        ${h ? `<div class="stat"><b>${esc(dur(h.uptimeSeconds))}</b><span>En ligne depuis</span></div>
        <div class="stat"><b>${h.resourcesStarted}/${h.resourcesTotal}</b><span>Ressources actives</span></div>` : ""}
      </div>
      ${h && h.recentStops && h.recentStops.length ? `<p class="tiny muted" style="margin:10px 0 2px">Derniers arrêts de ressources :</p>
        <div class="plist">${h.recentStops.slice(0, 4).map((s) => `<div class="p"><span>${esc(s.name)}</span><small>${esc(ago(s.secondsAgo))}</small></div>`).join("")}</div>` : ""}
      <div style="margin-top:12px">${can("anomia")
        ? `<button class="btn ${a.maint ? "ok" : "danger"} big" id="m-anomia">${a.maint ? "Désactiver la maintenance" : "Activer la maintenance"}</button>`
        : lockNote("Maintenance réservée aux admins Anomia.")}</div>
      ${can("anomia") ? `<div class="oxy" data-w="anomia"><p class="tiny muted">Contrôle du serveur…</p></div>` : ""}
    </div>

    ${can("anomia") ? `<div class="card glass"><h3>Joueurs connectés (${players.length})</h3>
      ${players.length ? `<input type="text" id="p-filter" placeholder="Rechercher un joueur…" style="margin-bottom:8px">
      <div class="plist" id="plist">${players.map((p) => { const nm = names[String(p.name).toLowerCase()] || p.name; return `<div class="p" data-n="${esc([nm, p.name, p.character, p.job].filter(Boolean).join(" ").toLowerCase())}"><span>${esc(nm)}<small>${esc([p.character, p.job ? p.job + (p.onDuty === false ? " (hors service)" : "") : ""].filter(Boolean).join(" · ") || "—")}</small></span><span style="text-align:right;flex:none"><small>#${esc(p.id)} · ${esc(p.ping)} ms</small>${can("anomia") ? `<button class="btn danger sm" style="margin-top:4px" data-kick="${esc(p.id)}" data-kn="${esc(nm)}">Exclure</button>` : ""}</span></div>`; }).join("")}</div>` : '<div class="muted">Personne en ligne.</div>'}
    </div>` : ""}

    <div class="card glass">
      <div class="srv-head"><img src="img/kb.webp" alt=""><span class="nm">KannibAventure</span>${pill(k)}</div>
      <div class="grid2">
        <div class="stat"><b>${k.players == null ? "—" : k.players + (k.max ? "/" + k.max : "")}</b><span>Joueurs</span></div>
        <div class="stat"><b>${esc(k.version || "—")}</b><span>Version</span></div>
      </div>
      <div style="margin-top:12px">${can("kb")
        ? `<button class="btn ${k.maint ? "ok" : "danger"} big" id="m-kb">${k.maint ? "Désactiver la maintenance" : "Activer la maintenance"}</button>`
        : lockNote("Maintenance réservée aux admins KannibAventure.")}</div>
      ${can("kb") ? `<div class="oxy" data-w="kb"><p class="tiny muted">Contrôle du serveur…</p></div>` : ""}
    </div>`);
  loadOxy();

  $$("[data-kick]").forEach((b) => b.addEventListener("click", () => openKick(b.dataset.kick, b.dataset.kn)));
  const f = $("#p-filter");
  if (f) f.addEventListener("input", () => { const q = f.value.trim().toLowerCase(); $$("#plist .p").forEach((r) => r.classList.toggle("hidden", !!q && !r.dataset.n.includes(q))); });
  const bindM = (id, route, now, label) => { const b = $(id); if (!b) return; b.onclick = async () => {
    const turnOn = !now;
    if (!(await confirmSheet({ title: (turnOn ? "Activer" : "Désactiver") + " la maintenance ?", text: turnOn ? label + " : seuls les admins pourront se connecter." : label + " : tout le monde pourra de nouveau se connecter.", ok: turnOn ? "Activer" : "Désactiver", danger: turnOn }))) return;
    b.disabled = true;
    const r = await api(route + (turnOn ? "/on" : "/off"));
    if (r.status === 200) { toast("Maintenance " + (turnOn ? "activée" : "désactivée") + " ✔", "ok"); setTimeout(() => render(true), 1500); }
    else { toast(errMsg(r), "bad"); b.disabled = false; }
  }; };
  bindM("#m-anomia", "maintenance", a.maint, "Anomia RP");
  bindM("#m-kb", "kbmaintenance", k.maint, "KannibAventure");
}


/* Contrôle du serveur (OxygenServ) : état, démarrer / redémarrer / arrêter, commande console. Réservé aux admins du serveur concerné. */
const OXY_STATE = { running: ["En ligne", "ok"], starting: ["Démarrage…", "warn"], stopping: ["Arrêt en cours…", "warn"], offline: ["Hors ligne", "bad"] };
async function loadOxy() {
  for (const w of ["anomia", "kb"]) {
    const box = document.querySelector('.oxy[data-w="' + w + '"]');
    if (!box) continue;
    const r = await api("oxy/status?server=" + w);
    if (!document.body.contains(box)) return;
    const b = r.body || {};
    if (r.status !== 200 || !b.ok) {
      box.innerHTML = `<p class="tiny muted" style="margin:10px 0 0">Contrôle du serveur indisponible${b.error === "oxy_not_configured" ? " (clé OxygenServ non configurée côté serveur)" : " pour le moment"}.</p>`;
      continue;
    }
    const st = OXY_STATE[b.state] || [String(b.state || "?"), ""];
    const gb = (x) => (typeof x === "number" ? (x / 1073741824).toFixed(1) + " Go" : "—");
    box.innerHTML = `<h4 style="margin:14px 0 6px">Contrôle du serveur</h4>
      <div class="plist"><div class="p"><span>État</span><b>${esc(st[0])}</b></div><div class="p"><span>CPU</span><b>${typeof b.cpu === "number" ? Math.round(b.cpu) + " %" : "—"}</b></div><div class="p"><span>Mémoire</span><b>${gb(b.ram)}</b></div></div>
      <div class="grid2" style="margin-top:8px">
        <button class="btn ok" data-sig="start">Démarrer</button>
        <button class="btn" data-sig="restart">Redémarrer</button>
        <button class="btn danger" data-sig="stop">Arrêter</button>
        <button class="btn danger" data-sig="kill">Forcer l'arrêt</button>
      </div>
      <div class="row" style="gap:6px;margin-top:8px"><input type="text" class="oxy-cmd" placeholder="Commande console…" maxlength="200" style="flex:1"><button class="btn sm oxy-send">Envoyer</button></div>`;
    const name = w === "kb" ? "KannibAventure" : "Anomia RP";
    const LABEL = { start: "Démarrer", restart: "Redémarrer", stop: "Arrêter", kill: "Forcer l'arrêt de" };
    box.querySelectorAll("[data-sig]").forEach((btn) => btn.addEventListener("click", async () => {
      const sig = btn.dataset.sig;
      const ok = await confirmSheet({ title: LABEL[sig] + " " + name + " ?", text: sig === "restart" ? "Les joueurs connectés seront déconnectés." : sig === "start" ? "Le serveur va démarrer." : sig === "kill" ? "Coupe le serveur immédiatement, sans sauvegarde. À n'utiliser que s'il est bloqué." : "Les joueurs connectés seront déconnectés.", ok: LABEL[sig], danger: sig !== "start" });
      if (!ok) return;
      btn.disabled = true;
      const x = await api("oxy/power?server=" + w + "&signal=" + sig);
      if (x.status === 200 && x.body && x.body.ok) { toast("Ordre envoyé ✔", "ok"); setTimeout(loadOxy, 4000); } else { toast(errMsg(x), "bad"); }
      btn.disabled = false;
    }));
    const send = box.querySelector(".oxy-send"), inp = box.querySelector(".oxy-cmd");
    send.addEventListener("click", async () => {
      const cmd = inp.value.trim(); if (!cmd) return;
      if (!(await confirmSheet({ title: "Envoyer la commande ?", text: cmd, ok: "Envoyer", danger: false }))) return;
      const x = await api("oxy/command?server=" + w + "&cmd=" + encodeURIComponent(cmd));
      if (x.status === 200 && x.body && x.body.ok) { toast("Commande envoyée ✔", "ok"); inp.value = ""; } else toast(errMsg(x), "bad");
    });
  }
}

function openKick(id, name) {
  const reasons = ["Insultes / propos déplacés", "Non-respect du règlement", "Triche / abus", "Spam vocal ou texte", "Comportement hors RP"];
  openSheet(`<h2>Exclure ${esc(name)} ?</h2>
    <p class="muted" style="margin:0">Le joueur est déconnecté du serveur avec le motif affiché. Ce n'est pas un bannissement : il peut se reconnecter.</p>
    <label class="f">Motif</label>
    <div class="row" style="flex-wrap:wrap;gap:6px" id="k-chips">${reasons.map((r) => `<button class="btn sm" data-r="${esc(r)}">${esc(r)}</button>`).join("")}</div>
    ${field("f-reason", "Motif (modifiable)", 120)}
    <div class="actions"><button class="btn" id="f-no">Annuler</button><button class="btn danger" id="f-ok">Exclure</button></div>`);
  wireCount("f-reason", 120);
  $$("#k-chips [data-r]").forEach((c) => c.addEventListener("click", () => { $("#f-reason").value = c.dataset.r; $("#f-reason").dispatchEvent(new Event("input")); }));
  $("#f-no").onclick = closeSheet;
  $("#f-ok").onclick = async () => {
    const reason = $("#f-reason").value.trim();
    if (!reason) return toast("Indique un motif", "bad");
    const b = $("#f-ok"); b.disabled = true; b.textContent = "Exclusion…";
    const r = await api("players/kick?id=" + encodeURIComponent(id) + "&reason=" + encodeURIComponent(reason));
    if (r.status === 200) { closeSheet(); toast(name + " a été exclu ✔", "ok"); setTimeout(() => render(true), 800); }
    else { toast(r.body && r.body.error === "not_found" ? "Ce joueur n'est plus connecté." : errMsg(r), "bad"); b.disabled = false; b.textContent = "Exclure"; }
  };
}

/* ---------- INFOS ---------- */
async function renderInfo(tk) {
  const [staff, rules, kbr, keys, chg] = await Promise.all(["staff.json", "rules.json", "kb-rules.json", "keybinds.json", "changelog.json"].map(loadJson));
  if (stale(tk)) return;
  const nm = S.me ? esc(S.me.global_name || S.me.username) : "—";
  const scopes = Object.keys(S.scopes).filter((x) => S.scopes[x]).map((x) => SCOPE_NAMES[x]).filter(Boolean);
  const acc = (title, inner) => `<details class="acc glass"><summary>${title}</summary><div class="in">${inner}</div></details>`;
  const keyBlock = (srv) => ((keys && keys.servers && keys.servers[srv] && keys.servers[srv].groups) || []).map((g) => `<p style="margin:10px 0 4px"><b>${esc(g.title)}</b></p>` + (g.keys || []).map((x) => `<div style="padding:3px 0"><span class="kbd">${esc(x.key)}</span>${esc(x.action)}</div>`).join("")).join("") || '<span class="muted">Liste à venir.</span>';
  setView(`
    <div class="card glass"><h3>Mon compte</h3>
      <div class="plist"><div class="p"><span>Discord</span><b>${nm}</b></div><div class="p"><span>Rôle</span><b>Admin</b></div><div class="p"><span>Périmètres</span><b>${esc(scopes.join(", ") || "—")}</b></div><div class="p"><span>Version de l'appli</span><b>${esc(N && N.appVersion ? N.appVersion() : "—")}</b></div></div>
      <button class="btn danger big" id="logout" style="margin-top:12px">Se déconnecter</button></div>
    ${acc("Équipe", (staff || []).map((s) => `<div style="padding:7px 0;border-top:1px solid var(--line)"><b>${esc(s.name)}</b> <span class="pill">${esc(s.role)}</span><div class="muted tiny">${esc(s.bio)}</div></div>`).join(""))}
    ${acc("Règlement Anomia", `<div class="rules">${esc(rules && rules.content)}</div>`)}
    ${acc("Règlement KannibAventure", `<div class="rules">${esc(kbr && kbr.content)}</div>`)}
    ${acc("Touches Anomia", keyBlock("anomia"))}
    ${acc("Touches KannibAventure", keyBlock("kannibaventure"))}
    ${acc("Nouveautés du launcher", (chg || []).slice(0, 8).map((c) => `<div class="chg"><b>${esc(c.version)} · ${esc(c.date)}</b><span class="muted tiny">${esc(c.title)}</span><ul>${(c.items || []).map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join(""))}
    ${acc("Liens utiles", `<div class="grid2"><button class="btn" data-url="https://discord.gg/nABGrX9Hu2">Discord Kannibal Team</button><button class="btn" data-url="https://www.twitch.tv/b2obi64">Twitch B2OBI64</button></div>`)}`);
  $("#logout").onclick = async () => { if (await confirmSheet({ title: "Se déconnecter ?", text: "Tu devras te reconnecter avec Discord.", ok: "Se déconnecter", danger: true })) forceLogin("Déconnecté."); };
  $$("[data-url]").forEach((b) => b.addEventListener("click", () => { if (N) N.openUrl(b.dataset.url); }));
}

window.addEventListener("DOMContentLoaded", boot);
