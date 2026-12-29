/**
 * Animation « Coffre au trésor » : trois coffres, le joueur en touche un (ou il est choisi tout seul), il tremble et
 * s'ouvre. Les trois contiennent le même lot, déjà tiré. Jackpot : le coffre déborde d'or. Socle : commun.js.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const X = [72, 200, 328];
  const coffre = (x, i) => `<g transform="translate(${x} 262)"><g class="cof" data-choix="${i}"><rect x="-62" y="-70" width="124" height="130" fill="transparent"/>
    <rect class="ftr" x="-48" y="-18" width="96" height="30"/><g class="cof-tresor"><ellipse class="for tr" cy="-8" rx="42" ry="16"/><circle class="for tr" cx="-20" cy="-18" r="9"/><circle class="for tr" cx="4" cy="-23" r="9"/><circle class="for tr" cx="24" cy="-16" r="9"/></g>
    <g class="cof-couvercle"><path class="fbr tr" d="M-54 -4V-18Q-54 -52 -20 -52H20Q54 -52 54 -18V-4Z"/><path class="for tr" d="M-34 -4V-49H-22V-4ZM22 -4V-49H34V-4Z"/></g>
    <rect class="fbr tr" x="-54" y="-4" width="108" height="56" rx="6"/><path class="for tr" d="M-34 -4H-22V52H-34ZM22 -4H34V52H22Z"/><rect class="for tr" x="-13" y="-10" width="26" height="28" rx="5"/><circle class="ftr" cy="2" r="4"/><path class="ftr" d="M-2 2H2L4 12H-4Z"/></g></g>`;

  JackpotScene.creer({
    nom: 'coffre', titre: 'Coffre au trésor', icone: '💰', consigne: 'TOUCHEZ UN COFFRE',
    style: '.cof-tresor{opacity:0;}',
    dessin: `<path class="ffd" d="M0 300Q100 270 200 290T400 285V372Q400 390 382 390H18Q0 390 0 372Z"/><ellipse class="ombre" cx="200" cy="318" rx="190" ry="14"/>
      <text class="sc-ens" x="200" y="90" font-size="40">TRÉSOR</text><text x="200" y="160" font-size="50">🏝️</text>${X.map(coffre).join('')}`,
    async jouer(o) {
      const c = o.$$('.cof'), k = await o.choisir(), g = c[k];
      c.forEach((x, i) => { if (i !== k) o.bouger(x, [{ opacity: 1 }, { opacity: 0 }], 350); });
      g.parentNode.parentNode.insertBefore(g.parentNode, o.$('.sc-voile')); // au premier plan
      const dx = 200 - X[g.dataset.choix], pose = (r, s = 1.9) => ({ transform: `translate(${dx}px,-10px) rotate(${r}deg) scale(${s})` });
      await o.bouger(g, [{ transform: 'translate(0px,0px) rotate(0deg) scale(1)' }, pose(0)], 500);
      await o.bouger(g, [0, -4, 4, -6, 6, -8, 8, 0].map(r => pose(r)), o.jackpot ? 1500 : 900);
      o.or();
      o.bouger(g.querySelector('.cof-tresor'), [{ opacity: 0 }, { opacity: 1 }], 120);
      o.bouger(g.querySelector('.cof-couvercle'), [{ transform: 'translate(0px,0px) scaleY(1)' }, { transform: 'translate(0px,-34px) scaleY(.45)' }], 350, { easing: 'cubic-bezier(.2,1.5,.5,1)' });
      o.gerbe(o.jackpot ? 46 : 14, 200, 225, { force: o.jackpot ? 260 : 170 });
      await o.attendre(o.jackpot ? 1100 : 550);
      await o.reveler(200, 230);
    },
  });
})();
