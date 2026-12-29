/**
 * Animation « Pince à peluches » : la pince descend, attrape une boule-cadeau et la lâche dans la trappe, où elle
 * s'ouvre. Jackpot : la pince remonte une boule dorée géante. Socle : commun.js.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const { creer, boule } = JackpotScene;
  const PLACES = [[142,300],[190,306],[238,304],[286,306],[330,300],[166,266],[214,270],[262,268],[310,266]];

  creer({
    nom: 'pince', titre: 'Pince à peluches', icone: '🧸',
    style: `.pin-prise{opacity:0;}.jackpot .pin-prise .haut,.jackpot .pin-prise .fcl{fill:var(--or);}.pin-vitre{fill:rgba(76,201,240,.12);}.pin-caisse{fill:#c9184a;}body.light .pin-caisse{fill:#1a7fe8;}.pin-ens{fill:#fff!important;}`,
    dessin: `<defs><clipPath id="pin-clip"><rect x="34" y="60" width="332" height="272"/></clipPath></defs>
      <rect class="pin-caisse tr" x="18" y="8" width="364" height="384" rx="20"/><rect class="ffd" x="34" y="60" width="332" height="272"/>
      <text class="sc-ens pin-ens" x="200" y="46" font-size="30">ATTRAPE-CADEAUX</text>
      <g clip-path="url(#pin-clip)"><g class="pin-tas">${PLACES.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 53 % 60 - 30})">${boule(27, i % 4 + 1)}<text y="9" font-size="25"></text></g>`).join('')}</g>
      <path class="ftr" d="M34 262H108V332H34Z"/><path class="for" d="M104 250H112V332H104Z"/>
      <g transform="translate(200 96)"><g class="pin-chariot"><rect class="fcl tr" x="-26" y="-34" width="52" height="16" rx="5"/><g class="pin-bras"><rect class="fcl tr" x="-4" y="-330" width="8" height="330"/>
        <g class="pin-prise"><g transform="translate(0 44)"><g class="pin-boule">${boule(27, 1)}</g></g></g>
        <circle class="for tr" r="13"/><g class="pin-g"><path class="fcl tr" d="M-4 6Q-44 18 -34 56L-20 66L-24 50Q-28 28 0 14Z"/></g><g class="pin-d"><path class="fcl tr" d="M4 6Q44 18 34 56L20 66L24 50Q28 28 0 14Z"/></g></g></g></g></g>
      <rect class="pin-vitre tr1" x="34" y="60" width="332" height="272"/><path class="reflet" d="M58 90L58 170"/>
      <rect class="ftr tr1" x="48" y="346" width="76" height="34" rx="6"/><circle class="for tr" cx="300" cy="362" r="13"/><circle class="f2 tr" cx="338" cy="362" r="13"/><rect class="fcl tr" x="206" y="345" width="12" height="28" rx="6"/><circle class="for tr" cx="212" cy="346" r="11"/>`,
    remplir(o) { o.$('.pin-tas').style.display = o.lots.length ? '' : 'none'; o.afficher(o.$$('.pin-tas text')); },
    async jouer(o) {
      const cible = 5 + o.hasard(4), x = PLACES[cible][0] - 200, t = o.$$('.pin-tas > g')[cible];
      const x0 = -60, h = 128;   // la trappe est à gauche
      const chariot = (a, b, ms) => o.bouger('.pin-chariot', [{ transform: `translate(${a}px,0px)` }, { transform: `translate(${b}px,0px)` }], ms);
      const bras = (a, b, ms) => o.bouger('.pin-bras', [{ transform: `translate(0px,${a}px)` }, { transform: `translate(0px,${b}px)` }], ms);
      const doigts = (a, b, ms) => Promise.all([['.pin-g', 1], ['.pin-d', -1]].map(([s, k]) => o.bouger(s, [{ transform: `rotate(${a * k}deg)` }, { transform: `rotate(${b * k}deg)` }], ms)));
      doigts(0, 22, 400);
      await chariot(0, x0, 350); await chariot(x0, x, 750);
      await bras(0, h, 650);
      o.or();
      o.$('.pin-boule .haut').setAttribute('class', 'haut tr f' + (cible % 4 + 1));
      o.bouger('.pin-prise', [{ opacity: 0 }, { opacity: 1 }], 1);
      o.bouger(t, [{ opacity: 1 }, { opacity: 0 }], 1);
      if (o.jackpot) o.bouger('.pin-boule', [{ transform: 'scale(1)' }, { transform: 'scale(1.9)' }], 700, { easing: 'cubic-bezier(.2,1.5,.5,1)' });
      await doigts(22, o.jackpot ? 14 : 4, 250);
      await bras(h, 0, o.jackpot ? 1300 : 700);
      await chariot(x, -128, 650);
      doigts(4, 26, 200);
      await o.bouger('.pin-prise', [{ opacity: 1, transform: 'translate(0px,0px)' }, { opacity: 1, transform: 'translate(0px,210px)' }], 420, { easing: 'ease-in' });
      if (o.jackpot) o.gerbe(24, 86, 350);
      await o.reveler(86, 362);
    },
  });
})();
