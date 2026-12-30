# 🎰 Tentez & Remportez

Un tirage au sort de goodies pour votre stand, salon, forum ou fête, sur une simple tablette.
Le visiteur appuie sur **DÉMARRER** et gagne un lot de votre stock : machine à sous, roue de la fortune, ticket à gratter… 11 animations au choix.
Un téléphone gère les stocks en direct, et le jeu continue même si le réseau tombe.

## 📖 [Documentation complète : apptech.fr/outils/tentez-et-remportez/documentation](https://apptech.fr/outils/tentez-et-remportez/documentation)

| Roue de la fortune | Annonce du gain | Stocks au téléphone |
| --- | --- | --- |
| ![Roue de la fortune sur tablette](docs/captures/roue-tablette.png) | ![Annonce du lot gagné](docs/captures/gagne.png) | ![Gestion des stocks sur téléphone](docs/captures/stocks-telephone.png) |

*Captures réalisées avec des données fictives.*

Envie d'essayer sans rien installer ? [Version en ligne gratuite](https://app.apptech.fr/tentez-et-remportez/).

## Installation rapide

Avec Docker :

```bash
git clone https://github.com/VGTA-AppTechWeb/tentez-et-remportez.git
cd tentez-et-remportez
cp config.exemple.php config.php          # à faire AVANT le premier lancement
docker compose run --rm jackpot php /var/www/outils/mot-de-passe.php
# → collez la ligne 'admin_hash' => '…' affichée dans config.php
docker compose up -d
```

Le jeu répond sur `http://localhost:8080/`, l'administration sur `http://localhost:8080/admin.php`.

Sans Docker : PHP 8.1 ou plus suffit, sans base de données. Faites pointer votre site sur le dossier `public/`,
copiez `config.exemple.php` en `config.php`, puis lancez `php outils/mot-de-passe.php`.

Vos données sont dans `config.php` et `data/` : sauvegardez-les avant chaque mise à jour. En ligne, utilisez HTTPS
(indispensable pour recharger la page hors ligne) et, derrière un reverse proxy, réglez `proxys_de_confiance`.

## Licence

Logiciel libre sous licence **GNU AGPL-3.0** (voir [LICENSE](LICENSE)) : vous pouvez l'utiliser, le modifier et le
redistribuer. Si vous proposez une version modifiée en ligne, vous devez en publier le code source.
Les polices incluses ont leur propre licence (voir [NOTICE](NOTICE)).

## Soutenir le projet

Cet outil vous est utile ? Vous pouvez soutenir son développement sur [Ko-fi](https://ko-fi.com/vgta1). ☕

---

<sub>Projet publié par [AppTech](https://apptech.fr).</sub>
