# b2_staffpanel
1. Copie le dossier dans `resources/`, ajoute `ensure b2_staffpanel` dans server.cfg.
2. Dans server.cfg : `setr anomia_admin_passphrase "..."` et `setr anomia_mod_passphrase "..."` (deux codes différents).
3. `restart b2_staffpanel`. Test : le launcher > Ctrl+Alt+A > taper le code.
Lecture seule. Anti brute-force intégré (8 essais ratés par minute).


## Kannibal Hôtel (2.1.0)
Routes `hotel/*` (profils, chambres, salons publics réservés aux admins, présence et chat). Détails dans `HOTEL-SERVEUR.md` à la racine du launcher.


## Exclusion d'un joueur (appli mobile admin)
`GET /b2_staffpanel/players/kick?id=<id serveur>&reason=<motif>` : réservé aux admins Anomia (rôle Discord vérifié). Le joueur est déconnecté avec le motif affiché ; ce n'est pas un bannissement. Une ligne est écrite dans la console du serveur. Pour recevoir aussi l'exclusion dans un salon Discord, ajoute dans `server.cfg` : `set anomia_audit_webhook "https://discord.com/api/webhooks/..."` (facultatif).
