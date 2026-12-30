<?php
/**
 * Tentez & Remportez — fonctions communes (api.php, admin.php, outils/).
 * Ne fait que définir des fonctions et lire les réglages (config.php).
 *
 * Données (dossier réglable, voir config.exemple.php) :
 *   evenements/<code>.json   un fichier par événement
 *   essais/                  compteurs d'essais (PIN faux et connexions admin, par adresse IP hachée)
 *   .maintenance             date de la dernière maintenance automatique
 *
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
if (PHP_SAPI !== 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); exit; }

const JK_VERSION = '1.3.0';

/** Animations du tirage connues (une par fichier animations/<nom>.js) : la seule liste acceptée par le serveur. */
const JK_ANIMATIONS = [
    'machine' => '🎰 Machine à sous',     'roue'      => '🎡 Roue de la fortune', 'capsule' => '🔮 Capsule surprise',
    'ticket'  => '🎫 Ticket à gratter',   'coffre'    => '💰 Coffre au trésor',   'pince'   => '🧸 Pince à peluches',
    'plinko'  => '🟡 Plinko',             'canards'   => '🦆 Pêche aux canards',  'chamboule' => '🥫 Chamboule-tout',
    'cible'   => '🏹 Tir à l\'arc',       'pinata'    => '🪅 Piñata',
];

// ── Réglages ─────────────────────────────────────────────────────────────────
function jk_config(): array {
    static $c = null;
    if ($c !== null) return $c;
    $defaut = [
        'admin_hash'          => '',
        'dossier_donnees'     => dirname(__DIR__) . '/data',
        'proxys_de_confiance' => [],
        'conservation_jours'  => 0,
        'essais_pin'          => 5,
    ];
    $f = dirname(__DIR__) . '/config.php';
    $lu = is_file($f) ? (include $f) : [];
    $c = array_merge($defaut, is_array($lu) ? $lu : []);
    $c['config_presente'] = is_file($f);
    return $c;
}

function jk_donnees(): string { return rtrim((string)jk_config()['dossier_donnees'], '/\\'); }
function jk_dossier_evenements(): string { return jk_donnees() . '/evenements'; }
function jk_dossier_essais(): string { return jk_donnees() . '/essais'; }

function jk_e($s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

/**
 * Crée un dossier de données s'il manque. Chaque dossier reçoit un .htaccess qui refuse tout accès
 * (Apache) et un index.html vide : une protection de plus si le dossier se trouve dans la racine web.
 */
function jk_dossier(string $d): string {
    if (!is_dir($d)) @mkdir($d, 0750, true);
    $racine = jk_donnees();
    if (strpos($d, $racine) === 0 && is_dir($racine) && !is_file($racine . '/.htaccess')) {
        @file_put_contents($racine . '/.htaccess', "# Données de Tentez & Remportez : jamais servies\nRequire all denied\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
        @file_put_contents($racine . '/index.html', '');
    }
    return $d;
}

// ── Réseau : HTTPS et adresse IP (proxys de confiance) ──────────────────────
/** L'adresse REMOTE_ADDR est-elle un proxy de confiance (IP exacte ou plage CIDR) ? */
function jk_ip_de_confiance(string $ip): bool {
    foreach ((array)jk_config()['proxys_de_confiance'] as $p) {
        $p = trim((string)$p);
        if ($p === '') continue;
        if (strpos($p, '/') === false) { if ($ip === $p) return true; continue; }
        [$reseau, $bits] = explode('/', $p, 2);
        $a = @inet_pton($ip); $b = @inet_pton($reseau); $bits = (int)$bits;
        if ($a === false || $b === false || strlen($a) !== strlen($b)) continue;
        $octets = intdiv($bits, 8); $reste = $bits % 8;
        if (substr($a, 0, $octets) !== substr($b, 0, $octets)) continue;
        if ($reste === 0) return true;
        $masque = chr((0xFF << (8 - $reste)) & 0xFF);
        if ((ord($a[$octets]) & ord($masque)) === (ord($b[$octets]) & ord($masque))) return true;
    }
    return false;
}

/**
 * Adresse IP du visiteur. X-Forwarded-For n'est lu que si la requête vient d'un proxy de confiance
 * (réglage proxys_de_confiance) : on prend alors la dernière adresse qui n'est pas un proxy de confiance.
 */
function jk_ip(): string {
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '');
    if (!jk_ip_de_confiance($ip) || empty($_SERVER['HTTP_X_FORWARDED_FOR'])) return $ip;
    $chaine = array_reverse(array_map('trim', explode(',', (string)$_SERVER['HTTP_X_FORWARDED_FOR'])));
    foreach ($chaine as $x) {
        if (filter_var($x, FILTER_VALIDATE_IP) === false) break;
        if (!jk_ip_de_confiance($x)) return $x;
        $ip = $x;
    }
    return $ip;
}

function jk_ip_cle(): string { return substr(hash('sha256', 'jackpot:' . jk_ip()), 0, 16); }

function jk_https(): bool {
    if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') return true;
    return jk_ip_de_confiance((string)($_SERVER['REMOTE_ADDR'] ?? ''))
        && strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
}

// ── Événements ───────────────────────────────────────────────────────────────
function jk_code(string $c): string { return strtolower(preg_replace('/[^a-zA-Z0-9\-_]/', '', $c)); }
function jk_code_valide(string $c): bool { return (bool)preg_match('/^[a-z0-9\-_]{1,64}$/', $c); }

/** Fichier de l'événement, ou null s'il n'existe pas. */
function jk_fichier(string $code): ?string {
    if (!jk_code_valide($code)) return null;
    $f = jk_dossier_evenements() . '/' . $code . '.json';
    return is_file($f) ? $f : null;
}

/** Lecture sous verrou partagé : jamais un fichier à moitié écrit. */
function jk_lire(string $f): array {
    $fh = @fopen($f, 'r');
    if (!$fh) return [];
    flock($fh, LOCK_SH);
    $raw = stream_get_contents($fh);
    flock($fh, LOCK_UN); fclose($fh);
    return ($raw && trim($raw)) ? (json_decode($raw, true) ?? []) : [];
}

/**
 * Ouvre l'événement sous verrou exclusif, exécute $cb(array &$data), réécrit et libère.
 * $cb renvoie false pour ne rien écrire. Renvoie null si l'événement n'existe plus (jamais recréé).
 */
function jk_maj(string $f, callable $cb): ?array {
    $fh = @fopen($f, 'r+');
    if (!$fh) return null;
    flock($fh, LOCK_EX);
    clearstatcache(true, $f);
    if (!is_file($f)) { flock($fh, LOCK_UN); fclose($fh); return null; }  // supprimé pendant l'attente du verrou
    $raw  = stream_get_contents($fh);
    $data = ($raw && trim($raw)) ? (json_decode($raw, true) ?? []) : [];
    if ($cb($data) !== false) {
        $data['updatedAt'] = date('c');
        $data['rev'] = (int)($data['rev'] ?? 0) + 1;   // version : les appareils ne rechargent que si elle change
        ftruncate($fh, 0); rewind($fh);
        fwrite($fh, json_encode($data, JSON_UNESCAPED_UNICODE));
        fflush($fh);
    }
    flock($fh, LOCK_UN); fclose($fh);
    return $data;
}

/** Supprime l'événement sous son verrou (une écriture en cours se termine avant). */
function jk_supprimer(string $f): bool {
    $fh = @fopen($f, 'r+');
    if (!$fh) return false;
    flock($fh, LOCK_EX); $ok = @unlink($f); flock($fh, LOCK_UN); fclose($fh);
    return $ok;
}

/** Nouveau PIN (haché) : tablette et téléphone devront le retaper. */
function jk_changer_pin(string $f, string $pin): bool {
    if (!preg_match('/^\d{4}$/', $pin)) return false;
    return (bool)jk_maj($f, function (array &$d) use ($pin) { $d['pinHash'] = password_hash($pin, PASSWORD_DEFAULT); });
}

/** Animation connue, sinon la machine à sous (événements d'avant ce réglage). Jamais de texte libre. */
function jk_animation($v): string { return is_string($v) && isset(JK_ANIMATIONS[$v]) ? $v : 'machine'; }

/** Change l'animation du tirage : la tablette la prend en 3 s (rev +1). */
function jk_changer_animation(string $f, string $v): bool {
    if (!isset(JK_ANIMATIONS[$v])) return false;
    return (bool)jk_maj($f, function (array &$d) use ($v) { $d['animation'] = $v; });
}

/** Petit fichier JSON de compteur sous verrou. */
function jk_compteur(string $f, callable $cb) {
    jk_dossier(dirname($f));
    $fh = @fopen($f, 'c+');
    if (!$fh) return null;
    flock($fh, LOCK_EX);
    $raw = stream_get_contents($fh);
    $d = $raw ? (json_decode($raw, true) ?: []) : [];
    $r = $cb($d);
    ftruncate($fh, 0); rewind($fh); fwrite($fh, json_encode($d)); fflush($fh);
    flock($fh, LOCK_UN); fclose($fh);
    return $r;
}

/** Texte affichable : sans balises, sans retours ligne, longueur bornée. */
function jk_texte($v, int $max): string {
    if (!is_string($v) && !is_int($v) && !is_float($v)) return '';
    $t = trim(preg_replace('/[\x00-\x1F\x7F<>]/u', '', strip_tags((string)$v)) ?? '');
    return preg_match('/^.{0,' . $max . '}/us', $t, $m) ? $m[0] : '';   // tronque sans couper un caractère
}

function jk_lots_par_defaut(): array {
    return [
        ['id' => 1, 'emoji' => '🧢', 'name' => 'Casquette',    'stock' => 10, 'weight' => 30],
        ['id' => 2, 'emoji' => '👕', 'name' => 'T-Shirt',      'stock' => 8,  'weight' => 25],
        ['id' => 3, 'emoji' => '🎒', 'name' => 'Sac à dos',    'stock' => 5,  'weight' => 15],
        ['id' => 4, 'emoji' => '🎧', 'name' => 'Casque audio', 'stock' => 3,  'weight' => 8],
        ['id' => 5, 'emoji' => '🏆', 'name' => 'Grand prix',   'stock' => 1,  'weight' => 2],
        ['id' => 6, 'emoji' => '🖊️', 'name' => 'Stylo',        'stock' => 20, 'weight' => 40],
    ];
}

/** Crée un événement (depuis l'admin). Renvoie [code, null] ou [null, message d'erreur]. */
function jk_creer(string $code, string $nom, string $pin): array {
    $code = jk_code($code);
    if (!jk_code_valide($code)) return [null, 'Choisissez un code (lettres, chiffres, - ou _, 64 caractères maximum).'];
    if (!preg_match('/^\d{4}$/', $pin)) return [null, 'Choisissez un PIN à 4 chiffres.'];
    $neuve = [
        'name'          => jk_texte($nom, 60) ?: $code,
        'jackpotChance' => 15,
        'animation'     => 'machine',
        'gifts'         => jk_lots_par_defaut(),
        'tours'         => 0,
        'history'       => [],
        'createdAt'     => date('c'),
        'updatedAt'     => date('c'),
        'rev'           => 1,
        'pinHash'       => password_hash($pin, PASSWORD_DEFAULT),
    ];
    $f = jk_dossier(jk_dossier_evenements()) . '/' . $code . '.json';
    $fh = @fopen($f, 'x');   // « x » : échoue si le code existe déjà
    if (!$fh) return [null, is_file($f) ? 'Ce code est déjà pris : choisissez-en un autre.' : 'Création impossible : le dossier des données est-il accessible en écriture ?'];
    fwrite($fh, json_encode($neuve, JSON_UNESCAPED_UNICODE)); fclose($fh);
    return [$code, null];
}

/** Tous les événements, les plus récents d'abord. Ajoute _code et _fichier. */
function jk_evenements(): array {
    $ev = [];
    foreach (glob(jk_dossier_evenements() . '/*.json') ?: [] as $f) {
        $d = jk_lire($f);
        if (!$d) continue;
        $ev[] = $d + ['_code' => basename($f, '.json'), '_fichier' => $f];
    }
    usort($ev, fn($a, $b) => strcmp($b['updatedAt'] ?? $b['createdAt'] ?? '', $a['updatedAt'] ?? $a['createdAt'] ?? ''));
    return $ev;
}

function jk_quand($iso): string { $t = $iso ? strtotime($iso) : 0; return $t ? date('d/m/Y H:i', $t) : '—'; }

// ── Maintenance (sans cron : au plus une fois par heure, lancée par l'outil lui-même) ──
/**
 * Efface les compteurs d'essais périmés et, si conservation_jours > 0, les événements inutilisés depuis
 * ce nombre de jours. Renvoie le nombre d'événements effacés.
 */
function jk_maintenance(): int {
    $n = 0;
    $jours = (int)jk_config()['conservation_jours'];
    if ($jours > 0) {
        $limite = date('c', time() - $jours * 86400);
        foreach (jk_evenements() as $ev) {
            if (($ev['updatedAt'] ?? $ev['createdAt'] ?? '') < $limite && jk_supprimer($ev['_fichier'])) $n++;
        }
    }
    // Blocages d'au plus 1 h : compteurs inutiles après 2 h sans essai
    foreach (glob(jk_dossier_essais() . '/*.json') ?: [] as $f) if (filemtime($f) < time() - 7200) @unlink($f);
    return $n;
}

/** Lance la maintenance si la dernière date de plus d'une heure (un seul processus à la fois). */
function jk_maintenance_si_besoin(): void {
    if (!is_dir(jk_donnees())) return;
    $f = jk_donnees() . '/.maintenance';
    if (is_file($f) && filemtime($f) > time() - 3600) return;
    $fh = @fopen($f, 'c');
    if (!$fh) return;
    if (flock($fh, LOCK_EX | LOCK_NB)) {
        clearstatcache(true, $f);
        if (!(filesize($f) > 0 && filemtime($f) > time() - 3600)) {
            ftruncate($fh, 0); fwrite($fh, date('c')); fflush($fh);
            @touch($f);
            jk_maintenance();
        }
        flock($fh, LOCK_UN);
    }
    fclose($fh);
}
