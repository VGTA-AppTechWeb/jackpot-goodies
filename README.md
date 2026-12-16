# 🎰 Jackpot Goodies

**⬇️ [Télécharger la dernière version](https://github.com/VGTA-AppTechWeb/jackpot-goodies/releases/latest)** (fichier `.zip` prêt à installer)

Une machine à sous pour distribuer des goodies sur un stand : salon, forum, fête, portes ouvertes…
Le visiteur appuie sur **LANCER**, les rouleaux tournent et il gagne un des lots que vous avez en stock.
Une tablette sert de machine, un téléphone gère les stocks en même temps, et le jeu continue même si le
réseau du stand tombe.

- **Jouer** (tablette) : rouleaux animés, grande annonce du gain, confettis, jackpot quand les trois rouleaux sont identiques.
- **Stocks** (téléphone) : lots, quantités, chances de chaque lot, % de jackpot, historique des gains, synchronisés en 3 s avec la tablette.
- **Hors ligne** : les tirages continuent sans réseau et sont renvoyés au serveur dès qu'il revient.
- **Administration** : créer les événements, voir les chiffres, changer un PIN, supprimer.
- PHP seul : pas de base de données, pas de dépendance, pas de service externe. Licence libre AGPL-3.0.

## Captures

| Tablette (Jouer) | Gain | Thème clair |
| --- | --- | --- |
| ![Jeu sur tablette](docs/captures/jeu-tablette.png) | ![Annonce du gain](docs/captures/gagne.png) | ![Thème clair](docs/captures/jeu-tablette-clair.png) |

| Accueil (téléphone) | Stocks (téléphone) | Administration |
| --- | --- | --- |
| ![Accueil](docs/captures/accueil-telephone.png) | ![Stocks](docs/captures/stocks-telephone.png) | ![Administration](docs/captures/admin.png) |

*Captures réalisées avec des données fictives.*

## Comment ça marche sur un stand

1. Dans l'**administration** (`admin.php`), vous créez un événement : un **code** (ex. `salon2027`), un nom et un **PIN à 4 chiffres**.
   Six lots d'exemple sont créés.
2. Sur la **tablette**, vous ouvrez le jeu, tapez le code et le PIN, et choisissez **Jouer**.
3. Sur votre **téléphone**, même code et même PIN, mais **Stocks** : vous ajustez les lots, les quantités et les chances.
   Chaque changement arrive sur la tablette en 3 secondes, et chaque gain baisse le stock sur le téléphone.
4. Chaque tirage choisit un lot parmi ceux qui restent, selon son « poids » (un poids de 40 sort 20 fois plus souvent
   qu'un poids de 2). Un jackpot (trois rouleaux identiques) donne aussi **un seul lot**, avec une plus grande fête.

Le PIN est obligatoire pour toute action, et il est conservé haché sur le serveur. Après 5 PIN faux, l'appareil est bloqué
1 minute, puis 2, 4… jusqu'à 1 heure.

## Prérequis

- **PHP 8.1 ou plus** (8.3 conseillé), avec les extensions habituelles (json, mbstring). Aucune base de données.
- Un serveur web : Apache, nginx, Caddy… ou **Docker**.
- **HTTPS conseillé** : il est indispensable pour le rechargement de la page hors ligne (voir « Mode hors ligne »)
  et pour que le mot de passe de l'administration ne circule pas en clair.
- Sur les appareils : un navigateur récent (Safari iOS 15 ou plus, Chrome, Firefox, Edge).

## Installation

### Avec Docker (le plus simple)

```bash
git clone https://github.com/VGTA-AppTechWeb/jackpot-goodies.git
cd jackpot-goodies
cp config.exemple.php config.php          # à faire AVANT le premier lancement
docker compose run --rm jackpot php /var/www/outils/mot-de-passe.php
# → collez la ligne 'admin_hash' => '…' affichée dans config.php
docker compose up -d
```

Le jeu répond sur `http://localhost:8080/` et l'administration sur `http://localhost:8080/admin.php`.
Les données sont dans le dossier `data/` du projet (créé au premier lancement).
Pour mettre l'outil en HTTPS, placez un reverse proxy devant (voir « HTTPS »).

### Sur un hébergement PHP classique

1. Téléchargez la [dernière version](https://github.com/VGTA-AppTechWeb/jackpot-goodies/releases/latest) (fichier `.zip`), décompressez-la et envoyez **tout le dossier** sur l'hébergement.
2. Faites pointer le site (ou le sous-domaine) sur le dossier **`public/`**. C'est le réglage recommandé :
   les réglages, le code et les données restent alors hors de la racine web.
   - Si votre hébergeur ne permet pas de choisir le dossier, laissez le site pointer sur la racine du projet :
     le fichier `.htaccess` fourni (Apache) renvoie tout vers `public/` et refuse l'accès au reste.
3. Copiez `config.exemple.php` en `config.php`.
4. Créez le mot de passe de l'administration :
   - avec un terminal (SSH) : `php outils/mot-de-passe.php`, puis collez la ligne affichée dans `config.php` ;
   - sans terminal : sur votre ordinateur, avec PHP installé, lancez la même commande et recopiez la ligne dans `config.php`.
5. Vérifiez que PHP peut écrire dans le dossier des données (`data/`, créé tout seul). Sinon, créez-le et donnez-lui les
   droits d'écriture (souvent `chmod 750 data` ou via le gestionnaire de fichiers de l'hébergeur).

### Pour essayer sur votre ordinateur

```bash
cp config.exemple.php config.php
php outils/mot-de-passe.php               # puis collez la ligne dans config.php
php -S 127.0.0.1:8080 -t public
```

Ouvrez ensuite `http://127.0.0.1:8080/`.

## Premier lancement

1. Ouvrez `admin.php`. Sans mot de passe réglé, l'administration est **fermée** et explique quoi faire.
2. Connectez-vous, puis créez votre premier événement (code, nom, PIN).
3. Le bouton **« Ouvrir sur la tablette ou le téléphone »** ouvre le jeu avec le code déjà rempli.
4. Sur chaque appareil, ouvrez le jeu **une fois en ligne** avant l'événement, puis ajoutez-le à l'écran d'accueil
   (Safari : Partager → « Sur l'écran d'accueil » ; Chrome : menu ⋮ → « Ajouter à l'écran d'accueil »).
5. Sur l'écran Stocks, remplacez les lots d'exemple par les vôtres.

## Réglages (`config.php`)

| Réglage | Rôle | Par défaut |
| --- | --- | --- |
| `admin_hash` | Mot de passe de l'administration, haché (`php outils/mot-de-passe.php`). Vide = admin fermée. | vide |
| `dossier_donnees` | Dossier des événements et compteurs. Hors de la racine web de préférence. | `data/` du projet |
| `proxys_de_confiance` | Adresses ou plages (CIDR) des reverse proxys autorisés à transmettre l'adresse du visiteur. | aucun |
| `conservation_jours` | Efface les événements inutilisés depuis N jours (0 = jamais). | 0 |
| `essais_pin` | PIN faux autorisés avant blocage temporaire. | 5 |

## Mode hors ligne

Le jeu est fait pour un stand où le réseau est capricieux.

| Situation | HTTPS (ou localhost) | HTTP sur un réseau local |
| --- | --- | --- |
| Session déjà ouverte, réseau coupé : on continue à jouer | ✅ | ✅ |
| Réseau coupé : quitter puis retaper code + PIN | ✅ | ✅ |
| Réseau coupé : recharger la page ou rouvrir l'icône de l'écran d'accueil | ✅ | ❌ |

- Les tirages faits hors ligne sont gardés sur l'appareil et envoyés au serveur dans l'ordre dès que le réseau revient.
  Le voyant en haut à droite indique « Hors ligne · N en attente ».
- Hors ligne, on n'entre dans une session que si elle a déjà été ouverte **en ligne** sur cet appareil, avec le même PIN.
- Le rechargement hors ligne repose sur un *service worker* (`public/sw.js`), que les navigateurs n'autorisent qu'en
  **HTTPS** (ou sur `localhost`). En HTTP, gardez simplement la page ouverte.
- **Astuce** : un ordinateur portable ou un Raspberry Pi sur le stand, avec son propre wifi, fait tourner l'outil sans
  internet. La tablette et le téléphone restent synchronisés, puisque le serveur est sur place.

## HTTPS

- **Hébergement classique** : activez le certificat gratuit (Let's Encrypt) proposé par votre hébergeur.
- **Docker sur un serveur** : placez un reverse proxy devant le conteneur. Exemple avec [Caddy](https://caddyserver.com),
  qui obtient le certificat tout seul :

  ```
  jackpot.exemple.fr {
      reverse_proxy localhost:8080
  }
  ```

  Indiquez ensuite l'adresse vue par le conteneur dans `config.php`, par exemple
  `'proxys_de_confiance' => ['172.16.0.0/12']` (le réseau Docker). Sinon, tous les visiteurs semblent venir de la même
  adresse, et 5 PIN faux bloqueraient toutes les tablettes.

## Mise à jour

1. Sauvegardez `config.php` et le dossier `data/`.
2. Remplacez tous les autres fichiers par ceux de la nouvelle version (`git pull`, ou nouveau ZIP).
   `config.php` et `data/` ne sont jamais dans les fichiers de la version : ils ne sont pas écrasés.
3. Docker : `docker compose up -d` suffit (le code est lu directement dans le dossier).
4. Ouvrez le jeu une fois en ligne sur chaque appareil : la nouvelle version remplace l'ancienne copie hors ligne.

## Sauvegarde

Tout est dans **`config.php`** et dans le dossier des données (**`data/`** par défaut) : un fichier JSON par événement.
Copiez-les régulièrement (par exemple `tar czf jackpot-$(date +%F).tar.gz config.php data/`).
Pour restaurer, remettez-les en place.

## Sécurité

- **Administration** : mot de passe haché (jamais en clair), session (cookie `HttpOnly`, `SameSite=Strict`, `Secure` en
  HTTPS, renouvelé à la connexion), jeton CSRF sur chaque action, 10 erreurs en 15 minutes par adresse puis refus.
  L'outil ne fait confiance à **aucun en-tête** par défaut (ni `X-Forwarded-For`, ni en-tête d'authentification).
- **PIN des événements** : haché, exigé pour toute action, limité à 5 essais faux par adresse (blocage croissant).
- **Données** : par défaut hors de la racine web (`data/` à côté de `public/`). Si vous les placez dans la racine web :
  - Apache : le dossier reçoit automatiquement un `.htaccess` qui refuse tout accès ;
  - nginx : ajoutez une règle, par exemple

    ```nginx
    location ~ ^/(data|src|outils|docs)/ { deny all; }
    location ~ ^/config(\.exemple)?\.php$ { deny all; }
    ```

  L'administration **vérifie** que les données ne sont pas lisibles depuis le web et affiche une alerte rouge sinon.
- **Proxys** : derrière Docker, Traefik, Caddy ou nginx, renseignez `proxys_de_confiance` (voir « HTTPS »).
- Aucun service tiers, aucun CDN, aucune mesure d'audience : tout est servi par votre serveur.

## Tâches automatiques (sans cron)

L'outil fait lui-même son ménage, au plus une fois par heure, quand quelqu'un l'utilise : compteurs d'essais périmés
et, si `conservation_jours` est réglé, événements inutilisés. Un cron est **facultatif** :

```cron
17 * * * *  php /chemin/vers/jackpot-goodies/outils/maintenance.php
```

## FAQ

**J'ai oublié le PIN d'un événement.** Dans l'administration, saisissez un nouveau PIN sur la carte de l'événement.
La tablette et le téléphone demanderont le nouveau PIN.

**J'ai oublié le mot de passe de l'administration.** Relancez `php outils/mot-de-passe.php` et remplacez la ligne
`admin_hash` dans `config.php`. Les sessions ouvertes sont fermées.

**« Trop d'essais. Réessayez dans … min. »** Trop de PIN faux depuis cette adresse. Attendez, ou cliquez sur
« Lever les blocages » dans l'administration. Derrière un proxy, vérifiez `proxys_de_confiance`.

**Deux tablettes sur le même événement ?** C'est possible. Hors ligne, chacune tire de son côté. Si un lot tombe à 0
pendant ce temps, l'historique l'indique « ⚠ hors stock ».

**Le jeu enregistre-t-il des données sur les joueurs ?** Non : seulement les lots, les stocks et l'historique des
gains (lot et heure). Les essais de PIN sont comptés par adresse IP hachée et oubliés après quelques heures.
Si vous organisez un jeu-concours, adaptez votre règlement et votre information des participants à votre situation.

**L'administration affiche « Vos données sont lisibles depuis le web ».** Faites pointer le site sur `public/`, ou
déplacez le dossier des données (`dossier_donnees`) hors de la racine web, ou ajoutez la règle nginx ci-dessus.

## Licence

Jackpot Goodies est un logiciel libre sous licence **GNU AGPL-3.0** (voir [LICENSE](LICENSE)) : vous pouvez l'utiliser,
le modifier et le redistribuer. Si vous proposez une version modifiée en ligne, vous devez en publier le code source.
Les polices incluses ont leur propre licence (voir [NOTICE](NOTICE)).

## Soutenir le projet

Cet outil vous est utile ? Vous pouvez soutenir son développement sur [Ko-fi](https://ko-fi.com/vgta1).

---

<sub>Projet publié par [AppTech](https://apptech.fr).</sub>
