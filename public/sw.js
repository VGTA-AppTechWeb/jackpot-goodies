/**
 * Tentez & Remportez — service worker : la page se recharge sans réseau sur le stand.
 * Page : réseau d'abord (4 s maximum), sinon la copie gardée. Style, polices, icônes : copie gardée d'abord.
 * Jamais de cache pour api.php ni admin.php : les données passent toujours par le serveur (ou la file
 * d'attente hors ligne de la page).
 * À chaque nouvelle version : changer VERSION ici et les ?v= (style et animations) dans index.html.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
const VERSION = '1.3.2';
const CACHE = 'jackpot-goodies-' + VERSION;
const FICHIERS = [
  './',
  'jackpot.css?v=' + VERSION,
  'animations/commun.js?v=' + VERSION,
  'animations/machine.js?v=' + VERSION,
  'animations/roue.js?v=' + VERSION,
  'animations/capsule.js?v=' + VERSION,
  'animations/ticket.js?v=' + VERSION,
  'animations/coffre.js?v=' + VERSION,
  'animations/pince.js?v=' + VERSION,
  'animations/plinko.js?v=' + VERSION,
  'animations/canards.js?v=' + VERSION,
  'animations/chamboule.js?v=' + VERSION,
  'animations/cible.js?v=' + VERSION,
  'animations/pinata.js?v=' + VERSION,
  'manifest.webmanifest',
  'fonts/fonts.css',
  'fonts/luckiest-guy-latin-400-normal.woff2',
  'fonts/luckiest-guy-latin-ext-400-normal.woff2',
  'fonts/nunito-latin-wght-normal.woff2',
  'fonts/nunito-latin-ext-wght-normal.woff2',
  'assets/icone-32.png',
  'assets/icone-180.png',
  'assets/icone-192.png',
  'assets/icone-512.png',
];
const PAGE = new URL('./', self.location).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(k => k.startsWith('jackpot-goodies-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function avecDelai(promesse, ms) {
  return new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('délai')), ms); promesse.then(r => { clearTimeout(t); ok(r); }, e => { clearTimeout(t); ko(e); }); });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('.php')) return;              // API et admin : toujours le réseau

  if (req.mode === 'navigate') {
    // La page du jeu (avec ou sans ?code=…)
    if (url.href.split('?')[0] !== PAGE && url.href.split('?')[0] !== PAGE + 'index.html') return;
    e.respondWith(
      avecDelai(fetch(req, { cache: 'no-store' }), 4000)
        .then(r => { if (r.ok) { const copie = r.clone(); caches.open(CACHE).then(c => c.put(PAGE, copie)); } return r; })
        .catch(() => caches.match(PAGE).then(r => r || Response.error()))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(r => r || fetch(req).then(rep => {
      if (rep.ok && rep.type === 'basic') { const copie = rep.clone(); caches.open(CACHE).then(c => c.put(req, copie)); }
      return rep;
    }))
  );
});
