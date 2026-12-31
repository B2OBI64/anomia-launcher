#!/usr/bin/env node
/* Prépare l'appli mobile avant la compilation :
   1) écrit res/values/endpoints.xml à partir de config.js (une seule source de vérité : si l'adresse
      du serveur change dans config.js, l'APK suivant la suit) ;
   2) recopie les données du launcher (équipe, règlements, touches, nouveautés) dans l'appli.
   Les adresses ne sont jamais affichées ni écrites dans l'interface web : seulement dans ce fichier
   de ressources natif, lu par le code Java. */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const config = require(path.join(root, "config.js"));
const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "\\'");

const need = (v, name) => { if (!v) { console.error("config.js : « " + name + " » est vide."); process.exit(1); } return v; };
const staff = need(config.server && config.server.staffPanelUrl, "server.staffPanelUrl");
const dyn = need(config.server && config.server.directDynamicUrl, "server.directDynamicUrl");
const ping = need(config.server && config.server.pingStatsUrl, "server.pingStatsUrl");
const cid = need(config.discordAuth && config.discordAuth.clientId, "discordAuth.clientId");
const port = need(config.discordAuth && config.discordAuth.redirectPort, "discordAuth.redirectPort");

const kbSrv = (config.servers || []).find((x) => x && x.id === "kannibaventure") || {};
const mapUrl = /^https:\/\//.test(kbSrv.mapUrl || "") ? kbSrv.mapUrl : "";
const resDir = path.join(__dirname, "android", "app", "src", "main", "res", "values");
fs.mkdirSync(resDir, { recursive: true });
fs.writeFileSync(path.join(resDir, "endpoints.xml"),
  `<?xml version="1.0" encoding="utf-8"?>\n<!-- Généré par prepare.js à partir de config.js — ne pas modifier, ne pas publier. -->\n<resources>\n` +
  `    <string name="staff_url" translatable="false">${xml(staff.endsWith("/") ? staff : staff + "/")}</string>\n` +
  `    <string name="dynamic_url" translatable="false">${xml(dyn)}</string>\n` +
  `    <string name="ping_url" translatable="false">${xml(ping)}</string>\n` +
  `    <string name="discord_client_id" translatable="false">${xml(cid)}</string>\n` +
  `    <string name="discord_port" translatable="false">${xml(port)}</string>\n` +
  `    <string name="map_url" translatable="false">${xml(mapUrl)}</string>\n` +
  `</resources>\n`);

const dataDir = path.join(__dirname, "assets", "www", "data");
fs.mkdirSync(dataDir, { recursive: true });
const copies = [["staff.json", "staff.json"], ["rules.json", "rules.json"], ["src/kb-rules.json", "kb-rules.json"], ["keybinds.json", "keybinds.json"], ["src/changelog.json", "changelog.json"], ["music.json", "music.json"], ["src/kb-modsinfo.json", "kb-modsinfo.json"], ["src/kb-advancements.json", "kb-advancements.json"], ["src/kb-faq.json", "kb-faq.json"], ["src/anomia-faq.json", "anomia-faq.json"]];
for (const [from, to] of copies) {
  const src = path.join(root, from);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dataDir, to));
  else console.warn("Fichier absent, ignoré : " + from);
}
// Succès Anomia (liste seule : la progression vit sur le serveur de jeu)
fs.writeFileSync(path.join(dataDir, "achievements.json"), JSON.stringify((config.achievements && config.achievements.list) || []));
// Hôtel : même jeu que sur PC, copié depuis src/hotel (les images des packs Pixel Worlds ne sont copiées que si le dossier props existe)
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
}
const hotelSrc = path.join(root, "src", "hotel");
const hotelDst = path.join(__dirname, "assets", "www", "hotel");
if (fs.existsSync(hotelSrc)) {
  fs.rmSync(hotelDst, { recursive: true, force: true });
  copyDir(hotelSrc, hotelDst);
  const cssP = path.join(hotelDst, "hotel.css");
  fs.writeFileSync(cssP, fs.readFileSync(cssP, "utf8").replace(/\.\.\/\.\.\/assets\/fonts\//g, "../fonts/"));
  const htmlP = path.join(hotelDst, "hotel.html");
  let html = fs.readFileSync(htmlP, "utf8");
  if (!html.includes("hotel-mobile.css")) html = html.replace("</head>", '<link rel="stylesheet" href="../hotel-mobile.css">\n</head>');
  fs.writeFileSync(htmlP, html);
  console.log("Hôtel copié" + (fs.existsSync(path.join(hotelDst, "props")) ? " (avec les images des packs)." : " (SANS les images des packs : le mobilier Pixel Worlds ne s'affichera pas)."));
} else console.warn("src/hotel introuvable : l'hôtel ne sera pas dans l'appli.");
console.log("Appli mobile prête : endpoints.xml écrit, " + copies.length + " fichiers de données copiés.");

// Mini-jeux d'arcade : mêmes pages que sur PC (commandes tactiles ajoutées côté appli)
const arcSrc = path.join(root, "src", "arcade"), arcDst = path.join(__dirname, "assets", "www", "arcade");
if (fs.existsSync(arcSrc)) { fs.rmSync(arcDst, { recursive: true, force: true }); copyDir(arcSrc, arcDst); console.log("Mini-jeux copiés."); }
