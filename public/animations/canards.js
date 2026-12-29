/**
 * Animation « Pêche aux canards » : des canards nagent, le joueur en touche un (ou il est choisi tout seul), on le
 * retourne et son ventre révèle le lot. Jackpot : canard doré avec couronne. Socle : commun.js.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const POS = [[80,150],[205,138],[325,152],[135,250],[270,256]];
  const canard = ([x, y], i) => `<g transform="translate(${x} ${y})"><g class="can-nage" style="animation-delay:${-i * 1.1}s"><g class="can" data-choix="${i}"><circle r="52" fill="transparent"/>
    <g class="can-dos"><path class="can-corps tr" d="M-44 6Q-52 -14 -34 -8Q-18 -2 -6 -8Q-10 -46 18 -46Q42 -44 38 -18Q48 12 22 28Q-4 40 -28 30Q-42 22 -44 6Z"/><path class="can-bec tr" d="M36 -30L58 -24L37 -16Z"/><circle cx="22" cy="-28" r="4.5" fill="#0a0a14"/><path class="can-aile" d="M-26 8Q-8 -2 10 8Q2 24 -14 22Q-24 20 -26 8Z"/>
    <path class="can-couronne for tr" d="M2 -44L-2 -66L10 -56L18 -70L26 -56L38 -66L34 -44Z"/></g>
    <g class="can-ventre"><ellipse class="can-corps tr" rx="42" ry="38"/><ellipse class="fcl tr" rx="29" ry="27"/><text y="13" font-size="36"></text></g></g></g></g>`;

  JackpotScene.creer({
    nom: 'canards', titre: 'Pêche aux canards', icone: '🦆', consigne: 'TOUCHEZ UN CANARD',
    style: `.can-corps{fill:#ffd23f;}.can-bec{fill:#ff8a1f;}.can-aile{fill:rgba(0,0,0,.14);}.can-ventre,.can-couronne{opacity:0;}.jackpot .can-choisi .can-corps{fill:var(--or);}.jackpot .can-choisi .can-couronne{opacity:1;}
.can-eau{fill:#1f8fc9;}body.light .can-eau{fill:#8cc8f7;}.can-vague{fill:none;stroke:rgba(255,255,255,.4);stroke-width:4;stroke-linecap:round;}
.can-nage{animation:canNage 4.4s ease-in-out infinite;}@keyframes canNage{0%,100%{transform:translate(-20px,0);}25%{transform:translate(0,5px);}50%{transform:translate(20px,0);}75%{transform:translate(0,-5px);}}
@media (prefers-reduced-motion:reduce){.can-nage{animation:none;}}`,
    dessin: `<rect class="f4 tr" x="10" y="52" width="380" height="296" rx="60"/><rect class="can-eau tr" x="26" y="68" width="348" height="264" rx="48"/>
      <path class="can-vague" d="M60 108q12 -10 24 0t24 0M280 100q12 -10 24 0t24 0M50 204q12 -10 24 0t24 0M190 202q12 -10 24 0t24 0M200 306q12 -10 24 0t24 0M310 212q12 -10 24 0t24 0"/>
      <text class="sc-ens" x="200" y="38" font-size="30">PÊCHE AUX CANARDS</text>${POS.map(canard).join('')}`,
    async jouer(o) {
      const c = o.$$('.can'); c.forEach(x => x.classList.remove('can-choisi'));
      const k = await o.choisir(), g = c[k], [x, y] = POS[g.dataset.choix];
      g.classList.add('can-choisi');
      g.querySelector('.can-ventre text').textContent = o.lot.emoji;
      const n = g.parentNode.parentNode; n.parentNode.insertBefore(n, n.parentNode.querySelector('.sc-voile')); // au premier plan
      const pose = (sx, s = 2.3) => ({ transform: `translate(${200 - x}px,${190 - y}px) scale(${sx * s},${s})` });
      o.or();
      await o.bouger(g, [{ transform: 'translate(0px,0px) scale(1,1)' }, { transform: 'translate(0px,-34px) scale(1.15,1.15)', offset: .35 }, pose(1)], 1000);
      await o.bouger(g, [0, -1, 1, 0].map(r => ({ transform: pose(1).transform + ` rotate(${r * 8}deg)` })), o.jackpot ? 900 : 450);
      await o.bouger(g, [pose(1), pose(.02)], 260, { easing: 'ease-in' });
      o.bouger(g.querySelector('.can-dos'), [{ opacity: 1 }, { opacity: 0 }], 1);
      o.bouger(g.querySelector('.can-ventre'), [{ opacity: 0 }, { opacity: 1 }], 1);
      await o.bouger(g, [pose(.02), pose(1)], 260, { easing: 'ease-out' });
      if (o.jackpot) o.gerbe(26, 200, 190);
      await o.attendre(o.jackpot ? 1100 : 650);
      await o.reveler();
    },
  });
})();
