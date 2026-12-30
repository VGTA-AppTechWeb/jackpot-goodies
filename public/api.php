<?php
/**
 * Tentez & Remportez — API de la tablette (Jouer) et du téléphone (Stocks) : code + PIN.
 * Un fichier JSON par événement (voir src/jackpot.php), écritures sous verrou exclusif, lectures sous
 * verrou partagé. Le PIN (4 chiffres, haché) est exigé pour toute action sauf ping.
 * Essais de PIN limités par adresse IP. La création d'un événement se fait dans l'admin.
 *
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require __DIR__ . '/../src/jackpot.php';
header('X-Content-Type-Options: nosniff');

define('MAX_BODY', 65536);     // 64 Ko : largement assez pour 50 cadeaux
define('MAX_GIFTS', 50);
define('ESSAIS_LIBRES', max(1, (int)jk_config()['essais_pin']));   // essais de PIN faux avant blocage
define('ERR_PIN', 'Code ou PIN incorrect');

// ── Helpers ──────────────────────────────────────────────────────────────────
function ok($data)  { echo json_encode(['ok' => true,  'data' => $data], JSON_UNESCAPED_UNICODE); exit; }
function err($msg, $code = 400) { http_response_code($code); echo json_encode(['ok' => false, 'error' => $msg], JSON_UNESCAPED_UNICODE); exit; }

function cleanCode($code): string {
    if (!is_string($code)) err('Code de session invalide');
    $c = jk_code($code);
    if (!jk_code_valide($c)) err('Code de session invalide');
    return $c;
}

/** Fichier de l'événement ; code inconnu = même réponse qu'un PIN faux (après comptage par checkPin). */
function sessionFile($code): string { return jk_fichier(cleanCode($code)) ?? err(ERR_PIN, 403); }

/** Écriture sous verrou (jk_maj) ; événement supprimé entre-temps = refus comme un PIN faux. */
function withLock(string $file, callable $callback): array {
    return jk_maj($file, $callback) ?? err(ERR_PIN, 403);
}

/**
 * Vérifie le PIN. Code inconnu et PIN faux donnent la même réponse (pas d'oracle).
 * Essais faux comptés par adresse IP : après ESSAIS_LIBRES échecs, blocage de 1 min, puis 2, 4…
 * jusqu'à 1 h, sans même vérifier le PIN. Le compteur repart à zéro après 1 h sans essai.
 * Un bon PIN ne remet pas le compteur à zéro : un appareil légitime sur le même réseau
 * n'efface pas les échecs d'un intrus.
 */
function checkPin($code, array $body): array {
    $file = jk_fichier(cleanCode($code));
    $cle = jk_dossier_essais() . '/pin-' . jk_ip_cle() . '.json';
    $jeton = bin2hex(random_bytes(6));
    // Sous verrou : blocage en cours ? sinon on note cette vérification « en cours ». Le nombre de
    // vérifications simultanées est borné par les essais restants (+ 4 pour la tablette et le téléphone),
    // sinon 30 requêtes en parallèle passeraient toutes avant que les échecs soient comptés.
    $attente = jk_compteur($cle, function (&$d) use ($jeton) {
        if (time() - (int)($d['last'] ?? 0) > 3600) { $d['n'] = 0; unset($d['jusqua']); }
        $d['p'] = array_filter($d['p'] ?? [], fn($t) => $t > time() - 30); // en cours depuis < 30 s
        if ((int)($d['jusqua'] ?? 0) > time()) return (int)$d['jusqua'] - time();
        if (count($d['p']) >= max(1, ESSAIS_LIBRES - (int)($d['n'] ?? 0)) + 4) return 30;
        $d['p'][$jeton] = time();
        return 0;
    });
    if ($attente > 0) err('Trop d\'essais. Réessayez dans ' . max(1, (int)ceil($attente / 60)) . ' min.', 429);

    $data = $file ? jk_lire($file) : [];
    $hash = $data['pinHash'] ?? '';
    $pin = $body['pin'] ?? '';
    $pin = is_int($pin) ? sprintf('%04d', $pin) : (is_string($pin) ? $pin : '');
    $bon = $data && is_string($hash) && $hash !== '' && preg_match('/^\d{4}$/', $pin) && password_verify($pin, $hash);
    jk_compteur($cle, function (&$d) use ($jeton, $bon) {
        unset($d['p'][$jeton]);
        if ($bon) return;
        $d['n'] = (int)($d['n'] ?? 0) + 1;
        $d['last'] = time();
        if ($d['n'] >= ESSAIS_LIBRES) $d['jusqua'] = time() + min(3600, 60 * (2 ** min(6, $d['n'] - ESSAIS_LIBRES)));
    });
    if (!$bon) err(ERR_PIN, 403);
    return $data;
}

/** Données renvoyées au navigateur (sans hash ni journal des opérations). */
function pub(array $data): array {
    unset($data['pinHash'], $data['ops']);
    return $data;
}

/** Cadeau propre : id entier, emoji et nom courts sans HTML, stock et poids bornés. */
function cleanGift(array $g, array $base = []): ?array {
    $id = (int)($g['id'] ?? $base['id'] ?? 0);
    if ($id <= 0) return null;
    $out = $base + ['id' => $id, 'emoji' => '🎁', 'name' => 'Cadeau', 'stock' => 0, 'weight' => 10];
    $out['id'] = $id;
    if (is_string($g['emoji'] ?? null)) { $e = jk_texte($g['emoji'], 16); $out['emoji'] = $e !== '' ? $e : '🎁'; }
    if (is_string($g['name'] ?? null))  $out['name'] = jk_texte($g['name'], 60);
    if (array_key_exists('stock', $g))  $out['stock'] = max(0, min(9999, (int)$g['stock']));
    if (array_key_exists('weight', $g)) $out['weight'] = max(1, min(100, (int)$g['weight']));
    return $out;
}

/**
 * Idempotence : chaque écriture porte un identifiant `op`. Si une requête est rejouée
 * (réseau coupé après l'écriture, file hors-ligne renvoyée), elle n'est pas appliquée deux fois.
 */
function opDeja(array &$data, array $body, $val = 1): bool {
    $op = jk_texte($body['op'] ?? '', 40);
    if ($op === '') return false;
    if (isset($data['ops'][$op])) return true;
    $data['ops'][$op] = $val;
    $data['ops'] = array_slice($data['ops'], -300, null, true);
    return false;
}

// ── Entrée ───────────────────────────────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
$action = $_GET['action'] ?? '';
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_BODY) err('Données trop volumineuses', 413);
$raw = file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
if (strlen($raw) > MAX_BODY) err('Données trop volumineuses', 413);
$body = json_decode($raw, true);
if (!is_array($body)) $body = [];
$code = $body['code'] ?? '';
if ($action !== 'ping' && ($code === '' || $code === null)) err('Code manquant');
jk_maintenance_si_besoin();

switch ($action) {

    // ── Test de connexion (la liste des sessions n'est pas publique) ─────
    case 'ping':
        ok(['pong' => true]);

    // ── Charger une session ─────────────────────────────────────────────────
    case 'load':
        ok(pub(checkPin($code, $body)));

    // ── Interrogation légère (toutes les ~3 s) : données seulement si la version a changé ──
    case 'sync':
        $data = checkPin($code, $body);
        $rev = (int)($data['rev'] ?? 0);
        if (isset($body['rev']) && (int)$body['rev'] === $rev) ok(['rev' => $rev, 'same' => true]);
        ok(pub($data));

    // ── Tirage atomique côté serveur (tablette) ─────────────────────────────
    // Body: { code, op, time } → choix pondéré parmi les stocks > 0, décrément, tour, historique.
    // Repli hors-ligne : la tablette a tiré elle-même et renvoie { op, forceId, jackpot, time }.
    case 'tirer':
        checkPin($code, $body);
        $tirage = null;
        $result = withLock(sessionFile($code), function(&$data) use ($body, &$tirage) {
            $op = jk_texte($body['op'] ?? '', 40);
            $force = isset($body['forceId']) ? (int)$body['forceId'] : null;
            $gifts = $data['gifts'] ?? [];
            $idx = null;
            if ($op !== '' && isset($data['ops'][$op])) {
                // Déjà tiré (rejeu). Si la tablette a affiché un autre lot (réponse perdue), on corrige.
                $prev = $data['ops'][$op];
                $tirage = ['id' => $prev, 'jackpot' => !empty($body['jackpot']), 'replay' => true];
                foreach ($data['history'] ?? [] as $h) if (($h['op'] ?? '') === $op) { $tirage['jackpot'] = !empty($h['jackpot']); break; }
                if ($force === null || $prev == $force) return false; // rien à changer
                foreach ($gifts as $i => $g) {
                    if ($g['id'] == $prev)  $gifts[$i]['stock'] = (int)$g['stock'] + 1;
                    if ($g['id'] == $force) { $gifts[$i]['stock'] = max(0, (int)$g['stock'] - 1); $idx = $i; }
                }
                $data['gifts'] = $gifts;
                $data['ops'][$op] = $force;
                $tirage['id'] = $force;
                if ($idx !== null) foreach ($data['history'] ?? [] as $k => $h) {
                    if (($h['op'] ?? '') === $op) {
                        $data['history'][$k]['emoji']   = $gifts[$idx]['emoji'];
                        $data['history'][$k]['name']    = $gifts[$idx]['name'];
                        $data['history'][$k]['jackpot'] = $tirage['jackpot'] = !empty($body['jackpot']);
                    }
                }
                return;
            }
            $horsStock = false;
            if ($force !== null) {
                foreach ($gifts as $i => $g) if ($g['id'] == $force) $idx = $i;
                if ($idx !== null && (int)$gifts[$idx]['stock'] <= 0) $horsStock = true; // deux tablettes hors ligne
                $jackpot = !empty($body['jackpot']);
            } else {
                $tot = 0;
                foreach ($gifts as $g) if ((int)$g['stock'] > 0) $tot += max(1, (int)($g['weight'] ?? 1));
                if ($tot === 0) return false; // plus de cadeaux : rien à écrire
                $r = random_int(1, $tot);
                foreach ($gifts as $i => $g) {
                    if ((int)$g['stock'] <= 0) continue;
                    $r -= max(1, (int)($g['weight'] ?? 1));
                    if ($r <= 0) { $idx = $i; break; }
                }
                $jackpot = random_int(0, 9999) < (int)($data['jackpotChance'] ?? 15) * 100;
            }
            if ($idx === null) return false;
            $data['gifts'][$idx]['stock'] = max(0, (int)$gifts[$idx]['stock'] - 1);
            $data['tours'] = (int)($data['tours'] ?? 0) + 1;
            $time = preg_match('/^\d{2}:\d{2}$/', (string)($body['time'] ?? '')) ? $body['time'] : date('H:i');
            if (!isset($data['history'])) $data['history'] = [];
            $entree = ['emoji' => $gifts[$idx]['emoji'], 'name' => $gifts[$idx]['name'],
                       'jackpot' => $jackpot, 'time' => $time, 'op' => $op];
            if ($horsStock) $entree['horsStock'] = true;
            array_unshift($data['history'], $entree);
            $data['history'] = array_slice($data['history'], 0, 100);
            if ($op !== '') {
                $data['ops'][$op] = $gifts[$idx]['id'];
                $data['ops'] = array_slice($data['ops'], -300, null, true);
            }
            $tirage = ['id' => $gifts[$idx]['id'], 'jackpot' => $jackpot];
        });
        ok(['tirage' => $tirage, 'session' => pub($result)]);

    // ── Variations de stock / tours / annulation d'un tour ─────────────────
    // Body: { code, op, deltas: [{ id, delta }], tourDelta: -1, removeHistoryOp }
    case 'delta':
        checkPin($code, $body);
        $result = withLock(sessionFile($code), function(&$data) use ($body) {
            if (opDeja($data, $body)) return false;
            if (is_string($body['removeHistoryOp'] ?? null) && !empty($data['history'])) {
                foreach ($data['history'] as $k => $h) {
                    if (($h['op'] ?? '') === $body['removeHistoryOp']) { array_splice($data['history'], $k, 1); break; }
                }
            }
            foreach (is_array($body['deltas'] ?? null) ? $body['deltas'] : [] as $d) {
                if (!is_array($d)) continue;
                $id = (int)($d['id'] ?? 0);
                $delta = max(-9999, min(9999, (int)($d['delta'] ?? 0)));
                if (!$id || !$delta) continue;
                foreach ($data['gifts'] as &$g) {
                    if ($g['id'] == $id) $g['stock'] = max(0, min(9999, (int)$g['stock'] + $delta));
                }
                unset($g);
            }
            if (!empty($body['tourDelta'])) {
                $data['tours'] = max(0, (int)($data['tours'] ?? 0) + max(-1, min(1, (int)$body['tourDelta'])));
            }
        });
        ok(pub($result));

    // ── Patch depuis l'écran Stocks : champ d'un cadeau, ajout, suppression, % jackpot, animation ──
    case 'patch':
        checkPin($code, $body);
        $result = withLock(sessionFile($code), function(&$data) use ($body) {
            if (opDeja($data, $body)) return false;
            if (!isset($data['gifts']) || !is_array($data['gifts'])) $data['gifts'] = [];
            foreach (is_array($body['gifts'] ?? null) ? $body['gifts'] : [] as $patch) {
                if (!is_array($patch) || (int)($patch['id'] ?? 0) <= 0) continue;
                $trouve = false;
                foreach ($data['gifts'] as $i => $g) {
                    if ($g['id'] == $patch['id']) { $data['gifts'][$i] = cleanGift($patch, $g); $trouve = true; }
                }
                // Nouveau cadeau (id absent)
                if (!$trouve && isset($patch['name']) && count($data['gifts']) < MAX_GIFTS) {
                    $data['gifts'][] = cleanGift($patch);
                }
            }
            if (is_array($body['removeIds'] ?? null)) {
                $ids = array_map('intval', $body['removeIds']);
                $data['gifts'] = array_values(array_filter($data['gifts'], fn($g) => !in_array((int)$g['id'], $ids, true)));
            }
            if (is_string($body['animation'] ?? null) && isset(JK_ANIMATIONS[$body['animation']])) $data['animation'] = $body['animation'];
            if (isset($body['jackpotChance'])) $data['jackpotChance'] = max(0, min(100, (int)$body['jackpotChance']));
        });
        ok(pub($result));

    // ── Remise à zéro du compteur de tours ──────────────────────────────────
    case 'resetTours':
        checkPin($code, $body);
        $result = withLock(sessionFile($code), function(&$data) use ($body) {
            if (opDeja($data, $body)) return false;
            $data['tours'] = 0;
        });
        ok(pub($result));


    default:
        err('Action inconnue');
}
