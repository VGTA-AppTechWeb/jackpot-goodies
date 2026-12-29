/**
 * Animation « Chamboule-tout » : une balle part sur une pyramide de boîtes, la boîte du lot tombe et s'ouvre.
 * Jackpot : toute la pyramide s'effondre. Socle : commun.js.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const POS = [[118,268],[200,268],[282,268],[159,190],[241,190],[200,112]];

  JackpotScene.creer({
    nom: 'chamboule', titre: 'Chamboule-tout', icone: '🥫',
    style: '.cha-balle{opacity:0;}.cha-toile{fill:#e63946;}body.light .cha-toile{fill:#1a7fe8;}',
    dessin: `<rect class="ffd tr" x="14" y="40" width="372" height="320" rx="10"/>${Array.from({ length: 8 }, (_, i) => `<path class="${i % 2 ? 'fcl' : 'cha-toile'} tr" d="M${8 + i * 48} 14H${56 + i * 48}V48A24 20 0 0 1 ${8 + i * 48} 48Z"/>`).join('')}
      <rect class="fbr tr" x="14" y="308" width="372" height="24" rx="4"/><rect class="fbr tr" x="30" y="332" width="340" height="56"/><rect class="ombre" x="30" y="332" width="340" height="12"/>
      ${POS.map(([x, y], i) => `<g transform="translate(${x} ${y})"><g class="cha-boite"><rect class="f${i % 4 + 1} tr" x="-36" y="-36" width="72" height="74" rx="8"/><ellipse class="fcl tr" cy="-36" rx="36" ry="8"/><rect class="fcl" x="-34" y="-18" width="68" height="40"/><text y="15" font-size="34"></text></g></g>`).join('')}
      <g class="cha-balle"><circle class="f4 tr" r="26"/><path d="M-24 -8Q0 6 24 -8M-20 14Q0 2 20 14" fill="none" stroke="#fff" stroke-width="3"/></g>`,
    remplir(o) { o.afficher(o.$$('.cha-boite text')); },
    async jouer(o) {
      const b = o.$$('.cha-boite'), k = o.trouver(b.map(x => x.querySelector('text'))), [x, y] = POS[k];
      // Deux feintes, puis le lancer
      const balle = (a, c, s, r) => ({ opacity: 1, transform: `translate(${a}px,${c}px) scale(${s}) rotate(${r}deg)` });
      await o.bouger('.cha-balle', [balle(200, 440, 2.2, 0), balle(110, 372, 2, -60), balle(290, 372, 2, 60), balle(200, 390, 2.2, 0)], 1500);
      await o.bouger('.cha-balle', [balle(200, 390, 2.2, 0), balle((200 + x) / 2, Math.min(y, 200) - 30, 1.5, 360), balle(x, y, .9, 720)], 750, { easing: 'ease-in' });
      o.or();
      o.bouger('.cha-balle', [balle(x, y, .9, 720), { opacity: 0, transform: `translate(${x + (x < 200 ? -90 : 90)}px,420px) scale(.9)` }], 600, { easing: 'ease-in' });
      const tomber = (g, i, ms, retard = 0) => {
        const [bx, by] = POS[i], s = bx < 200 ? -1 : bx > 200 ? 1 : (o.hasard(2) ? 1 : -1);
        return o.bouger(g, [{ transform: 'translate(0px,0px) rotate(0deg)', easing: 'ease-out' }, { transform: `translate(${s * 35}px,-46px) rotate(${s * 80}deg)`, offset: .35, easing: 'ease-in' },
          { transform: `translate(${s * 75}px,${362 - by}px) rotate(${s * 270}deg)` }], ms, { delay: retard, fill: 'both' });
      };
      b.forEach((g, i) => {
        if (i === k) return;
        if (o.jackpot) tomber(g, i, 900 + i * 60, 80 + o.hasard(250));
        else o.bouger(g, [0, -5, 5, -3, 3, 0].map(r => ({ transform: `rotate(${r}deg)` })), 800);
      });
      if (o.jackpot) o.gerbe(30, x, y);
      await tomber(b[k], k, 950);
      if (o.jackpot) await o.attendre(700);
      await o.reveler(x < 200 ? x - 75 : x + 75, 350);
    },
  });
})();
