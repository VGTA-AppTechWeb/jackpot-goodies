/**
 * Animation « Capsule surprise » (gacha) : la manivelle tourne, une capsule tombe dans le bac, roule jusqu'au
 * joueur, tremble et s'ouvre. Jackpot : capsule dorée qui brille avant de s'ouvrir. Socle : commun.js.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const { creer, boule } = JackpotScene;
  // Places des petites capsules dans le globe (du fond vers le dessus)
  const PLACES = [[125,205],[165,222],[208,226],[250,219],[284,198],[106,168],[146,178],[190,186],[232,182],[272,162],[126,138],[168,146],[212,148],[254,132]];
  const corps = 'cap-corps tr';

  creer({
    nom: 'capsule', titre: 'Capsule surprise', icone: '🔮',
    style: `.cap-corps{fill:#e63946;}body.light .cap-corps{fill:#1a7fe8;}.cap-ens{fill:#fff!important;}.cap-verre{fill:rgba(76,201,240,.14);}
.cap-grande{opacity:0;}.jackpot .cap-grande{filter:drop-shadow(0 0 14px var(--or));}.jackpot .cap-grande .haut{fill:var(--or);}
body:not(.light) .cap-metal{fill:#FFD700;}body.light .cap-metal{fill:#a9d3fb;}`,
    dessin: `<path class="${corps}" d="M96 236H304L332 372Q334 390 316 390H84Q66 390 68 372Z"/><path class="ombre" d="M96 236H304L307 252H93Z"/>
      <circle class="cap-verre tr1" cx="196" cy="136" r="122"/>
      <g class="cap-pile">${PLACES.map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${(i * 47) % 70 - 35})"><g class="cap-petite">${boule(24, i % 4 + 1)}<text y="8" font-size="22"></text></g></g>`).join('')}</g>
      <path class="reflet" d="M98 118A100 100 0 0 1 150 46"/>
      <rect class="cap-metal tr" x="152" y="4" width="88" height="22" rx="11"/><rect class="cap-metal tr" x="84" y="232" width="232" height="16" rx="8"/>
      <text class="sc-ens cap-ens" x="200" y="275" font-size="20">SURPRISE</text>
      <g transform="translate(146 326)"><circle class="cap-metal tr" r="38"/><g class="cap-manivelle"><rect class="fcl tr" x="-30" y="-9" width="60" height="18" rx="9"/><circle class="${corps}" cx="24" r="11"/></g></g>
      <path class="ftr tr1" d="M222 372V318A32 32 0 0 1 286 318V372Z"/>`,
    devant: `<g transform="translate(254 340)"><g class="cap-grande"><g class="cap-g-bas"><path class="fcl tr" d="M-88 0A88 88 0 0 0 88 0Z"/></g>
      <g class="cap-g-haut"><path class="haut tr" d="M-88 0A88 88 0 0 1 88 0Z"/><path class="reflet" d="M-62 -28A66 66 0 0 1 -26 -62"/></g></g></g>`,
    remplir(o) {
      o.$('.cap-pile').style.display = o.lots.length ? '' : 'none';
      o.afficher(o.$$('.cap-petite text'));
    },
    async jouer(o) {
      const g = o.$('.cap-grande');
      o.$('.cap-g-haut .haut').setAttribute('class', 'haut tr f' + (1 + o.hasard(4)));
      o.$$('.cap-petite').forEach((p, i) => o.bouger(p, [0, 1, -1, 1, -1, 0].map((k, j) =>
        ({ transform: `translate(${k * 5}px,${j % 2 ? -(5 + i % 4 * 3) : 0}px) rotate(${k * 14}deg)` })), 1400, { delay: i % 5 * 30 }));
      await o.bouger('.cap-manivelle', [{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)', offset: .5 }, { transform: 'rotate(720deg)' }], 1400);
      o.or();
      await o.bouger(g, [
        { opacity: 1, transform: 'translate(0px,-34px) scale(.24)', easing: 'ease-in' },
        { opacity: 1, transform: 'translate(0px,8px) scale(.27)', easing: 'ease-out' },
        { opacity: 1, transform: 'translate(0px,-8px) scale(.27)', easing: 'ease-in' },
        { opacity: 1, transform: 'translate(0px,8px) scale(.27)' }], 550);
      o.voiler(800);
      await o.bouger(g, [{ opacity: 1, transform: 'translate(0px,8px) rotate(0deg) scale(.27)' }, { opacity: 1, transform: 'translate(-54px,-155px) rotate(-360deg) scale(1)' }], 850);
      if (o.jackpot) o.rayonner();
      await o.bouger(g, [0, -8, 8, -11, 11, -14, 14, 0].map(r => ({ opacity: 1, transform: `translate(-54px,-155px) rotate(${r}deg) scale(1)` })), o.jackpot ? 1900 : 850);
      o.bouger('.cap-g-haut', [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(-70px,-170px) rotate(-70deg)' }], 550, { easing: 'ease-out' });
      o.bouger('.cap-g-bas', [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(40px,170px) rotate(40deg)' }], 550, { easing: 'ease-out' });
      await o.reveler();
    },
  });
})();
