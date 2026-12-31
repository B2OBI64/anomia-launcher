# Mettre à jour le modpack de KannibAventure

Le modpack n'est pas dans le launcher : il est hébergé dans la release GitHub du dépôt **B2OBI64/kannibaventure-mods**. Les joueurs récupèrent les changements tout seuls au prochain clic sur « Se connecter » (ou sur Réparer). **Aucune mise à jour du launcher n'est nécessaire.**

## Pas à pas

1. **Prépare ton dossier de mods** sur ton PC avec exactement les mods que tu veux (ajoute les nouveaux .jar, retire les anciens). Les doublons du type `mod (1).jar` sont ignorés automatiquement.
2. **Génère la liste** (dans le dossier du launcher, avec Node installé) :
   ```
   node tools\make-kb-modpack.js "C:\chemin\vers\ton\dossier\mods"
   ```
   Cela crée `kb-modpack.json` dans le dossier où tu es (taille et empreinte SHA-256 de chaque mod). Le script affiche « XX mods -> … ».
3. **Crée une NOUVELLE release** (les releases sont « immuables » : on ne peut pas modifier les fichiers d'une release publiée) : github.com/B2OBI64/kannibaventure-mods → Releases → « Draft a new release ». Tag et titre : le numéro suivant (`mods-3`, puis `mods-4`…).
4. **Envoie TOUS les fichiers** dans « Attach binaries » : tous les `.jar` du modpack (pas seulement les nouveaux) et le nouveau `kb-modpack.json`.
5. Coche **« Set as the latest release »** puis clique **Publish release**.
6. **Teste** : dans le launcher, KannibAventure → Options → **Réparer**, ou simplement « Se connecter ». Le journal `kb-launch.log` dit combien de mods sont à télécharger.

## Ce qui se passe chez les joueurs
- Le launcher lit `kb-modpack.json`, compare chaque mod du dossier `%APPDATA%\.minecraft\kannibaventure\mods` (taille + empreinte), télécharge ce qui manque ou est différent.
- Les mods en trop sont déplacés dans `mods-extra`, pas supprimés.

## À savoir
- Le launcher lit la **dernière release** du dépôt (config : `tag: "latest"`), quel que soit son tag. Chaque nouvelle release doit donc contenir tout (le `kb-modpack.json` et tous les .jar). Les anciennes releases peuvent rester.
- Le `.jar` doit être **identique** à celui du JSON : si tu remplaces un .jar sans regénérer `kb-modpack.json`, le téléchargement échoue (« empreinte différente »). Toujours refaire l'étape 2 après avoir touché aux mods.
- GitHub peut renommer les fichiers avec espaces ou « + » : le launcher les retrouve par taille, pas de souci.
- **Changement de version de Minecraft ou de NeoForge** : le script écrit `26.1.2` / `26.1.2.122` en dur (`tools/make-kb-modpack.js`) et le launcher lit `minecraftVersionId` dans `config.js` (`neoforge-26.1.2.122`). Il faut modifier les deux, et publier une nouvelle version du launcher.
- **Page « Mods » du launcher** (descriptions et liens de chaque mod) : c'est un fichier du launcher, donc à régénérer avec `node tools\make-kb-modsinfo.js "<dossier des mods>"`, puis à publier avec une version du launcher. Les mods introuvables sur Modrinth se complètent dans `tools\kb-modsinfo-overrides.json`.
