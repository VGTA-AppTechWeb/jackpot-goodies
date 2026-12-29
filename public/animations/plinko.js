/**
 * Animation « Plinko » : une bille tombe à travers les clous et finit dans la case du lot (chemin calculé depuis la
 * case d'arrivée). Jackpot : pluie de billes dorées. Socle : commun.js.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const CASES = 7, RANGS = 6, PAS = 50, Y0 = 74, DY = 36;
  const clous = Array.from({ length: RANGS }, (_, r) => Array.from({ length: r + 3 }, (_, i) => `<circle class="for" cx="${200 + (i - (r + 2) / 2) * PAS}" cy="${Y0 + r * DY}" r="6"/>`).join('')).join('');

  JackpotScene.creer({
    nom: 'plinko', titre: 'Plinko', icone: '🟡',
    style: '.pli-bille{opacity:0;}.pli-gagne{opacity:0;fill:none;stroke:var(--or);stroke-width:7;}',
    dessin: `<rect class="ffd tr1" x="14" y="8" width="372" height="384" rx="20"/><path class="fcl tr" d="M170 12H230L214 40H186Z"/>${clous}
      ${Array.from({ length: CASES }, (_, i) => `<rect class="f${i % 4 + 1} tr" x="${25 + i * PAS}" y="308" width="${PAS}" height="72" rx="6"/><text class="pli-lot" x="${50 + i * PAS}" y="357" font-size="32"></text><rect class="pli-gagne" x="${25 + i * PAS}" y="308" width="${PAS}" height="72" rx="6"/>`).join('')}
      <g class="pli-bille"><circle class="f4 tr" r="13"/><circle cx="-4" cy="-5" r="4" fill="#fff" opacity=".8"/></g>`,
    remplir(o) { o.afficher(o.$$('.pli-lot')); },
    async jouer(o) {
      const k = o.trouver(o.$$('.pli-lot'));
      // k pas à droite et 6 − k à gauche, dans le désordre : la bille arrive forcément dans la case k
      const pas = Array.from({ length: RANGS }, (_, i) => i < k ? 1 : -1);
      for (let i = pas.length - 1; i > 0; i--) { const j = o.hasard(i + 1); [pas[i], pas[j]] = [pas[j], pas[i]]; }
      const pose = (x, y) => ({ opacity: 1, transform: `translate(${x}px,${y}px)` });
      const im = [{ ...pose(200, 24), easing: 'ease-in' }, { ...pose(200, Y0 - 19), easing: 'ease-out' }];
      let x = 200;
      pas.forEach((s, r) => {
        const y = Y0 + r * DY - 19;
        im.push({ ...pose(x + s * PAS * .28, y - 9), easing: 'ease-in' });
        x += s * PAS / 2;
        im.push({ ...pose(x, r < RANGS - 1 ? y + DY : 318), easing: 'ease-out' });
      });
      await o.bouger('.pli-bille', im, 3300, { easing: 'linear' });
      o.or();
      o.bouger('.pli-bille', [pose(x, 318), pose(x, 308), pose(x, 322)], 300);
      o.bouger(o.$$('.pli-gagne')[k], [{ opacity: 0 }, { opacity: 1 }, { opacity: .3 }, { opacity: 1 }], 600);
      if (o.jackpot) { o.pluie(40); o.gerbe(16, x, 318); await o.attendre(1500); } else await o.attendre(600);
      await o.reveler(x, 345);
    },
  });
})();
