<?php
/**
 * Réglages de Tentez & Remportez.
 * Copiez ce fichier en config.php (à la racine du projet, à côté de ce fichier) puis adaptez-le.
 * config.php n'est jamais versionné (.gitignore).
 */
return [
    // Mot de passe de l'administration (admin.php), HACHÉ. Pour le créer :
    //   php outils/mot-de-passe.php
    // puis collez ici la ligne affichée. Vide = administration fermée.
    'admin_hash' => '',

    // Dossier des données (événements, compteurs d'essais). PHP doit pouvoir y écrire.
    // Par défaut : data/ à la racine du projet, donc HORS du dossier public/ servi sur le web.
    // Si vous le placez dans la racine web, il doit être protégé (voir la documentation, « Sécurité »).
    'dossier_donnees' => __DIR__ . '/data',

    // Proxys de confiance : adresses (ou plages CIDR) des reverse proxys placés devant l'outil
    // (Docker, Traefik, Caddy, nginx…). Seules leurs requêtes peuvent indiquer la vraie adresse du
    // visiteur (X-Forwarded-For) et le HTTPS (X-Forwarded-Proto). Sans cela, derrière un proxy, tous les
    // appareils ont la même adresse et 5 PIN faux bloqueraient tout le monde.
    // Exemples : ['127.0.0.1'], ['172.16.0.0/12'], ['10.0.0.5', '192.168.1.0/24']
    'proxys_de_confiance' => [],

    // Effacement automatique des événements inutilisés depuis N jours (0 = jamais).
    'conservation_jours' => 0,

    // PIN faux autorisés (par adresse IP) avant un blocage temporaire (1 min, puis 2, 4… jusqu'à 1 h).
    'essais_pin' => 5,
];
