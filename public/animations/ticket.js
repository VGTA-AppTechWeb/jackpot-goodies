/**
 * Animation « Ticket à gratter » : le lot déjà tiré est sous la pellicule. Le joueur gratte au doigt ; si personne
 * ne gratte, le ticket se gratte tout seul (6 s au plus). Trois symboles identiques : toujours et seulement un JACKPOT.
 * Ticket en SVG, pellicule sur canvas. Mise en page : classe .scene de jackpot.css.
 * Contrat commun des animations : voir la documentation, « Créer votre propre animation ».
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const L = 800, H = 570, PINCEAU = 104;        // pellicule (posée sur la zone 40,92 → 360,320 du SVG)
  const COLS = 16, RANGS = 11, SEUIL = .6;      // part grattée à partir de laquelle tout est révélé
  const PATIENCE = 1300, AUTO = 2600, MAXI = 6000; // attente avant le grattage automatique, sa durée, durée totale
  const STYLE = `
.ticket svg{display:block;width:100%;height:100%;overflow:visible;}
.ticket svg *{pointer-events:none;}
.ticket text{text-anchor:middle;}
.tic-carte{fill:#1b2a5c;stroke:#FFD700;stroke-width:4;transition:fill .4s;}.tic-pointille{fill:none;stroke:rgba(255,215,0,.45);stroke-width:2;stroke-dasharray:7 7;}
.tic-titre{font:36px "Luckiest Guy",sans-serif;letter-spacing:2px;fill:#FFD700;}.tic-pied{font:700 14px Nunito,sans-serif;letter-spacing:1px;fill:rgba(255,255,255,.75);}
.tic-fond{fill:#fffbe6;}.tic-case{fill:#fff;stroke:#d9c98a;stroke-width:2;}.tic-nom{font-family:Nunito,sans-serif;font-weight:900;fill:#0a0a14;}
.ticket canvas{position:absolute;left:10%;top:23%;width:80%;height:57%;border-radius:4%/6%;transition:opacity .3s;}
.ticket.joue canvas{touch-action:none;cursor:pointer;}
.ticket.fini canvas{opacity:0;}
.ticket.jackpot.fini .tic-carte{fill:#d99a00;}.ticket.jackpot.fini .tic-titre{fill:#fff;}
.ticket.jackpot.fini .tic-fond,.ticket.jackpot.fini .tic-case{fill:#ffe680;}
.ticket.jackpot.fini svg{filter:drop-shadow(0 0 22px #FFD700);animation:ticBrille .4s ease-in-out infinite alternate;}
@keyframes ticBrille{from{transform:scale(1);}to{transform:scale(1.03);}}
body.light .tic-carte{fill:#1a7fe8;stroke:#1a2a5e;}body.light .tic-pointille{stroke:rgba(255,255,255,.6);}
body.light .tic-titre{fill:#fff;}body.light .tic-pied{fill:#fff;}
body.light .tic-fond{fill:#eef7ff;}body.light .tic-case{stroke:#90bce8;}body.light .tic-nom{fill:#1a2a5e;}
body.light .ticket.jackpot.fini .tic-carte{fill:#1a2a5e;}
body.light .ticket.jackpot.fini .tic-fond,body.light .ticket.jackpot.fini .tic-case{fill:#cfe7ff;}
body.light .ticket.jackpot.fini svg{filter:drop-shadow(0 0 22px #1a7fe8);}
@media (prefers-reduced-motion:reduce){.ticket.jackpot.fini svg{animation:none;}}`;

  let zone = null, scene, toile, ctx, lots = [], clair = false;
  let cases = new Set(), dernier = null, touche = 0, doigt = false, enJeu = false, raf = 0, minuteur = 0;
  const attendre = ms => new Promise(fin => { minuteur = setTimeout(fin, ms); });

  function pellicule(texte) {
    ctx.globalCompositeOperation = 'source-over';
    const g = ctx.createLinearGradient(0, 0, L, H);
    (clair ? ['#8fb4d9', '#dcebfa', '#9dc0e4', '#c9e0f7'] : ['#8a8fa3', '#e2e5ef', '#9aa0b5', '#c9cddb']).forEach((c, i) => g.addColorStop(i / 3, c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, L, H);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.font = '46px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) ctx.fillText('★', x * 100 + (y % 2 ? 50 : 0), 45 + y * 96);
    ctx.fillStyle = '#1a2a5e'; ctx.font = '76px "Luckiest Guy",sans-serif';
    ctx.fillText(texte, L / 2, H / 2 + 6);
    cases = new Set(); dernier = null;
  }

  // Enlève la pellicule entre le dernier point et (x, y), en note les cases découvertes
  function gratter(x, y) {
    const d = dernier || [x, y];
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = PINCEAU; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(d[0], d[1]); ctx.lineTo(x + .1, y); ctx.stroke();
    const pas = Math.max(1, Math.ceil(Math.hypot(x - d[0], y - d[1]) / 20)), cl = L / COLS, ch = H / RANGS;
    for (let k = 0; k <= pas; k++) {
      const px = d[0] + (x - d[0]) * k / pas, py = d[1] + (y - d[1]) * k / pas;
      for (let r = 0; r < RANGS; r++) for (let c = 0; c < COLS; c++)
        if (Math.hypot((c + .5) * cl - px, (r + .5) * ch - py) < PINCEAU / 2) cases.add(r * COLS + c);
    }
    dernier = [x, y];
  }
  const gratte = () => cases.size / (COLS * RANGS);

  function point(e) {
    const b = toile.getBoundingClientRect();
    return [(e.clientX - b.left) * L / b.width, (e.clientY - b.top) * H / b.height];
  }
  function appui(e) { if (!enJeu) return; doigt = true; dernier = null; touche = performance.now(); gratter(...point(e)); }
  function glisse(e) { if (!enJeu || !doigt) return; touche = performance.now(); gratter(...point(e)); }
  function leve() { doigt = false; dernier = null; }

  // Zigzag du grattage automatique, t de 0 à 1
  function zigzag(t) {
    const n = 7, k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k;
    return [40 + (L - 80) * (k % 2 ? 1 - f : f), 45 + (H - 90) * (k + f) / n];
  }

  function vider() {
    scene.classList.remove('joue', 'fini', 'jackpot');
    scene.querySelectorAll('.tic-symbole,.tic-nom').forEach(t => { t.textContent = ''; });
    scene.querySelector('.tic-titre').textContent = 'TICKET SURPRISE';
    pellicule('BONNE CHANCE');
  }

  (window.JackpotAnimations = window.JackpotAnimations || {}).ticket = {
    nom: 'ticket',
    titre: 'Ticket à gratter',
    icone: '🎫',

    monter(z, l, theme) {
      JackpotScene.style('style-ticket', STYLE);
      lots = l; clair = theme === 'clair';
      if (zone === z) return;   // le ticket ne montre pas les lots : rien à redessiner
      zone = z;
      zone.innerHTML = `
        <div class="scene ticket" role="img" aria-label="Ticket à gratter">
          <svg viewBox="0 0 400 400">
            <rect class="tic-carte" x="14" y="16" width="372" height="368" rx="22"/><rect class="tic-pointille" x="24" y="26" width="352" height="348" rx="15"/>
            <text class="tic-titre" x="200" y="73">TICKET SURPRISE</text>
            <rect class="tic-fond" x="40" y="92" width="320" height="228" rx="14"/>
            ${[0, 1, 2].map(i => `<rect class="tic-case" x="${55 + i * 100}" y="108" width="90" height="112" rx="12"/><text class="tic-symbole" x="${100 + i * 100}" y="188" font-size="66"></text>`).join('')}
            <text class="tic-nom"></text>
            <text class="tic-pied" x="200" y="352">3 SYMBOLES IDENTIQUES = JACKPOT</text>
          </svg>
          <canvas width="${L}" height="${H}"></canvas>
        </div>`;
      scene = zone.querySelector('.ticket'); toile = zone.querySelector('canvas'); ctx = toile.getContext('2d');
      toile.addEventListener('pointerdown', appui); toile.addEventListener('pointermove', glisse);
      window.addEventListener('pointerup', leve); window.addEventListener('pointercancel', leve);
      vider();
      // La police du titre arrive parfois après le premier dessin
      if (document.fonts) document.fonts.load('40px "Luckiest Guy"').then(() => { if (zone && !enJeu && !cases.size) pellicule('BONNE CHANCE'); }, () => {});
    },

    async jouer({ lot, jackpot }) {
      vider(); pellicule('GRATTEZ ICI !');
      // Deux symboles du lot gagné et un autre, sauf jackpot : trois identiques veulent toujours dire JACKPOT
      const autres = lots.filter(g => g.id !== lot.id && g.emoji !== lot.emoji);
      const s = [lot.emoji, lot.emoji, lot.emoji];
      if (!jackpot) s[0 | Math.random() * 3] = autres.length ? autres[0 | Math.random() * autres.length].emoji : (lot.emoji === '❓' ? '🎁' : '❓');
      scene.querySelectorAll('.tic-symbole').forEach((t, i) => { t.textContent = s[i]; });
      JackpotScene.ecrireNom(scene.querySelector('.tic-nom'), lot.name, { x: 200, y: 284, large: 280, max: 30, centre: true });

      if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
        await attendre(500);   // mouvement réduit : la pellicule disparaît en fondu
      } else {
        scene.classList.add('joue');
        enJeu = true; doigt = false; touche = 0;
        await new Promise(fin => {
          const debut = performance.now(); let auto = 0, avant = debut;
          const image = now => {
            const libre = now - Math.max(debut, touche) > PATIENCE;
            if (libre) {
              if (!auto) dernier = null;
              auto = Math.min(1, auto + (now - avant) / AUTO); gratter(...zigzag(auto));
            } else auto = 0;
            avant = now;
            if (gratte() >= SEUIL || now - debut > MAXI) fin(); else raf = requestAnimationFrame(image);
          };
          raf = requestAnimationFrame(image);
        });
        enJeu = false; doigt = false;
      }
      scene.classList.remove('joue');
      if (jackpot) { scene.classList.add('jackpot'); scene.querySelector('.tic-titre').textContent = 'JACKPOT'; }
      scene.classList.add('fini');
      await attendre(jackpot ? 2200 : 1000);
    },

    repos() { vider(); },

    theme(t) {
      clair = t === 'clair';
      if (!enJeu && !scene.classList.contains('fini')) pellicule('BONNE CHANCE');
    },

    demonter() {
      cancelAnimationFrame(raf); clearTimeout(minuteur);
      window.removeEventListener('pointerup', leve); window.removeEventListener('pointercancel', leve);
      if (zone) zone.innerHTML = '';
      zone = null;
    }
  };
})();
