"use strict";
/* Kannibal Admin — onglet « Plus » : musique, amis, profil et succès, KannibAventure, mini-jeux, notes, infos.
   Charge après app.js et réutilise ses outils (api, loadJson, toast, openSheet, confirmSheet, setView…). */

const MORE = [
  { k: "music", ic: "♪", t: "Musique", d: "Les albums du launcher" },
  { k: "friends", ic: "☺", t: "Amis", d: "Demandes et joueurs en ligne" },
  { k: "profile", ic: "★", t: "Profil et succès", d: "Ton compte et tes objectifs" },
  { k: "kb", ic: "▦", t: "KannibAventure", d: "Carte, mods et succès" },
  { k: "games", ic: "◆", t: "Mini-jeux", d: "Qub3z et Galaxor" },
  { k: "notes", ic: "✎", t: "Notes", d: "Bloc-notes de l'équipe" },
  { k: "info", ic: "i", t: "Infos", d: "Équipe, règlements, touches" }
];
const MORE_TITLE = Object.fromEntries(MORE.map((m) => [m.k, m.t]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage indisponible */ } }
};
const fmtN = (n) => Number(n || 0).toLocaleString("fr-FR");
const backBtn = () => `<button class="btn sm back" id="m-back">← Plus</button>`;
function wireBack() { const b = $("#m-back"); if (b) b.onclick = () => { S.sub = null; render(true); }; }

async function renderMore(tk) {
  if (S.sub && MORE_TITLE[S.sub]) {
    $("#top-title").textContent = MORE_TITLE[S.sub];
    const fn = { music: subMusic, friends: subFriends, profile: subProfile, kb: subKb, games: subGames, notes: subNotes, info: renderInfo }[S.sub];
    await fn(tk);
    if (!stale(tk)) { if (S.sub === "music") { /* retour géré par la page */ } else if (S.sub !== "info") wireBack(); else { $("#view").insertAdjacentHTML("afterbegin", backBtn()); wireBack(); } }
    return;
  }
  $("#top-title").textContent = "Plus";
  setView(`<div class="menu">${MORE.map((m) => `<button data-k="${m.k}"><span class="ic">${m.ic}</span>${m.t}<small>${m.d}</small></button>`).join("")}</div>`);
  $$(".menu button").forEach((b) => b.addEventListener("click", () => go("more", b.dataset.k)));
}

/* ================= MUSIQUE ================= */
const MU = { data: null, audio: null, queue: [], idx: -1, album: null, playing: false };
const muUrl = (rel) => (/^https:\/\//i.test(rel || "") ? rel : ((MU.data && MU.data.base) || "") + (rel || ""));
async function muLoad() {
  if (!MU.data) MU.data = (await loadJson("music.json")) || { base: "", albums: [] };
  MU.data.albums = (MU.data.albums || []).filter((a) => a && a.id && Array.isArray(a.tracks) && a.tracks.length);
  return MU.data;
}
function muEnsureAudio() {
  if (MU.audio) return MU.audio;
  const a = new Audio(); a.preload = "none"; MU.audio = a;
  a.addEventListener("ended", () => muNext(true));
  a.addEventListener("play", () => { MU.playing = true; muMini(); });
  a.addEventListener("pause", () => { MU.playing = false; muMini(); });
  a.addEventListener("timeupdate", () => { const i = $("#mini .bar i"); if (i && a.duration) i.style.width = (100 * a.currentTime / a.duration) + "%"; const r = $("#np-seek"); if (r && !r.dataset.drag && a.duration) { r.max = Math.floor(a.duration); r.value = Math.floor(a.currentTime); const t = $("#np-time"); if (t) t.textContent = mmss(a.currentTime) + " / " + mmss(a.duration); } });
  a.addEventListener("error", () => { toast("Lecture impossible (réseau ?)", "bad"); MU.playing = false; muMini(); });
  return a;
}
const mmss = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
function muPlay(album, i) {
  const a = muEnsureAudio();
  MU.album = album; MU.queue = album.tracks; MU.idx = i;
  a.src = muUrl(MU.queue[i].file);
  const p = a.play(); if (p && p.catch) p.catch(() => toast("Lecture refusée", "bad"));
  muMini();
}
function muNext(auto) {
  if (!MU.album) return;
  let n = MU.idx + 1;
  if (n >= MU.queue.length) { if (auto) { MU.playing = false; muMini(); return; } n = 0; }
  muPlay(MU.album, n); if (S.tab === "more" && S.sub === "music") paintMusic();
}
function muPrev() { if (!MU.album) return; if (MU.audio.currentTime > 4) { MU.audio.currentTime = 0; return; } muPlay(MU.album, (MU.idx - 1 + MU.queue.length) % MU.queue.length); if (S.tab === "more" && S.sub === "music") paintMusic(); }
function muToggle() { const a = MU.audio; if (!a || !a.src) return; if (a.paused) a.play().catch(() => {}); else a.pause(); }
function muMini() {
  const el = $("#mini"); if (!el) return;
  const t = MU.queue[MU.idx];
  if (!t || (S.tab === "more" && S.sub === "music" && S.np)) { el.classList.add("hidden"); document.body.classList.remove("has-mini"); return; }
  el.classList.remove("hidden"); document.body.classList.add("has-mini");
  el.innerHTML = `<div class="cov" id="mini-cov"></div><div class="t" id="mini-open"><b>${esc(t.title)}</b><small>${esc(MU.album.artist || MU.album.title)}</small></div>
    <button class="ctl" id="mini-prev" aria-label="Précédent">⏮</button><button class="ctl big" id="mini-pp" style="width:44px;height:44px;font-size:16px" aria-label="Lecture">${MU.playing ? "❚❚" : "▶"}</button><button class="ctl" id="mini-next" aria-label="Suivant">⏭</button><div class="bar"><i></i></div>`;
  $("#mini-cov").style.backgroundImage = `url("${muUrl(MU.album.cover).replace(/"/g, "%22")}")`;
  $("#mini-pp").onclick = muToggle; $("#mini-next").onclick = () => muNext(false); $("#mini-prev").onclick = muPrev;
  $("#mini-open").onclick = () => { S.np = true; go("more", "music"); };
  const a = MU.audio; if (a && a.duration) { const i = $("#mini .bar i"); if (i) i.style.width = (100 * a.currentTime / a.duration) + "%"; }
}
function paintMusic() {
  const d = MU.data;
  if (S.np && MU.album) {
    const t = MU.queue[MU.idx];
    setView(`${backBtn()}<div class="card glass np"><div class="cov" id="np-cov"></div><h3 style="justify-content:center">${esc(t.title)}</h3><div class="muted tiny" style="text-align:center">${esc(MU.album.artist || "")} · ${esc(MU.album.title)}</div>
      <input type="range" id="np-seek" min="0" max="${t.duration || 100}" value="0" style="margin-top:14px"><div class="muted tiny" id="np-time" style="text-align:center">0:00</div>
      <div class="row"><button class="ctl" id="np-prev">⏮</button><button class="ctl big" id="np-pp">${MU.playing ? "❚❚" : "▶"}</button><button class="ctl" id="np-next">⏭</button></div>
      <div class="row" style="margin-top:14px"><span class="muted tiny">Volume</span><input type="range" id="np-vol" min="0" max="100" value="${Math.round((MU.audio.volume || 1) * 100)}"></div>
      <button class="btn big" id="np-list" style="margin-top:12px">Voir l'album</button></div>`);
    $("#np-cov").style.backgroundImage = `url("${muUrl(MU.album.cover).replace(/"/g, "%22")}")`;
    $("#m-back").onclick = () => { S.np = false; S.sub = null; render(true); muMini(); };
    $("#np-pp").onclick = () => { muToggle(); setTimeout(paintMusic, 120); };
    $("#np-next").onclick = () => muNext(false); $("#np-prev").onclick = muPrev;
    $("#np-vol").oninput = (e) => { MU.audio.volume = e.target.value / 100; };
    const sk = $("#np-seek"); sk.addEventListener("input", () => { sk.dataset.drag = "1"; }); sk.addEventListener("change", () => { MU.audio.currentTime = Number(sk.value); delete sk.dataset.drag; });
    $("#np-list").onclick = () => { S.np = false; S.alb = MU.album.id; paintMusic(); muMini(); };
    return;
  }
  if (S.alb) {
    const al = d.albums.find((x) => x.id === S.alb);
    if (al) {
      setView(`${backBtn()}<div class="card glass"><div class="row"><div class="avatar" id="alb-cov" style="width:84px;height:84px;border-radius:18px"></div><div style="min-width:0"><h3 style="margin:0">${esc(al.title)}</h3><div class="muted tiny">${esc(al.artist || "")}${al.source ? " · " + esc(al.source) : ""}</div><div class="muted tiny">${al.tracks.length} titre${al.tracks.length > 1 ? "s" : ""}</div></div></div>
        <button class="btn primary big" id="alb-play" style="margin-top:12px">▶ Tout lire</button></div>
        <div class="card glass">${al.tracks.map((t, i) => `<div class="track ${MU.album && MU.album.id === al.id && MU.idx === i ? "on" : ""}" data-i="${i}"><span class="n">${i + 1}</span><div class="t"><b>${esc(t.title)}</b></div><span class="d">${t.duration ? mmss(t.duration) : ""}</span></div>`).join("")}</div>`);
      $("#alb-cov").style.backgroundImage = `url("${muUrl(al.cover).replace(/"/g, "%22")}")`;
      $("#m-back").onclick = () => { S.alb = null; paintMusic(); };
      $("#alb-play").onclick = () => { muPlay(al, 0); paintMusic(); };
      $$(".track").forEach((r) => r.addEventListener("click", () => { muPlay(al, Number(r.dataset.i)); paintMusic(); }));
      return;
    }
  }
  setView(`${backBtn()}<div class="albums" style="margin-top:4px">${d.albums.map((al) => `<button class="album" data-id="${esc(al.id)}"><div class="cov" data-c="${esc(al.cover)}"></div><b>${esc(al.title)}</b><small>${esc(al.artist || "")} · ${al.tracks.length} titre${al.tracks.length > 1 ? "s" : ""}</small></button>`).join("") || '<div class="empty">Aucun album.</div>'}</div>
    <p class="muted tiny" style="margin-top:14px">La lecture s'arrête si tu quittes l'appli. Les albums réservés aux abonnés sont ouverts aux admins.</p>`);
  $$(".album .cov").forEach((c) => { c.style.backgroundImage = `url("${muUrl(c.dataset.c).replace(/"/g, "%22")}")`; });
  $$(".album").forEach((b) => b.addEventListener("click", () => { S.alb = b.dataset.id; paintMusic(); }));
  $("#m-back").onclick = () => { S.sub = null; S.alb = null; render(true); };
}
async function subMusic(tk) {
  await muLoad(); if (stale(tk)) return;
  paintMusic(); muMini();
}

/* ================= AMIS ================= */
const PLACE = { launcher: "Launcher", anomia: "Anomia", kb: "KannibAventure" };
const FR_ERR = { not_found: "Joueur introuvable.", self: "C'est toi !", ambiguous: "Plusieurs joueurs correspondent : choisis dans la liste.", already_friends: "Vous êtes déjà amis.", discord_required: "Connexion Discord requise." };
async function frCall(action, q) { return api("friends/" + action + (q ? "?" + q : "")); }
async function subFriends(tk) {
  const r = await frCall("list");
  if (stale(tk)) return;
  if (r.status !== 200 || !r.body) { setView(`${backBtn()}${lockNote("Les amis ne sont pas joignables pour l'instant.")}`); return; }
  const b = r.body, fr = b.friends || [], inc = b.incoming || [], out = b.outgoing || [];
  const row = (f, acts) => `<div class="fr-row"><i class="dot ${f.online ? "on" : ""}"></i><div class="nm"><b>${esc(f.name)}</b><small>${f.online ? "En ligne" + (f.s && PLACE[f.s] ? " · " + esc(PLACE[f.s]) : "") : "Hors ligne"}</small></div>${acts}</div>`;
  setView(`${backBtn()}
    <div class="card glass"><h3>Ajouter un ami</h3><div class="row"><input id="fr-name" class="inp" placeholder="Pseudo Discord" maxlength="40" style="flex:1"><button class="btn primary" id="fr-add">Ajouter</button></div><div class="muted tiny" id="fr-msg" style="margin-top:6px"></div></div>
    ${inc.length ? `<div class="card glass"><h3>Demandes reçues <span class="pill warn"><i></i>${inc.length}</span></h3>${inc.map((f) => row({ name: f.name }, `<button class="btn ok sm" data-a="accept" data-u="${esc(f.uid)}">Accepter</button><button class="btn danger sm" data-a="decline" data-u="${esc(f.uid)}">Refuser</button>`)).join("")}</div>` : ""}
    <div class="card glass"><h3>Mes amis <span class="muted tiny">${fr.filter((f) => f.online).length}/${fr.length} en ligne</span></h3>${fr.map((f) => row(f, `<button class="btn danger sm" data-a="remove" data-u="${esc(f.uid)}">Retirer</button>`)).join("") || '<div class="empty" style="padding:14px">Aucun ami pour le moment.</div>'}</div>
    ${out.length ? `<div class="card glass"><h3>Demandes envoyées</h3>${out.map((f) => row({ name: f.name }, `<button class="btn sm" data-a="cancel" data-u="${esc(f.uid)}">Annuler</button>`)).join("")}</div>` : ""}
    <div class="card glass"><h3>Annuaire</h3><input id="fr-q" class="inp" placeholder="Chercher un joueur…" style="width:100%"><div id="fr-dir" class="muted tiny" style="margin-top:8px">Chargement…</div></div>`);
  const msg = (t, bad) => { const m = $("#fr-msg"); if (m) { m.textContent = t; m.style.color = bad ? "var(--bad)" : "var(--ok)"; } };
  const act = async (a, q) => { const x = await frCall(a, q); if (x.status === 200 && x.body && !x.body.error) { render(false); return true; } const e = x.body && x.body.error; toast(FR_ERR[e] || "Action impossible.", "bad"); return false; };
  $("#fr-add").onclick = async () => { const n = $("#fr-name").value.trim(); if (!n) return; const x = await frCall("add", "name=" + encodeURIComponent(n)); if (x.status === 200 && x.body && !x.body.error) { msg("Demande envoyée.", false); render(false); } else msg(FR_ERR[x.body && x.body.error] || "Impossible d'ajouter.", true); };
  $$("[data-a]").forEach((bt) => bt.addEventListener("click", () => act(bt.dataset.a, "uid=" + encodeURIComponent(bt.dataset.u))));
  const d = await frCall("directory");
  if (stale(tk)) return;
  const members = (d.body && d.body.members) || [];
  const paint = () => {
    const q = ($("#fr-q").value || "").toLowerCase();
    const list = members.filter((m) => !q || String(m.name).toLowerCase().includes(q)).slice(0, 40);
    $("#fr-dir").innerHTML = list.map((m) => `<div class="fr-row"><i class="dot ${m.on ? "on" : ""}"></i><div class="nm"><b style="color:var(--ink)">${esc(m.name)}</b></div>${m.rel === "f" ? '<span class="pill ok"><i></i>Ami</span>' : m.rel === "o" ? '<span class="pill">Envoyée</span>' : m.rel === "i" ? '<span class="pill warn">Reçue</span>' : `<button class="btn sm" data-add="${esc(m.uid)}">Ajouter</button>`}</div>`).join("") || "Personne.";
    $$("[data-add]").forEach((bt) => bt.addEventListener("click", async () => { const x = await frCall("add", "uid=" + encodeURIComponent(bt.dataset.add)); if (x.status === 200 && !(x.body && x.body.error)) { toast("Demande envoyée", "ok"); render(false); } else toast(FR_ERR[x.body && x.body.error] || "Impossible.", "bad"); }));
  };
  paint(); $("#fr-q").addEventListener("input", paint);
}

/* ================= PROFIL ET SUCCÈS ================= */
const RAR = { bronze: "Bronze", silver: "Argent", gold: "Or", platinum: "Platine", diamond: "Diamant" };
async function subProfile(tk) {
  const [list] = await Promise.all([loadJson("achievements.json")]);
  if (stale(tk)) return;
  const me = S.me || {};
  const nm = esc(me.global_name || me.username || "—");
  const av = me.id && me.avatar ? `https://cdn.discordapp.com/avatars/${encodeURIComponent(me.id)}/${encodeURIComponent(me.avatar)}.png?size=128` : "";
  const scopes = Object.keys(S.scopes).filter((x) => S.scopes[x]).map((x) => SCOPE_NAMES[x]).filter(Boolean);
  const nSteps = (list || []).length;
  setView(`${backBtn()}
    <div class="card glass"><div class="row"><div class="avatar" id="pf-av"></div><div style="min-width:0"><h3 style="margin:0">${nm}</h3><div class="muted tiny">@${esc(me.username || "")}</div><div style="margin-top:6px"><span class="pill ok"><i></i>Admin</span></div></div></div>
      <div class="plist" style="margin-top:12px"><div class="p"><span>Périmètres</span><b>${esc(scopes.join(", ") || "—")}</b></div><div class="p"><span>Version de l'appli</span><b>${esc(N && N.appVersion ? N.appVersion() : "—")}</b></div></div></div>
    <div class="card glass"><h3>Succès Anomia <span class="muted tiny">${nSteps} objectifs</span></h3><p class="muted tiny" style="margin:0 0 10px">La progression se suit dans le launcher sur PC (elle dépend de ta partie en jeu). Voici le catalogue.</p>
      <div class="ach">${(list || []).map((a) => `<div class="r-${esc(a.rarity)}"><b>${esc(a.label)}</b>${esc(a.description || "")}<br><small class="muted">${esc(RAR[a.rarity] || a.rarity || "")}</small></div>`).join("")}</div></div>`);
  if (av) { const im = new Image(); im.onload = () => { const e = $("#pf-av"); if (e) e.style.backgroundImage = `url("${av}")`; }; im.src = av; }
  const e = $("#pf-av"); if (e && !av) { e.style.display = "grid"; e.style.placeItems = "center"; e.style.font = "700 28px Display"; e.textContent = (me.username || "?").slice(0, 1).toUpperCase(); }
}

/* ================= KANNIBAVENTURE ================= */
async function subKb(tk) {
  const sec = S.kbSeg || "mods";
  const [mi, adv, faq] = await Promise.all(["kb-modsinfo.json", "kb-advancements.json", "kb-faq.json"].map(loadJson));
  if (stale(tk)) return;
  const tabs = `<div class="seg" id="seg-kb">${[["mods", "Mods"], ["succes", "Succès"], ["faq", "FAQ"]].map(([k, l]) => `<button data-s="${k}" class="${sec === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  let body = "";
  if (sec === "mods") {
    const mods = (mi && mi.mods) || [];
    body = `<p class="muted tiny">${esc((mi && mi.notes) || "")}</p>` + mods.map((m) => `<div class="card glass" style="padding:12px"><b>${esc(m.name)}</b><div class="muted tiny" style="margin-top:3px">${esc(m.description || "")}</div></div>`).join("");
  } else if (sec === "faq") {
    body = (faq || []).map((q) => `<details class="acc glass"><summary>${esc(q.q)}</summary><div class="in">${esc(q.a)}</div></details>`).join("");
  } else {
    const pseudo = store.get("kadminKbName", "");
    body = `<div class="card glass"><h3>Succès d'un joueur</h3><div class="row"><input id="kb-name" class="inp" placeholder="Pseudo Minecraft" maxlength="20" value="${esc(pseudo)}" style="flex:1"><button class="btn primary" id="kb-go">Voir</button></div><div id="kb-res" class="muted tiny" style="margin-top:10px">Entre un pseudo pour voir ses succès Minecraft obtenus sur le serveur.</div></div>`;
  }
  setView(`<div class="row" style="margin-bottom:12px">${backBtn().replace('class="btn sm back"', 'class="btn sm"')}<button class="btn primary sm" id="kb-map" style="margin-left:auto">Ouvrir la carte</button></div>${tabs}<div style="margin-top:12px">${body}</div>`);
  $("#kb-map").onclick = () => { if (N && N.openMap) N.openMap(); };
  $$("#seg-kb button").forEach((b) => b.addEventListener("click", () => { S.kbSeg = b.dataset.s; render(false); }));
  if (sec === "succes") {
    const run = async () => {
      const n = $("#kb-name").value.trim(); if (!/^[A-Za-z0-9_]{2,16}$/.test(n)) { $("#kb-res").textContent = "Pseudo invalide."; return; }
      store.set("kadminKbName", n); $("#kb-res").textContent = "Recherche…";
      const r = await api("kbach?name=" + encodeURIComponent(n));
      if (!r.body || r.status !== 200) { $("#kb-res").textContent = "Serveur injoignable."; return; }
      if (!r.body.found) { $("#kb-res").textContent = "Aucune donnée pour ce joueur."; return; }
      const got = new Set(r.body.adv || []);
      const defs = adv || [];
      const done = defs.filter((d) => got.has(d.adv));
      $("#kb-res").innerHTML = `<b style="color:var(--ink)">${done.length} / ${defs.length} succès</b> · ${esc(dur(Math.round((r.body.playTicks || 0) / 20)))} de jeu<div class="ach" style="margin-top:10px">${done.slice(0, 60).map((d) => `<div class="r-${esc(d.rarity)}"><b>${esc(d.label)}</b>${esc(d.description || "")}</div>`).join("") || "Aucun pour l'instant."}</div>`;
    };
    $("#kb-go").onclick = run; if ($("#kb-name").value) run();
  }
}

/* ================= MINI-JEUX ================= */
const GAMES = {
  qub3z: { name: "Qub3z", pad: [["left", "◀"], ["right", "▶"], ["down", "▼"], ["rot", "⟳"], ["drop", "⤓"]] },
  galaxor: { name: "Galaxor", pad: [["left", "◀"], ["right", "▶"], ["fire", "TIR", "wide"]] }
};
async function subGames(tk) {
  setView(`${backBtn()}
    <div class="menu">${Object.entries(GAMES).map(([k, g]) => `<button data-g="${k}"><span class="ic">◆</span>${g.name}<small>Touches à l'écran</small></button>`).join("")}</div>
    <div class="card glass" style="margin-top:14px"><div class="seg" id="seg-gb">${Object.entries(GAMES).map(([k, g]) => `<button data-s="${k}" class="${(S.gb || "qub3z") === k ? "on" : ""}">${g.name}</button>`).join("")}</div><div id="gb" style="margin-top:10px" class="muted">Chargement…</div></div>
    <p class="muted tiny">Le score se compte si ton compte Discord a le rôle abonné Twitch, comme sur le launcher.</p>`);
  $$(".menu button").forEach((b) => b.addEventListener("click", () => openGame(b.dataset.g)));
  $$("#seg-gb button").forEach((b) => b.addEventListener("click", () => { S.gb = b.dataset.s; render(false); }));
  const g = S.gb || "qub3z";
  const r = await api("arcade/scores?game=" + g);
  if (stale(tk)) return;
  const el = $("#gb"); if (!el) return;
  if (r.status === 403) { el.textContent = "Classement réservé aux abonnés Twitch."; return; }
  if (r.status === 401) { el.textContent = "Connexion Discord requise."; return; }
  const top = (r.body && r.body.top) || [];
  el.innerHTML = top.length ? `<ol class="board">${top.slice(0, 10).map((e) => `<li class="${e.me ? "me" : ""}"><span class="n">${esc(e.name)}</span><b>${fmtN(e.score)}</b></li>`).join("")}</ol>${r.body.rank ? `<div class="tiny" style="margin-top:6px">Ton meilleur : ${fmtN(r.body.mine)} · #${r.body.rank}</div>` : ""}` : "Aucun score pour l'instant.";
}
function fitGame() {
  const st = $("#game-stage"), f = $("#game-frame"); if (!st || !f) return;
  const k = Math.max(0.2, Math.min((st.clientWidth - 8) / 800, (st.clientHeight - 8) / 640));
  f.style.width = "800px"; f.style.height = "640px"; f.style.transform = `scale(${k})`;
  f.style.margin = `${-(640 - 640 * k) / 2}px ${-(800 - 800 * k) / 2}px`;
}
function openGame(game) {
  const g = GAMES[game]; if (!g) return;
  S.gameOpen = game;
  $("#game-title").textContent = g.name; $("#game-score").textContent = "";
  $("#game-full").classList.remove("hidden");
  if (MU.audio && !MU.audio.paused) MU.audio.pause();
  const send = (m) => { try { $("#game-frame").contentWindow.postMessage(m, "*"); } catch (e) { /* jeu pas prêt */ } };
  $("#game-pad").innerHTML = g.pad.map(([k, l, c]) => `<button class="pb ${c || ""}" data-k="${k}">${l}</button>`).join("") + `<button class="pb wide" data-k="accept" style="font-size:15px">REJOUER</button>`;
  $$("#game-pad .pb").forEach((b) => {
    const k = b.dataset.k;
    const dn = (e) => { e.preventDefault(); b.classList.add("on"); send({ a: "key", k, s: true }); };
    const up = (e) => { e.preventDefault(); b.classList.remove("on"); send({ a: "key", k, s: false }); };
    b.addEventListener("pointerdown", dn); b.addEventListener("pointerup", up); b.addEventListener("pointercancel", up); b.addEventListener("pointerleave", up);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  });
  const f = $("#game-frame");
  f.onload = () => { fitGame(); send({ a: "start" }); };
  f.src = `arcade/${game}.html?mode=game&res=launcher`;
  fitGame();
}
function closeGame() {
  S.gameOpen = null; $("#game-full").classList.add("hidden"); $("#game-frame").src = "about:blank";
  if (S.tab === "more" && S.sub === "games") render(false);
}
window.addEventListener("resize", fitGame);
window.addEventListener("message", async (ev) => {
  const f = $("#game-frame"); const d = ev.data || {};
  if (!f || !S.gameOpen || ev.source !== f.contentWindow) return;
  if (d.a === "arcadeQuit") { closeGame(); return; }
  if (d.a !== "arcadeScore" || d.game !== S.gameOpen) return;
  const score = Math.floor(Number(d.score) || 0); if (score <= 0) return;
  const el = $("#game-score"); el.textContent = "Envoi du score…";
  const r = await api(`arcade/submit?game=${encodeURIComponent(S.gameOpen)}&score=${score}&level=${Math.floor(Number(d.level) || 0)}`);
  if (r.status === 200 && r.body) el.textContent = `${fmtN(score)} pts · #${r.body.rank}${r.body.saved ? " · Record !" : ""}`;
  else if (r.status === 403) el.textContent = "Score non compté (réservé aux abonnés).";
  else if (r.status === 429) el.textContent = "Score non envoyé (trop rapide).";
  else el.textContent = "Score non envoyé.";
});
document.addEventListener("DOMContentLoaded", () => { const q = $("#game-quit"); if (q) q.onclick = closeGame; });

/* ================= NOTES ================= */
async function subNotes(tk) {
  const notes = store.get("kadminNotes", []);
  setView(`${backBtn()}<div class="row" style="margin-bottom:12px"><button class="btn primary" id="n-new">＋ Nouvelle note</button></div>
    ${notes.map((n) => `<div class="note" data-id="${esc(n.id)}"><b>${esc(n.t || "Sans titre")}</b><p>${esc(n.b)}</p><div class="muted tiny" style="margin-top:4px">${esc(dateFr(Math.floor(n.ts / 1000)))}</div></div>`).join("") || '<div class="empty">Aucune note. Elles restent sur ce téléphone.</div>'}`);
  const edit = (n) => {
    openSheet(`<h3>${n ? "Modifier la note" : "Nouvelle note"}</h3><label class="f">Titre</label><input id="nt" class="inp" maxlength="60" value="${esc(n ? n.t : "")}"><label class="f">Texte</label><textarea id="nb" class="inp" rows="7" maxlength="2000">${esc(n ? n.b : "")}</textarea>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="ns" style="flex:1">Enregistrer</button>${n ? '<button class="btn danger" id="nd">Supprimer</button>' : ""}<button class="btn" id="nc">Annuler</button></div>`);
    $("#nc").onclick = closeSheet;
    $("#ns").onclick = () => {
      const t = $("#nt").value.trim(), b = $("#nb").value.trim(); if (!t && !b) return toast("Note vide", "bad");
      const all = store.get("kadminNotes", []);
      if (n) { const x = all.find((y) => y.id === n.id); if (x) { x.t = t; x.b = b; x.ts = Date.now(); } } else all.unshift({ id: "n" + Date.now(), t, b, ts: Date.now() });
      store.set("kadminNotes", all); closeSheet(); render(false);
    };
    if (n) $("#nd").onclick = async () => { if (await confirmSheet({ title: "Supprimer la note ?", text: "Cette action est définitive.", ok: "Supprimer", danger: true })) { store.set("kadminNotes", store.get("kadminNotes", []).filter((y) => y.id !== n.id)); closeSheet(); render(false); } };
  };
  $("#n-new").onclick = () => edit(null);
  $$(".note").forEach((el) => el.addEventListener("click", () => edit(notes.find((n) => n.id === el.dataset.id))));
}
