# Kannibal Admin — appli Android réservée aux admins

Appli **réservée aux admins** : il faut les mêmes droits admin que dans le launcher PC (fondateur ou admin Kannibal Team = tout ; admin Anomia = Anomia ; admin KannibAventure = KannibAventure). Les modérateurs et les joueurs sont refusés, et c'est le serveur qui vérifie (pas l'appli). Pas de connexion au jeu : on ne peut pas jouer à GTA ni Minecraft sur téléphone.

Ce qu'elle fait :
- **Accueil** : état d'Anomia et de KannibAventure, joueurs en ligne, prochain événement, raccourcis.
- **Annonces** : créer (image, titre, texte, lien, date de mise en ligne), supprimer. Onglet « Journal KannibAventure » : entrées du journal de dev.
- **Événements** : créer (titre, description, date et heure, image), voir les inscrits, supprimer. Onglet « Sondages » : créer, clôturer, supprimer.
- **Hôtel** : le même jeu que sur PC (chambre, salons publics, boutique, tchat, multijoueur), avec commandes tactiles. En tant qu'admin tu as tous les objets et des pièces illimitées, et tu gères les salons publics.
- **Serveurs** (1.1.0) : contrôle du serveur (état, démarrer / redémarrer / arrêter, commande console, voir GUIDE-OXYGENSERV-ADMIN.md), maintenance Anomia et KannibAventure (avec confirmation), santé du serveur, liste des joueurs connectés (pseudo Discord, métier, ping, recherche) et **exclusion d'un joueur** d'Anomia (motif obligatoire, le joueur est déconnecté avec le motif ; ce n'est pas un bannissement).
- **Plus** (dernier onglet) :
  - **Musique** : les albums du launcher, lecteur avec mini-barre (la lecture s'arrête si tu quittes l'appli). Les albums « abonnés » sont ouverts aux admins.
  - **Amis** : liste avec statut en ligne, demandes reçues/envoyées (accepter, refuser, annuler), ajout par pseudo ou depuis l'annuaire, retrait.
  - **Profil et succès** : ton compte Discord, tes périmètres, catalogue des succès Anomia (la progression se suit dans le launcher PC).
  - **KannibAventure** : carte BlueMap (s'ouvre dans le navigateur, l'adresse reste dans le code natif), liste des mods, FAQ, succès d'un joueur à partir de son pseudo Minecraft.
  - **Mini-jeux** : Qub3z et Galaxor avec touches tactiles, classement ; le score compte si ton compte a le rôle abonné Twitch, comme sur PC.
  - **Notes** : bloc-notes gardé sur le téléphone (pas de synchronisation avec le PC).
  - **Infos** : équipe, règlements, touches, nouveautés du launcher, liens, déconnexion.

Le style est « Studio » (clair, barre d'onglets flottante).

Connexion avec ton compte Discord, comme le launcher PC. **C'est le serveur qui vérifie ton rôle** : sans rôle admin, l'accès est refusé. Les droits sont les mêmes que sur PC (admin Kannibal Team = annonces / événements / sondages, admin Anomia = maintenance Anomia, admin KannibAventure = maintenance KB + journal de dev). ## À faire côté serveur (une seule fois)
L'exclusion de joueurs est une nouvelle route : remplace `fivem-resources/b2_staffpanel/server/main.lua` sur le serveur puis `restart b2_staffpanel`. Tout le reste utilise des routes qui existent déjà. Facultatif : `set anomia_audit_webhook "https://discord.com/api/webhooks/..."` dans `server.cfg` pour recevoir chaque exclusion dans un salon Discord (sinon elle est seulement écrite dans la console).
L'exclusion de joueurs KannibAventure n'existe pas encore : elle demande l'accès console (RCON) du serveur Minecraft.

## Obtenir l'APK (sans Android Studio) — GitHub le compile pour toi
1. Copie `mobile-admin/` et `.github/` dans ton dossier du launcher (à côté de `config.js`). Ne remplace rien d'autre.
2. Publie-les : `git add mobile-admin .github GUIDE-APPLI-ADMIN.md` puis `git commit` et `git push`.
   (Le fichier `endpoints.xml`, qui contient l'adresse du serveur, est ignoré par git : il est recréé à chaque compilation depuis `config.js`.)
3. Sur GitHub : onglet **Actions** > **Compiler l'APK Kannibal Admin** > **Run workflow**.
4. Attends 4 à 8 minutes. Ouvre l'exécution terminée, descends à **Artifacts**, télécharge **KannibalAdmin-apk** (un zip qui contient `KannibalAdmin.apk`).
5. Envoie l'APK sur ton téléphone, ouvre-le, autorise « installer des applis inconnues » si Android le demande.
6. Ouvre l'appli > **Se connecter avec Discord**.

Cette compilation ne publie rien dans les Releases : l'auto-mise à jour du launcher PC n'est pas touchée.

**Mises à jour de l'appli** : refais « Run workflow » et installe le nouvel APK par-dessus l'ancien (même clé de signature, tes réglages restent). Pour changer le numéro de version affiché, modifie `versionName` (et monte `versionCode`) dans `mobile-admin/android/app/build.gradle`.

## Variante : compiler sur ton PC avec Android Studio
1. `node mobile-admin/prepare.js` (écrit les adresses depuis `config.js` et copie les données du launcher).
2. Ouvre le dossier `mobile-admin/android` dans Android Studio, laisse-le synchroniser.
3. Menu **Build > Build APK(s)**. L'APK est dans `app/build/outputs/apk/`.

## L'hôtel et les images des packs Pixel Worlds
L'hôtel est copié depuis `src/hotel` au moment de la préparation (`prepare.js`). Les images des packs (`src/hotel/props`, ~11 Mo) ne sont pas dans ton dépôt public : si tu compiles avec GitHub, l'hôtel marche mais le mobilier des packs ne s'affiche pas. Pour l'avoir : compile sur ton PC avec Android Studio (le dossier `props` y est), ou mets le dépôt en privé avant d'y ajouter `props`. Ne publie pas ces images dans un dépôt public.

## Règles à garder en tête
- **Ne publie pas l'APK** (ni ne le partage) : comme le launcher, il contient l'adresse technique du serveur, uniquement dans le code natif ; l'interface ne l'affiche ni ne la journalise jamais.
- Le jeton Discord reste dans l'espace privé de l'appli, valable 7 jours (puis reconnexion).
- La clé de signature est dans le dépôt (`admin.keystore`) pour que les mises à jour s'installent par-dessus. C'est sans danger pour la sécurité : l'accès aux actions dépend du rôle Discord vérifié par le serveur, pas de l'APK.
- Si Anomia est éteint ou en pause, sa carte indique « Hors ligne » : normal.
- Si l'adresse du serveur change dans `config.js`, relance simplement la compilation.

## Si ça ne marche pas
- **Le workflow échoue** : ouvre l'étape en rouge, copie les dernières lignes du journal et envoie-les moi.
- **Discord n'accepte pas la connexion dans l'appli** : dis-le moi, je passe par une redirection dédiée (il faudra alors l'ajouter dans le Discord Developer Portal > OAuth2 > Redirects).
- **« Serveur injoignable »** : le téléphone doit joindre le serveur (Wi-Fi ou 4G) ; vérifie que `b2_staffpanel` tourne.
