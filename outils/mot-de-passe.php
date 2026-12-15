<?php
/**
 * Crée le hachage du mot de passe de l'administration.
 * Usage : php outils/mot-de-passe.php
 * Puis collez la ligne affichée dans config.php (elle remplace la ligne admin_hash vide).
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

function lire_masque(string $invite): string {
    fwrite(STDOUT, $invite);
    $masque = DIRECTORY_SEPARATOR === '/' && function_exists('shell_exec') && posix_isatty_sur(STDIN);
    if ($masque) shell_exec('stty -echo');
    $l = fgets(STDIN);
    if ($masque) { shell_exec('stty echo'); fwrite(STDOUT, PHP_EOL); }
    return rtrim((string)$l, "\r\n");
}
function posix_isatty_sur($f): bool { return function_exists('posix_isatty') ? @posix_isatty($f) : (function_exists('stream_isatty') && @stream_isatty($f)); }

$mdp = lire_masque('Nouveau mot de passe de l\'administration (12 caractères minimum) : ');
if ((function_exists('mb_strlen') ? mb_strlen($mdp) : strlen($mdp)) < 12) { fwrite(STDERR, "Trop court : 12 caractères minimum.\n"); exit(1); }
if (lire_masque('Retapez-le : ') !== $mdp) { fwrite(STDERR, "Les deux saisies sont différentes.\n"); exit(1); }

$hash = password_hash($mdp, PASSWORD_DEFAULT);
echo PHP_EOL, 'Collez cette ligne dans config.php (elle remplace la ligne admin_hash vide) :', PHP_EOL, PHP_EOL,
     "    'admin_hash' => '", $hash, "',", PHP_EOL, PHP_EOL,
     "Le mot de passe lui-même n'est enregistré nulle part.", PHP_EOL;
