/*
  b2_kbsync : synchronise les succes Minecraft de KannibAventure 24h/24, sans PC allume.
  Toutes les N minutes : se connecte en SFTP/FTP au serveur Minecraft, lit les avancements, les stats et usercache.json,
  puis les donne a b2_staffpanel (export kbIngest). Le launcher lit ensuite ces donnees via la route kbach.
  Config : config.json a cote de ce fichier (jamais dans le launcher, jamais dans le depot public).
  Commande console : kbsync  (force une synchro et affiche le resultat)
*/
const { Writable } = require("stream");

const RES = GetCurrentResourceName();
const TAG = "[b2_kbsync]";
const SUBS = { advancements: ["advancements", "players/advancements"], stats: ["stats", "players/stats"] };
const cache = new Map(); // "kind/fichier" -> { sig, json }  (evite de retelecharger un fichier qui n'a pas change)

let running = false;
let lastLine = "";
const log = (m) => console.log(`${TAG} ${m}`);
// n'affiche pas deux fois de suite la meme ligne (une synchro toutes les 3 minutes ne doit pas remplir la console)
const logChange = (m, force) => { if (force || m !== lastLine) log(m); lastLine = m; };

function loadCfg() {
  let raw = LoadResourceFile(RES, "config.json");
  if (!raw) return { error: "config.json introuvable dans la ressource : copie config.example.json en config.json et remplis-le." };
  raw = raw.replace(/^\uFEFF/, "");
  let c;
  try { c = JSON.parse(raw); } catch (e) { return { error: "config.json n'est pas un JSON valide : " + e.message }; }
  c.mode = String(c.mode || "sftp").toLowerCase();
  if (c.mode !== "local") {
    for (const k of ["host", "user", "password"]) {
      if (!c[k] || String(c[k]).startsWith("A_REMPLIR")) return { error: `config.json : « ${k} » est vide ou pas rempli.` };
    }
  }
  c.worldDir = String(c.worldDir || "/world").replace(/\/+$/, "");
  c.usercachePath = String(c.usercachePath || "/usercache.json");
  c.intervalMinutes = Math.max(1, Number(c.intervalMinutes) || 3);
  return { cfg: c };
}

// ---- acces fichiers : tout en memoire, rien n'est ecrit sur le disque du serveur ----
async function openIo(cfg) {
  if (cfg.mode === "local") {
    const fs = require("fs");
    return {
      limit: 4,
      list: async (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).map((e) => ({ name: e.name, file: e.isFile(), sig: e.isFile() ? `${fs.statSync(d + "/" + e.name).size}|${fs.statSync(d + "/" + e.name).mtimeMs}` : null })) : []),
      get: async (r) => fs.readFileSync(r),
      close: async () => {}
    };
  }
  if (cfg.mode === "sftp") {
    const SftpClient = require("ssh2-sftp-client");
    const c = new SftpClient();
    await c.connect({ host: cfg.host, port: Number(cfg.port) || 22, username: cfg.user, password: cfg.password, readyTimeout: 20000 });
    return {
      limit: 6,
      list: async (d) => { try { return (await c.list(d)).map((e) => ({ name: e.name, file: e.type === "-", sig: e.modifyTime ? `${e.size}|${e.modifyTime}` : null })); } catch { return []; } },
      get: async (r) => { const b = await c.get(r); return Buffer.isBuffer(b) ? b : Buffer.from(b); },
      close: async () => { try { await c.end(); } catch { /* deja ferme */ } }
    };
  }
  if (cfg.mode === "ftp") {
    const ftp = require("basic-ftp");
    const c = new ftp.Client(20000);
    await c.access({ host: cfg.host, port: Number(cfg.port) || 21, user: cfg.user, password: cfg.password, secure: cfg.secure === true });
    return {
      limit: 1, // le FTP ne fait qu'un transfert a la fois
      list: async (d) => { try { return (await c.list(d)).map((e) => ({ name: e.name, file: e.isFile, sig: e.rawModifiedAt ? `${e.size}|${e.rawModifiedAt}` : null })); } catch { return []; } },
      get: async (r) => {
        const chunks = [];
        await c.downloadTo(new Writable({ write(ch, _e, cb) { chunks.push(ch); cb(); } }), r);
        return Buffer.concat(chunks);
      },
      close: async () => { try { c.close(); } catch { /* deja ferme */ } }
    };
  }
  throw new Error(`mode « ${cfg.mode} » inconnu (sftp, ftp)`);
}

async function pool(items, limit, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => { while (i < items.length) { const it = items[i++]; await fn(it); } }));
}

// Lit un dossier de fichiers JSON (un par joueur), en reutilisant le cache quand le fichier n'a pas change.
async function readJsonDir(io, kind, dir) {
  const files = (await io.list(dir)).filter((e) => e.file && e.name.endsWith(".json"));
  const out = {};
  await pool(files, io.limit, async (e) => {
    const key = `${kind}/${e.name}`;
    const hit = cache.get(key);
    if (hit && e.sig && hit.sig === e.sig) { out[e.name] = hit.json; return; }
    try {
      const json = JSON.parse((await io.get(`${dir}/${e.name}`)).toString("utf8"));
      cache.set(key, { sig: e.sig || null, json });
      out[e.name] = json;
    } catch { /* fichier illisible ou en cours d'ecriture : ignore, repris au prochain tour */ }
  });
  return { files: files.length, data: out, dir };
}

async function collect(cfg) {
  const io = await openIo(cfg);
  try {
    const found = {};
    for (const kind of Object.keys(SUBS)) {
      for (const sub of SUBS[kind]) {
        const r = await readJsonDir(io, kind, `${cfg.worldDir}/${sub}`);
        if (r.files) { found[kind] = r; break; }
      }
    }
    let usercache = [];
    try { usercache = JSON.parse((await io.get(cfg.usercachePath)).toString("utf8")); } catch { /* pas de usercache : les pseudos resteront vides */ }
    let diag = "";
    if (!found.advancements) {
      const nm = (l) => l.map((e) => e.name + (e.file ? "" : "/")).join(", ") || "(vide ou introuvable)";
      diag = `Contenu de ${cfg.worldDir} : ${nm(await io.list(cfg.worldDir))} | Racine : ${nm(await io.list("/"))}`;
    }
    return { adv: (found.advancements || {}).data || {}, stats: (found.stats || {}).data || {}, usercache, diag };
  } finally { await io.close(); }
}

// meme calcul que tools/kb-export (export.py / kb-export-pc.js)
function build({ adv, stats, usercache }) {
  const names = {};
  if (Array.isArray(usercache)) for (const e of usercache) if (e && e.uuid) names[String(e.uuid).toLowerCase()] = e.name;
  const players = {};
  for (const fn of Object.keys(adv)) {
    const uuid = fn.slice(0, -5).toLowerCase();
    const data = adv[fn];
    if (!data || typeof data !== "object") continue;
    const list = Object.entries(data).filter(([k, v]) => v && typeof v === "object" && v.done && !k.startsWith("minecraft:recipes/") && k !== "DataVersion").map(([k]) => k);
    const c = ((stats[fn] || {}).stats || {})["minecraft:custom"] || {};
    players[uuid] = { name: names[uuid] || "", adv: list, playTicks: c["minecraft:play_time"] ?? c["minecraft:play_one_minute"] ?? 0 };
  }
  return players;
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("delai depasse (la connexion au serveur Minecraft ne repond pas)")), ms))]);

async function syncOnce(manual) {
  if (running) { if (manual) log("Une synchro est deja en cours."); return; }
  running = true;
  try {
    const { cfg, error } = loadCfg();
    if (error) { logChange(error, manual); return; }
    if (GetResourceState("b2_staffpanel") !== "started") { logChange("b2_staffpanel n'est pas demarre : synchro en attente (ajoute « ensure b2_staffpanel » avant « ensure b2_kbsync » dans le server.cfg).", manual); return; }
    const got = await withTimeout(collect(cfg), 90000);
    const players = build(got);
    const n = Object.keys(players).length;
    if (!n) {
      logChange(`Aucun joueur trouve : aucun fichier d'avancements dans « ${cfg.worldDir} ». ${got.diag} -> corrige « worldDir » dans config.json.`, manual);
      return;
    }
    const stored = exports["b2_staffpanel"].kbIngest(players);
    logChange(`OK : ${stored} joueur(s) synchronise(s) (toutes les ${cfg.intervalMinutes} min).`, manual);
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    logChange(`Echec : ${msg}${/authent|password|Permission denied|530/i.test(msg) ? " (identifiants SFTP/FTP refuses : verifie user et password)" : ""}`, manual);
  } finally { running = false; }
}

RegisterCommand("kbsync", (src) => { if (src === 0) syncOnce(true); }, true);

const first = loadCfg();
log(first.error ? `Demarre, mais ${first.error}` : `Pret : synchro des succes Minecraft toutes les ${first.cfg.intervalMinutes} min (commande console : kbsync).`);
setTimeout(() => {
  syncOnce(false);
  const l = loadCfg();
  setInterval(() => syncOnce(false), ((l.cfg && l.cfg.intervalMinutes) || 3) * 60 * 1000);
}, 15000);
