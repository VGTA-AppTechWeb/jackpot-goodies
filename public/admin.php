<?php
/**
 * Tentez & Remportez — administration : créer un événement, voir ses chiffres, changer son PIN ou l'animation, le supprimer,
 * lever les blocages d'essais de PIN.
 *
 * Accès : mot de passe haché dans config.php (admin_hash, créé par « php outils/mot-de-passe.php »).
 * Sans mot de passe réglé, l'admin reste fermée. Session PHP (HttpOnly, SameSite=Strict, Secure en HTTPS),
 * jeton CSRF, 10 erreurs de mot de passe en 15 min par adresse IP, puis refus.
 *
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
ini_set('display_errors', '0');
require __DIR__ . '/../src/jackpot.php';

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header("Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");

const ADMIN_ESSAIS = 10;          // erreurs de mot de passe…
const ADMIN_FENETRE = 15 * 60;    // …sur 15 minutes, puis refus
const ADMIN_DUREE = 12 * 3600;    // session admin : 12 h sans activité

$config = jk_config();
$hash = (string)$config['admin_hash'];

// ── Admin fermée tant qu'aucun mot de passe n'est réglé ─────────────────────
if ($hash === '') {
    http_response_code(403);
    page_debut('Admin fermée');
    ?>
    <section class="carte etroite">
      <h2>🔒 Administration fermée</h2>
      <p>Aucun mot de passe d'administration n'est réglé : l'admin reste fermée.</p>
      <ol>
        <li><?php if (!$config['config_presente']): ?>Copiez <code>config.exemple.php</code> en <code>config.php</code> (à la racine du projet).<?php else: ?><code>config.php</code> est bien présent.<?php endif; ?></li>
        <li>Dans un terminal, à la racine du projet : <code>php outils/mot-de-passe.php</code><br>
          (avec Docker : <code>docker compose run --rm jackpot php /var/www/outils/mot-de-passe.php</code>)</li>
        <li>Collez la ligne <code>'admin_hash' =&gt; '…'</code> obtenue dans <code>config.php</code>, puis rechargez cette page.</li>
      </ol>
      <p class="muted">Le mot de passe n'est jamais enregistré en clair : seul son hachage est conservé.</p>
    </section>
    <?php
    page_fin();
    exit;
}

// ── Session ─────────────────────────────────────────────────────────────────
// Chemin du cookie : celui vu par le navigateur (REQUEST_URI), pas SCRIPT_NAME (différent si un .htaccess réécrit l'adresse)
$chemin = rtrim(str_replace('\\', '/', dirname((string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/')), '/') . '/';
session_name('jk_admin');
session_set_cookie_params(['lifetime' => 0, 'path' => $chemin, 'httponly' => true, 'samesite' => 'Strict', 'secure' => jk_https()]);
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
session_start();
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
$csrf = $_SESSION['csrf'];

$connecte = !empty($_SESSION['admin'])
    && hash_equals((string)($_SESSION['empreinte'] ?? ''), hash('sha256', $hash))   // mot de passe changé = déconnexion
    && (int)($_SESSION['vu'] ?? 0) > time() - ADMIN_DUREE;
if ($connecte) $_SESSION['vu'] = time();

/** Jeton CSRF + même origine (en-têtes Origin/Referer quand le navigateur les envoie). */
function csrf_verifier(string $csrf): void {
    $ok = hash_equals($csrf, (string)($_POST['csrf'] ?? ''));
    $hote = (string)($_SERVER['HTTP_HOST'] ?? '');
    foreach (['HTTP_ORIGIN', 'HTTP_REFERER'] as $h) {
        if (!empty($_SERVER[$h]) && parse_url((string)$_SERVER[$h], PHP_URL_HOST) . (parse_url((string)$_SERVER[$h], PHP_URL_PORT) ? ':' . parse_url((string)$_SERVER[$h], PHP_URL_PORT) : '') !== $hote) $ok = false;
    }
    if (!$ok) { http_response_code(403); exit('Requête refusée (jeton de sécurité expiré) : rechargez la page.'); }
}

/** Erreurs de connexion récentes pour cette adresse IP (sur ADMIN_FENETRE). */
function erreurs_admin(bool $ajouter = false): int {
    return (int)jk_compteur(jk_dossier_essais() . '/admin-' . jk_ip_cle() . '.json', function (&$d) use ($ajouter) {
        $d = array_values(array_filter(is_array($d) ? $d : [], fn($t) => is_int($t) && $t > time() - ADMIN_FENETRE));
        if ($ajouter) $d[] = time();
        return count($d);
    });
}

// ── Connexion / déconnexion ─────────────────────────────────────────────────
$erreur = '';
if (!$connecte) {
    if (erreurs_admin() >= ADMIN_ESSAIS) {
        http_response_code(429);
        $erreur = 'Trop d\'essais depuis cette adresse. Réessayez dans 15 minutes.';
    } elseif ($_SERVER['REQUEST_METHOD'] === 'POST' && ($_POST['action'] ?? '') === 'connexion') {
        csrf_verifier($csrf);
        if (password_verify((string)($_POST['mot_de_passe'] ?? ''), $hash)) {
            session_regenerate_id(true);
            $_SESSION = ['admin' => true, 'empreinte' => hash('sha256', $hash), 'vu' => time(), 'csrf' => bin2hex(random_bytes(32))];
            header('Location: admin.php', true, 303);
            exit;
        }
        $n = erreurs_admin(true);
        $erreur = $n >= ADMIN_ESSAIS ? 'Trop d\'essais depuis cette adresse. Réessayez dans 15 minutes.' : 'Mot de passe incorrect.';
        if ($n >= ADMIN_ESSAIS) http_response_code(429);
    }
    page_debut('Connexion');
    ?>
    <section class="carte etroite">
      <h2>🔑 Administration</h2>
      <?php if ($erreur): ?><p class="flash err" role="alert"><?= jk_e($erreur) ?></p><?php endif; ?>
      <form method="post">
        <input type="hidden" name="csrf" value="<?= jk_e($csrf) ?>"><input type="hidden" name="action" value="connexion">
        <label>Mot de passe
          <input type="password" name="mot_de_passe" required autofocus autocomplete="current-password"></label>
        <button class="plein">Se connecter</button>
      </form>
      <?php if (!jk_https()): ?><p class="muted">⚠ Connexion non chiffrée (HTTP) : le mot de passe circule en clair sur le réseau. Utilisez HTTPS dès que possible (voir le README).</p><?php endif; ?>
    </section>
    <?php
    page_fin();
    exit;
}

// ── Actions (connecté) ──────────────────────────────────────────────────────
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verifier($csrf);
    $action = (string)($_POST['action'] ?? '');
    $code = jk_code((string)($_POST['code'] ?? ''));
    $msg = 'erreur';
    if ($action === 'deconnexion') {
        $_SESSION = [];
        session_destroy();
        header('Location: admin.php', true, 303);
        exit;
    } elseif ($action === 'creer') {
        [$cree, $err] = jk_creer((string)($_POST['code'] ?? ''), (string)($_POST['nom'] ?? ''), (string)($_POST['pin'] ?? ''));
        if ($err !== null) { $_SESSION['erreur_creation'] = $err; $_SESSION['saisie'] = ['code' => (string)($_POST['code'] ?? ''), 'nom' => (string)($_POST['nom'] ?? '')]; $msg = 'creation'; }
        else { $msg = 'cree'; $code = $cree; }
    } elseif ($action === 'debloquer') {
        foreach (glob(jk_dossier_essais() . '/pin-*.json') ?: [] as $f) @unlink($f);
        $msg = 'debloque';
    } elseif ($f = jk_fichier($code)) {
        if ($action === 'pin') $msg = jk_changer_pin($f, (string)($_POST['pin'] ?? '')) ? 'pin' : 'pinfaux';
        if ($action === 'animation') $msg = jk_changer_animation($f, (string)($_POST['animation'] ?? '')) ? 'animation' : 'erreur';
        if ($action === 'supprimer') $msg = jk_supprimer($f) ? 'supprime' : 'erreur';
    }
    header('Location: admin.php?msg=' . $msg . ($code !== '' ? '&code=' . rawurlencode($code) : ''), true, 303);
    exit;
}

jk_maintenance_si_besoin();

// ── Lecture ─────────────────────────────────────────────────────────────────
$events = jk_evenements();
$bloques = 0;
foreach (glob(jk_dossier_essais() . '/pin-*.json') ?: [] as $f) {
    $d = json_decode((string)@file_get_contents($f), true);
    if ((int)($d['jusqua'] ?? 0) > time()) $bloques++;
}
$codeMsg = jk_code((string)($_GET['code'] ?? ''));
$messages = [
    'pin'      => ['ok',  "PIN de « $codeMsg » changé. Retapez-le sur la tablette et le téléphone."],
    'pinfaux'  => ['err', 'Le PIN doit faire exactement 4 chiffres.'],
    'animation' => ['ok', "Animation de « $codeMsg » changée : la tablette l'affiche dans les secondes qui suivent."],
    'supprime' => ['ok',  "Événement « $codeMsg » supprimé."],
    'cree'     => ['ok',  "Événement « $codeMsg » créé. Ouvrez le jeu sur la tablette (Jouer) et le téléphone (Stocks) avec son code et son PIN."],
    'debloque' => ['ok',  'Blocages des essais de PIN levés.'],
    'creation' => ['err', (string)($_SESSION['erreur_creation'] ?? 'Création impossible.')],
    'erreur'   => ['err', 'Action impossible (événement introuvable ?).'],
];
$flash = $messages[$_GET['msg'] ?? ''] ?? null;
$saisie = ($_GET['msg'] ?? '') === 'creation' ? ($_SESSION['saisie'] ?? []) : [];
unset($_SESSION['erreur_creation'], $_SESSION['saisie']);
$avertissements = verifier_installation();

page_debut('Administration');
?>
<header class="barre-haut">
  <h1>🎰 Tentez &amp; Remportez · Admin</h1>
  <a class="btn" href="./">Ouvrir le jeu</a>
  <form method="post"><input type="hidden" name="csrf" value="<?= jk_e($csrf) ?>"><input type="hidden" name="action" value="deconnexion"><button>Se déconnecter</button></form>
</header>

<?php foreach ($avertissements as $a): ?><p class="flash err" role="alert">⚠ <?= $a ?></p><?php endforeach; ?>
<?php if ($flash): ?><p class="flash <?= $flash[0] ?>" role="status"><?= jk_e($flash[1]) ?></p><?php endif; ?>

<section class="carte">
  <h2>Nouvel événement</h2>
  <p class="muted">Le code et le PIN suffisent ensuite pour jouer sur la tablette et gérer les stocks sur le téléphone.
    Six lots d'exemple sont créés : modifiez-les depuis l'écran Stocks.</p>
  <form method="post" class="creer" autocomplete="off">
    <input type="hidden" name="csrf" value="<?= jk_e($csrf) ?>"><input type="hidden" name="action" value="creer">
    <label>Code (à taper sur la tablette)
      <input name="code" required maxlength="64" pattern="[A-Za-z0-9_\-]+" placeholder="ex : salon2027" spellcheck="false" value="<?= jk_e($saisie['code'] ?? '') ?>"></label>
    <label>Nom affiché
      <input name="nom" maxlength="60" placeholder="ex : Salon de l'artisanat" value="<?= jk_e($saisie['nom'] ?? '') ?>"></label>
    <label>PIN (4 chiffres)
      <input name="pin" class="pin" type="password" inputmode="numeric" pattern="\d{4}" maxlength="4" required placeholder="••••"></label>
    <button class="plein">Créer</button>
  </form>
</section>

<div class="barre">
  <span class="muted"><?= count($events) ?> événement<?= count($events) > 1 ? 's' : '' ?> ·
    <?= $bloques ?> appareil<?= $bloques > 1 ? 's' : '' ?> bloqué<?= $bloques > 1 ? 's' : '' ?> pour PIN faux</span>
  <?php if ($bloques): ?>
  <form method="post"><input type="hidden" name="csrf" value="<?= jk_e($csrf) ?>"><input type="hidden" name="action" value="debloquer">
    <button>Lever les blocages</button></form>
  <?php endif; ?>
</div>

<?php if (!$events): ?><p class="vide">Aucun événement pour l'instant : créez-en un ci-dessus.</p><?php endif; ?>
<div class="grid">
<?php foreach ($events as $ev) carte($ev, $csrf); ?>
</div>
<script>
document.querySelectorAll('form.suppr').forEach(f => f.addEventListener('submit', ev => {
  if (!confirm('Supprimer définitivement l\'événement « ' + f.dataset.nom + ' » (stocks et historique) ?')) ev.preventDefault();
}));
</script>
<?php
page_fin();

// ════════════════════════════════════════════════════════════════════════════

/**
 * Vérifications de l'installation, affichées en haut de l'admin : dossier des données accessible en
 * écriture et surtout jamais lisible depuis le web. Si le dossier se trouve sous la racine web, l'outil
 * tente de lire un fichier témoin par HTTP : s'il y parvient, les données sont exposées.
 */
function verifier_installation(): array {
    $a = [];
    $donnees = jk_donnees();
    jk_dossier(jk_dossier_evenements());
    if (!is_dir($donnees) || !is_writable($donnees)) {
        return ['Le dossier des données <code>' . jk_e($donnees) . '</code> n\'existe pas ou n\'est pas accessible en écriture par PHP.'];
    }
    $racine = realpath((string)($_SERVER['DOCUMENT_ROOT'] ?? '')) ?: '';
    $reel = realpath($donnees) ?: $donnees;
    if ($racine === '' || strpos($reel . '/', rtrim($racine, '/') . '/') !== 0) return $a;   // hors de la racine web : parfait

    // Dans la racine web : test réel, au plus une fois par heure
    $temoin = $donnees . '/temoin-acces.txt';
    $etat = $donnees . '/.verification';
    $dernier = is_file($etat) ? json_decode((string)file_get_contents($etat), true) : null;
    if (!is_array($dernier) || ($dernier['t'] ?? 0) < time() - 3600) {
        $jeton = bin2hex(random_bytes(16));
        @file_put_contents($temoin, $jeton);
        $url = (jk_https() ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost')
            . str_replace('%2F', '/', rawurlencode(substr($reel, strlen(rtrim($racine, '/'))))) . '/temoin-acces.txt';
        $ctx = stream_context_create(['http' => ['timeout' => 3, 'ignore_errors' => true], 'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]]);
        $lu = @file_get_contents($url, false, $ctx);
        $dernier = ['t' => time(), 'expose' => is_string($lu) && strpos($lu, $jeton) !== false, 'url' => $url];
        @file_put_contents($etat, json_encode($dernier));
        @unlink($temoin);
    }
    if (!empty($dernier['expose'])) {
        $a[] = '<strong>Vos données sont lisibles depuis le web</strong> (' . jk_e($dernier['url']) . '). Placez le dossier des données '
             . 'hors de la racine web (réglage <code>dossier_donnees</code>) ou protégez-le (.htaccess fourni pour Apache, règle nginx dans la documentation).';
    }
    return $a;
}

/** Carte d'un événement : chiffres, stocks, derniers gains, actions. */
function carte(array $ev, string $csrf): void {
    $gifts = is_array($ev['gifts'] ?? null) ? $ev['gifts'] : [];
    $hist  = is_array($ev['history'] ?? null) ? $ev['history'] : [];
    $stock = array_sum(array_map(fn($g) => (int)($g['stock'] ?? 0), $gifts));
    $jackpots = count(array_filter($hist, fn($h) => !empty($h['jackpot'])));
    $code = $ev['_code'];
    $nom = $ev['name'] ?? $code;
    ?>
  <section class="ev">
    <h2><?= jk_e($nom) ?>
      <small>Code <code><?= jk_e($code) ?></code> · créé le <?= jk_e(jk_quand($ev['createdAt'] ?? '')) ?> · modifié le <?= jk_e(jk_quand($ev['updatedAt'] ?? '')) ?></small></h2>
    <p><a class="btn" href="./?code=<?= jk_e(rawurlencode($code)) ?>">Ouvrir sur la tablette ou le téléphone</a></p>
    <div class="chiffres">
      <div><b><?= (int)($ev['tours'] ?? 0) ?></b><span>tours</span></div>
      <div><b><?= $stock ?></b><span>lots restants</span></div>
      <div><b><?= $jackpots ?></b><span>jackpots<?= count($hist) >= 100 ? ' (100 dern.)' : '' ?></span></div>
    </div>
    <div>
      <h3>Stocks · jackpot <?= (int)($ev['jackpotChance'] ?? 15) ?> %</h3>
      <ul>
      <?php foreach ($gifts as $g): $s = (int)($g['stock'] ?? 0); ?>
        <li><span><?= jk_e($g['emoji'] ?? '🎁') ?> <?= jk_e($g['name'] ?? '') ?></span>
          <b class="<?= $s === 0 ? 'out' : ($s <= 2 ? 'low' : '') ?>"><?= $s ?></b></li>
      <?php endforeach; if (!$gifts): ?><li class="muted">Aucun cadeau</li><?php endif; ?>
      </ul>
    </div>
    <div>
      <h3>Derniers gains</h3>
      <ul>
      <?php foreach (array_slice($hist, 0, 5) as $h): ?>
        <li><span><?= jk_e($h['emoji'] ?? '') ?> <?= jk_e($h['name'] ?? '') ?>
          <?php if (!empty($h['jackpot'])): ?><span class="jp">JACKPOT</span><?php endif; ?>
          <?php if (!empty($h['horsStock'])): ?><span class="out">⚠ hors stock</span><?php endif; ?></span>
          <span class="muted"><?= jk_e($h['time'] ?? '') ?></span></li>
      <?php endforeach; if (!$hist): ?><li class="muted">Aucun tirage</li><?php endif; ?>
      </ul>
    </div>
    <div class="actions">
      <form method="post">
        <input type="hidden" name="csrf" value="<?= jk_e($csrf) ?>"><input type="hidden" name="action" value="pin">
        <input type="hidden" name="code" value="<?= jk_e($code) ?>">
        <input name="pin" class="pin" inputmode="numeric" pattern="\d{4}" maxlength="4" required placeholder="0000"
          aria-label="Nouveau PIN pour <?= jk_e($code) ?>" autocomplete="off">
        <button>Changer le PIN</button>
      </form>
      <form method="post">
        <input type="hidden" name="csrf" value="<?= jk_e($csrf) ?>"><input type="hidden" name="action" value="animation">
        <input type="hidden" name="code" value="<?= jk_e($code) ?>">
        <select name="animation" aria-label="Animation du tirage pour <?= jk_e($code) ?>">
        <?php foreach (JK_ANIMATIONS as $k => $t): ?><option value="<?= jk_e($k) ?>"<?= $k === jk_animation($ev['animation'] ?? null) ? ' selected' : '' ?>><?= jk_e($t) ?></option><?php endforeach; ?>
        </select>
        <button>Appliquer</button>
      </form>
      <form method="post" class="suppr" data-nom="<?= jk_e($nom) ?>">
        <input type="hidden" name="csrf" value="<?= jk_e($csrf) ?>"><input type="hidden" name="action" value="supprimer">
        <input type="hidden" name="code" value="<?= jk_e($code) ?>">
        <button class="danger">Supprimer</button>
      </form>
    </div>
  </section>
<?php }

function page_debut(string $titre): void { ?><!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title><?= jk_e($titre) ?> – Tentez &amp; Remportez</title>
<link rel="icon" type="image/png" href="assets/icone-32.png">
<link rel="stylesheet" href="fonts/fonts.css">
<style>
:root{--bg:#060610;--panel:linear-gradient(160deg,#1a1a2e,#0f3460);--border:#2a2a4a;--text:#e8e8ff;
  --muted:rgba(255,255,255,.6);--accent:#FFD700;--accent2:#4cc9f0;--red:#ff6b78;--green:#2dc653;--field:rgba(255,255,255,.07);}
body.light{--bg:#e8f4ff;--panel:rgba(255,255,255,.85);--border:#a0c8f0;--text:#0a1a3a;
  --muted:rgba(10,26,58,.65);--accent:#1a7fe8;--accent2:#1a7fe8;--red:#d62839;--green:#1f9d4a;--field:#fff;
  background:linear-gradient(160deg,#fff 0%,#c8e8ff 40%,#7abfef 100%) fixed;}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font-family:'Nunito',sans-serif;min-height:100vh;padding:24px 16px 48px}
main{max-width:1100px;margin:0 auto}
.barre-haut{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:20px}
.barre-haut form{display:inline}
h1{font-family:'Luckiest Guy',sans-serif;letter-spacing:3px;font-size:2rem;color:var(--accent);flex:1}
.muted{color:var(--muted);font-size:.85rem}
p{line-height:1.5}
a{color:var(--accent2)}
button,.btn{font:inherit;font-size:.88rem;border-radius:8px;padding:7px 12px;min-height:38px;cursor:pointer;display:inline-flex;align-items:center;
  border:1px solid var(--border);background:var(--field);color:var(--text);text-decoration:none}
button:hover,.btn:hover{border-color:var(--accent2)}
button.plein{background:var(--accent);color:#111;border-color:var(--accent);font-weight:700}
body.light button.plein{color:#fff}
button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid var(--accent2);outline-offset:2px}
.danger{color:var(--red);border-color:var(--red);background:transparent}
input{font:inherit;color:var(--text);background:var(--field);border:1px solid var(--border);border-radius:8px;padding:8px 10px;min-height:38px;width:100%}
select{font:inherit;font-size:.88rem;color:var(--text);background:var(--field);border:1px solid var(--border);border-radius:8px;padding:7px 8px;min-height:38px}
select option{color:#0a1a3a;background:#fff}
label{display:block;font-size:.85rem;color:var(--muted)}
label input{margin-top:4px;color:var(--text)}
code{font-family:ui-monospace,monospace;color:var(--accent2);word-break:break-all}
.carte{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:18px 20px;margin-bottom:18px}
.carte h2{font-size:1.2rem;margin-bottom:8px}
.carte ol{margin:12px 0 12px 22px;line-height:1.8}
.etroite{max-width:560px;margin:40px auto}
.etroite form{display:flex;flex-direction:column;gap:12px;margin-top:12px}
.creer{display:grid;grid-template-columns:1fr 1.4fr 120px auto;gap:10px;align-items:end;margin-top:12px}
.flash{padding:10px 14px;border-radius:10px;margin-bottom:16px;border:1px solid}
.flash.ok{border-color:var(--green);color:var(--green)}
.flash.err{border-color:var(--red);color:var(--red)}
.barre{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:18px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}
.ev{background:var(--panel);border:1px solid var(--border);border-radius:16px;padding:16px 18px;display:flex;flex-direction:column;gap:12px}
.ev h2{font-size:1.15rem;line-height:1.25}
.ev h2 small{display:block;font-size:.8rem;font-weight:400;color:var(--muted)}
.chiffres{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center}
.chiffres div{border:1px solid var(--border);border-radius:10px;padding:6px 4px}
.chiffres b{display:block;font-size:1.3rem;color:var(--accent)}
.chiffres span{font-size:.72rem;color:var(--muted)}
h3{font-size:.7rem;letter-spacing:2px;text-transform:uppercase;color:var(--muted);margin-bottom:4px}
ul{list-style:none;font-size:.88rem}
li{display:flex;justify-content:space-between;gap:8px;padding:2px 0}
.low{color:#f4a261}.out{color:var(--red)}
body.light .low{color:#b35c00}
.jp{color:var(--accent);font-weight:700}
.actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-top:1px solid var(--border);padding-top:12px}
.actions form{display:flex;gap:6px;align-items:center}
.actions input.pin{width:78px;text-align:center;letter-spacing:3px}
.vide{text-align:center;padding:40px;color:var(--muted)}
@media(max-width:760px){.creer{grid-template-columns:1fr}h1{font-size:1.5rem}}
</style>
</head>
<body>
<script>try{if(localStorage.getItem('jk3_theme')==='light')document.body.classList.add('light')}catch(e){}</script>
<main>
<?php }

function page_fin(): void { ?>
</main>
</body>
</html>
<?php }
