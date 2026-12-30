<?php
/**
 * Maintenance (facultative) : l'outil la lance déjà tout seul, au plus une fois par heure.
 * Avec un cron, elle tourne même quand personne n'utilise l'outil, par exemple :
 *   17 * * * *  php /chemin/vers/tentez-et-remportez/outils/maintenance.php
 * Efface les compteurs d'essais périmés et, si conservation_jours > 0 dans config.php,
 * les événements inutilisés depuis ce nombre de jours.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__ . '/../src/jackpot.php';
if (!is_dir(jk_donnees())) exit(0);
$n = jk_maintenance();
@touch(jk_donnees() . '/.maintenance');
if ($n) echo date('Y-m-d H:i'), " jackpot : $n événement(s) inutilisé(s) effacé(s)\n";
