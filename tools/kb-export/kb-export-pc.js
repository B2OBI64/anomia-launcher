"use strict";
/*
  KannibAventure — export des succès Minecraft depuis TON PC (pas de console serveur nécessaire).
  1. Télécharge par FTP ou SFTP les fichiers d'avancements, de stats et usercache.json du serveur Minecraft.
  2. Les envoie au serveur FiveM (route kbpush de b2_staffpanel).
  Config : kb-export.config.json (à côté de ce fichier). Le mot de passe reste sur ton PC.
  Usage : node kb-export-pc.js          -> un envoi
          node kb-export-pc.js --loop   -> un envoi toutes les 3 minutes (laisser la fenêtre ouverte)
*/
const fs = require("fs");
const os = require("os");
const path = require("path");
const http = require("http");
const https = require("https");

const CFG_PATH = path.join(__dirname, "kb-export.config.json");
function loadCfg() {
  if (!fs.existsSync(CFG_PATH)) { console.error("Fichier kb-export.config.json introuvable. Copie kb-export.config.example.json en kb-export.config.json et remplis-le."); process.exit(1); }
  const c = JSON.parse(fs.readFileSync(CFG_PATH, "utf8"));
  for (const k of ["pushUrl", "pushSecret", "mode"]) if (!c[k] || String(c[k]).startsWith("A_REMPLIR")) { console.error(`Config : « ${k} » est vide ou pas rempli.`); process.exit(1); }
  if (c.mode !== "local") for (const k of ["host", "user", "password"]) if (!c[k] || String(c[k]).startsWith("A_REMPLIR")) { console.error(`Config : « ${k} » est vide ou pas rempli.`); process.exit(1); }
  c.pushUrl = String(c.pushUrl).trim().replace(/[)\]"'\s]+$/, ""); // tolère une parenthèse ou un guillemet en trop collé par erreur
  try { new URL(c.pushUrl); } catch { console.error("Config : « pushUrl » n'est pas une adresse valide : " + c.pushUrl); process.exit(1); }
  return c;
}

// ---- récupération des fichiers du monde dans un dossier temporaire ----
// Selon la version de Minecraft, les données joueurs sont dans world/advancements (ancien) ou world/players/advancements (récent).
const SUBS = { advancements: ["advancements", "players/advancements"], stats: ["stats", "players/stats"] };

async function fetchWorld(cfg, tmp) {
  const world = (cfg.worldDir || "world").replace(/\/+$/, "");
  const uc = cfg.usercachePath || (world.replace(/\/[^/]*$/, "") || "") + "/usercache.json";
  let io;
  if (cfg.mode === "local") {
    io = {
      list: async (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).map((e) => ({ name: e.name, file: e.isFile() })) : []),
      get: async (r, l) => fs.copyFileSync(r, l),
      close: async () => {}
    };
  } else if (cfg.mode === "sftp") {
    const SftpClient = require("ssh2-sftp-client");
    const c = new SftpClient();
    await c.connect({ host: cfg.host, port: cfg.port || 22, username: cfg.user, password: cfg.password, readyTimeout: 20000 });
    io = {
      list: async (d) => { try { return (await c.list(d)).map((e) => ({ name: e.name, file: e.type === "-" })); } catch { return []; } },
      get: (r, l) => c.fastGet(r, l),
      close: () => c.end()
    };
  } else {
    const ftp = require("basic-ftp");
    const c = new ftp.Client(20000);
    await c.access({ host: cfg.host, port: cfg.port || 21, user: cfg.user, password: cfg.password, secure: cfg.secure === true });
    io = {
      list: async (d) => { try { return (await c.list(d)).map((e) => ({ name: e.name, file: e.isFile })); } catch { return []; } },
      get: (r, l) => c.downloadTo(l, r),
      close: async () => c.close()
    };
  }
  const found = {};
  try {
    for (const kind of Object.keys(SUBS)) {
      fs.mkdirSync(path.join(tmp, kind), { recursive: true });
      for (const sub of SUBS[kind]) {
        const dir = `${world}/${sub}`;
        const files = (await io.list(dir)).filter((e) => e.file && e.name.endsWith(".json"));
        if (!files.length) continue;
        found[kind] = dir;
        for (const e of files) await io.get(`${dir}/${e.name}`, path.join(tmp, kind, e.name));
        break;
      }
    }
    try { await io.get(uc, path.join(tmp, "usercache.json")); } catch { /* pas de usercache */ }
    if (!found.advancements) {
      const top = (await io.list(world)).map((e) => e.name + (e.file ? "" : "/"));
      const root = (await io.list("/")).map((e) => e.name + (e.file ? "" : "/"));
      fs.writeFileSync(path.join(tmp, "_diag.txt"), `Contenu de ${world} : ${top.join(", ") || "(vide ou introuvable)"}\nRacine du serveur : ${root.join(", ") || "(vide)"}`);
    }
  } finally { await io.close(); }
  return found;
}

// ---- même calcul que export.py ----
function build(tmp) {
  const names = {};
  try { for (const e of JSON.parse(fs.readFileSync(path.join(tmp, "usercache.json"), "utf8"))) names[String(e.uuid).toLowerCase()] = e.name; } catch { /* sans noms */ }
  const players = {};
  const advDir = path.join(tmp, "advancements");
  for (const fn of fs.existsSync(advDir) ? fs.readdirSync(advDir) : []) {
    if (!fn.endsWith(".json")) continue;
    const uuid = fn.slice(0, -5).toLowerCase();
    let data; try { data = JSON.parse(fs.readFileSync(path.join(advDir, fn), "utf8")); } catch { continue; }
    const adv = Object.entries(data).filter(([k, v]) => v && typeof v === "object" && v.done && !k.startsWith("minecraft:recipes/") && k !== "DataVersion").map(([k]) => k);
    let ticks = 0;
    try { const st = JSON.parse(fs.readFileSync(path.join(tmp, "stats", fn), "utf8")); const c = (st.stats || {})["minecraft:custom"] || {}; ticks = c["minecraft:play_time"] ?? c["minecraft:play_one_minute"] ?? 0; } catch { /* sans stats */ }
    players[uuid] = { name: names[uuid] || "", adv, playTicks: ticks };
  }
  return players;
}

function push(cfg, players) {
  return new Promise((resolve, reject) => {
    const body = Buffer.from(JSON.stringify({ players, count: Object.keys(players).length }));
    const u = new URL(cfg.pushUrl);
    const req = (u.protocol === "https:" ? https : http).request(u, { method: "POST", timeout: 15000, headers: { "Content-Type": "application/json", "Content-Length": body.length, "x-push-secret": cfg.pushSecret } }, (res) => {
      let d = ""; res.on("data", (x) => (d += x)); res.on("end", () => resolve({ status: res.statusCode, body: d }));
    });
    req.on("timeout", () => req.destroy(new Error("délai dépassé")));
    req.on("error", reject);
    req.end(body);
  });
}

async function once() {
  const cfg = loadCfg();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kbexport-"));
  const t0 = new Date().toLocaleTimeString("fr-FR");
  try {
    const where = await fetchWorld(cfg, tmp);
    const players = build(tmp);
    const n = Object.keys(players).length;
    if (!n) {
      console.log(`[${t0}] Aucun joueur trouvé : aucun fichier d'avancements dans « ${cfg.worldDir} ».`);
      try { console.log(fs.readFileSync(path.join(tmp, "_diag.txt"), "utf8")); } catch { /* connexion OK mais dossier vide */ }
      console.log("-> Corrige « worldDir » (le dossier du monde) avec un nom de la liste ci-dessus.");
      return false;
    }
    const r = await push(cfg, players);
    if (r.status === 200) { console.log(`[${t0}] OK : ${n} joueur(s) envoyé(s).`); return true; }
    if (r.status === 403) console.log(`[${t0}] REFUSÉ (403) : le secret ne correspond pas à « anomia_kb_push_secret » du server.cfg FiveM (ou la ressource n'a pas redémarré avec la config).`);
    else console.log(`[${t0}] Erreur serveur ${r.status} : ${r.body.slice(0, 120)}`);
    return false;
  } catch (e) {
    console.log(`[${t0}] Échec : ${e && e.message ? e.message : e}`);
    return false;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
  if (process.argv.includes("--loop")) {
    console.log("Export KannibAventure : un envoi toutes les 3 minutes. Laisse cette fenêtre ouverte (Ctrl+C pour arrêter).");
    for (;;) { await once(); await new Promise((r) => setTimeout(r, 3 * 60 * 1000)); }
  } else { const ok = await once(); process.exit(ok ? 0 : 1); }
})();
