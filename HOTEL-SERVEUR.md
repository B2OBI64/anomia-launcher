# Kannibal Hôtel : routes serveur à ajouter (resource b2_staffpanel)

Tant que ces routes n'existent pas, l'hôtel marche en **mode local** (tout est enregistré dans le launcher, joueurs simulés).
Le launcher les appelle avec le jeton Discord, comme les mini-jeux (`staffRequest("hotel/...", "discord")`).

## Joueurs (déjà décrit dans le guide d'intégration)
| Route | Rôle |
|---|---|
| `GET hotel/me` | `{ profile }` (ou `{ profile: null }`) |
| `POST hotel/save` | enregistre le profil |
| `GET hotel/rooms` | liste du hall |
| `GET hotel/room?id=` | entre chez un joueur (403 si bloqué) |

## Salons publics (nouveau, 2.1.0)
Un salon public est toujours ouvert, même vide. Seuls les **admins** peuvent en créer, modifier ou supprimer.

| Route | Rôle | Réponse |
|---|---|---|
| `GET hotel/lounges` | liste affichée dans le hall | `{ lounges: [{ id, name, shape, style, perm: true, vis }] }` (`vis` = nombre de joueurs présents) |
| `GET hotel/lounge?id=` | contenu d'un salon | `{ lounge: { id, name, shape, style, perm: true, lay: [[type,x,y,rot], …] } }` |
| `POST hotel/lounge/save` | crée ou met à jour (corps = l'objet salon ci-dessus) | 200, ou **403 si le compte n'est pas admin** |
| `POST hotel/lounge/delete` | supprime (`{ id }`) | 200, ou **403 si pas admin** |

Important : le bouton de création n'apparaît que pour les admins côté launcher, mais le client est modifiable. Le serveur doit donc **revérifier le rôle admin** sur `lounge/save` et `lounge/delete`, et limiter la taille de `lay`.
Les formes (`shape`) et styles (`style`) sont les identifiants de `src/hotel/hotel-data.js`.

## Abonnés : mois d'affilée (nouveau)
La route existante `subcheck` doit renvoyer en plus le nombre de **mois consécutifs d'abonnement** :
`{ sub: true, months: 7 }`. Sans ce champ, le compteur de l'hôtel affiche « — » et les médailles 3/6/12 mois ne se débloquent pas.
(Le launcher ne peut pas le deviner : la valeur doit venir de Twitch via le serveur.)

## Objets des packs (Pixel Worlds)
Les objets des packs sont dans `src/hotel/props/` (PNG 1x) et décrits dans `src/hotel/hotel-props.js` (id, nom, thème, empreinte, prix).
Côté serveur, ces identifiants (`pw_...`) sont des types de meuble comme les autres : aucune route à ajouter.
Licence des packs : usage dans un jeu autorisé, mais il est interdit de revendre ou partager les fichiers image eux-mêmes. Ne publie pas le dossier `props/` dans un dépôt public.


## Mise à jour : plus de personnages fictifs, formes de pièces, succès

- Le mode local ne simule plus aucun joueur ni salon : `rooms` renvoie une liste vide tant que le serveur n'est pas relié.
- Les formes de pièces sont des grilles (`rows`, « x » = sol). Les ids sont : petit, cabine, rect, couloir, lshape, salle, ushape, tshape, zigzag, couloirl, octo, alcoves, grand, croix, lbig, vaste. Le serveur doit accepter ces ids dans `shape` (profil joueur et salons).
- Succès du launcher liés à l'hôtel (clés dans `config.js`, section launcher) : hotelWelcome, hotelShop, hotelStyle, hotelSit, hotelLounge, hotelDecor, hotelPro, hotelRich, hotelNeighbor, hotelHabitue, hotelResident. Le jeu les signale au launcher par `postMessage {a:'hotelAch', key}` ; le launcher ne relaie que les clés `hotel…`.
- Le profil enregistré contient maintenant `tot` (secondes totales passées à l'hôtel) : à conserver côté serveur.
- Mode admin (réservé aux admins, activable dans « Ma chambre ») : argent illimité et tout débloqué, côté client uniquement. Le serveur doit continuer de vérifier les achats et les droits admin pour les salons.


## ✅ Routes serveur : maintenant écrites (2.1.0)

Elles sont dans `fivem-resources/b2_staffpanel/server/main.lua` (fonction `handleHotel`). Il n'y a rien d'autre à ajouter : **remplace le `main.lua` de ta resource `b2_staffpanel` sur le serveur** (ou fusionne-le si tu l'as modifié), puis `restart b2_staffpanel`. Dès que les routes répondent, l'hôtel passe tout seul en mode « Synchronisé » (le launcher essaie à chaque ouverture ; sans réponse il reste en mode local).

| Route | Rôle |
|---|---|
| `GET hotel/me`, `POST hotel/save` | profil du joueur (champs connus uniquement, tailles bornées, 400 meubles max) |
| `GET hotel/rooms`, `GET hotel/room?id=` | hall et visite (403 `blocked` si la chambre est fermée) |
| `GET hotel/lounges`, `GET hotel/lounge?id=` | salons publics |
| `POST hotel/lounge/save`, `POST hotel/lounge/delete` | **admins seulement** : le rôle est revérifié par le serveur (403 sinon), 30 salons max |
| `POST hotel/sync` | présence et chat |

### Présence et chat (`hotel/sync`)
Toutes les ~1,2 s le launcher envoie `{ room, x, y, dir, sit, look, say, cur, wave }` et reçoit `{ users, chat, cursor }`.
- `room` : `me` (sa chambre), `u:<id Discord>` (chez un joueur), `l:<id>` (salon public).
- Le serveur garde les joueurs vus depuis moins de 10 s. Un joueur qui ferme le launcher disparaît donc tout seul.
- Chat : 60 caractères, 1 message par seconde et par joueur, 40 derniers messages par salle, aucune modération (comme demandé). La présence et le chat sont **en mémoire** : ils sont perdus au redémarrage de la resource.
- Anti-abus : 0,4 s minimum entre deux envois d'un même joueur, accès à une chambre fermée refusé, salle inconnue refusée.

### Stockage
Clés KVP : `b2hotel_p_<id>` (profil), `b2hotel_index` (liste des chambres), `b2hotel_lounges` (salons).

### À savoir
- Les pièces, achats et succès restent calculés par le launcher (le serveur borne seulement les valeurs). Un client modifié pourrait donc se donner des pièces : à durcir plus tard si l'hôtel gagne de la valeur.
- Le **compteur d'abonnement** (mois d'affilée) demande encore que `subcheck` renvoie `months` : il faut pour cela lire l'abonnement via l'API Twitch, ce n'est pas fait.
- Testé : toutes les routes avec un faux Discord/KVP (profils, accès, droits admin, présence, chat) et le jeu à deux joueurs avec un faux serveur. **Pas testé sur un vrai serveur FiveM.**
