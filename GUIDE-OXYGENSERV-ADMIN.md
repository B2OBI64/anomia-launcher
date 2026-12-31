# Contrôle des serveurs depuis le launcher (OxygenServ)

La clé d'API reste sur le serveur FiveM (ressource b2_staffpanel). Le launcher ne la connaît jamais.

Dans server.cfg (jamais dans Git) :

    set oxy_api_base "https://ADRESSE-DE-L-API-OXYGENSERV"
    set oxy_api_key  "TA_CLE_API"
    set oxy_srv_anomia "identifiant_court_du_serveur_anomia"
    set oxy_srv_kb     "identifiant_court_du_serveur_kannibaventure"

1. Remplace fivem-resources/b2_staffpanel/server/main.lua sur le serveur, puis `restart b2_staffpanel`.
2. Dans le launcher : onglet Admin > « Contrôle du serveur ».
3. Le serveur vérifie le rôle Discord admin à chaque action et écrit dans le journal d'audit (anomia_audit_webhook).
4. Si la clé a été montrée à quelqu'un, régénère-la dans le panel OxygenServ.

Limite : si le serveur FiveM est éteint, la ressource ne répond plus, donc impossible de le relancer depuis le launcher.

## Dans l'appli mobile (Kannibal Admin 1.1.0)
Onglet **Serveurs** : sous chaque serveur dont tu es admin, un bloc « Contrôle du serveur » affiche l'état, le CPU et la mémoire, avec les boutons Démarrer, Redémarrer, Arrêter, Forcer l'arrêt (avec confirmation) et un champ pour envoyer une commande console. Il utilise exactement les mêmes routes que le launcher PC (`oxy/status`, `oxy/power`, `oxy/command`), donc rien de plus à configurer côté serveur. Pas de console en direct sur mobile : seulement l'envoi de commandes.

## Premier test (à faire une fois)
1. Mets `oxy_api_base`, `oxy_api_key`, `oxy_srv_anomia`, `oxy_srv_kb` dans `server.cfg`, remplace `b2_staffpanel/server/main.lua`, `restart b2_staffpanel`.
2. Launcher PC, onglet Admin : le bloc doit afficher « En ligne » avec CPU et mémoire. Si tu lis « indisponible », regarde la console txAdmin : l'erreur y est écrite (clé refusée = 401/403, mauvaise adresse = erreur réseau).
3. Teste d'abord « Redémarrer » sur un serveur sans joueurs.
4. **Hypothèse à confirmer** : j'envoie la clé en `Authorization: Bearer <clé>`. Si OxygenServ demande autre chose (en-tête différent), c'est la ligne `oxyCall` du Lua à changer, une seule ligne.

## Limite importante
Ces routes tournent **dans la ressource FiveM**. Si le serveur Anomia est éteint (ou en pause), la ressource ne répond plus : on ne peut alors ni voir l'état ni redémarrer, **ni pour Anomia ni pour KannibAventure** (qui passe par le même panneau). Le bouton « Démarrer » ne sert donc que tant que FiveM tourne (cas de KannibAventure arrêté seul). Pour pouvoir tout rallumer même quand FiveM est coupé, il faudrait un petit relais hébergé ailleurs qui garde la clé : à décider ensemble si tu en as besoin.
