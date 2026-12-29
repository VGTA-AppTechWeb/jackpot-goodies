/**
 * Animation « Tir à l'arc » : la cible tourne pendant que l'arc se bande et tremble, la corde claque et la flèche
 * se plante dans la zone du lot. Jackpot : flèche en plein centre et cible qui explose en confettis. Socle : commun.js.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const N = 8, R = 158, CX = 200, CY = 128, ECH = .74, pas = Math.PI * 2 / N;
  const BAS = 358, HAUT = 308, LONG = 124;     // hauteur de l'arc au repos, puis en joue ; longueur de la flèche
  const pt = (a, r) => `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`;

  // Dessine l'arc : `tension` de 0 (corde droite) à 1 (bandé) ; négative juste après le tir (la corde vibre)
  function arc(o, tension, y, tremble = 0) {
    const bx = 116 - 20 * tension, by = 20 + 24 * tension, corde = by + (tension > 0 ? 42 : 26) * tension;
    const bois = `M${-bx} ${by}Q${-bx + 4} ${by - 18} ${-bx + 18} ${by - 26}Q-52 -48 0 -46Q52 -48 ${bx - 18} ${by - 26}Q${bx - 4} ${by - 18} ${bx} ${by}`;
    o.$$('.cib-bois').forEach(b => b.setAttribute('d', bois));
    o.$('.cib-corde').setAttribute('d', `M${-bx} ${by}L0 ${corde}L${bx} ${by}`);
    o.$('.cib-arc').setAttribute('transform', `translate(${200 + tremble} ${y})`);
    o.$('.cib-gant').setAttribute('transform', `translate(0 ${corde + 6})`);
    return y + corde - LONG;                   // hauteur de la pointe d'une flèche encochée
  }
  const encocher = (o, pointe, tremble = 0) => o.$('.cib-fleche').setAttribute('transform', `translate(${200 + tremble} ${pointe})`);

  JackpotScene.creer({
    nom: 'cible', titre: 'Tir à l\'arc', icone: '🏹',
    style: `.cib-centre{fill:#e63946;}body.light .cib-centre{fill:#1a7fe8;}
.cib-bois{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke:var(--tr);stroke-width:19;}.cib-bois + .cib-bois{stroke:#c96a2b;stroke-width:13;}body.light .cib-bois + .cib-bois{stroke:#1a7fe8;}
.cib-corde{fill:none;stroke:var(--enc);stroke-width:3;stroke-linejoin:round;}.cib-gant,.cib-trainee{opacity:0;}.cib-trainee{stroke:var(--or);stroke-width:5;stroke-linecap:round;}`,
    dessin: `<path class="ffd" d="M0 292Q200 262 400 292V374Q400 392 382 392H18Q0 392 0 374Z"/>
      <path class="fbr tr" d="M146 224L112 306H130L172 236ZM254 224L288 306H270L228 236Z"/>
      <g transform="translate(${CX} ${CY}) scale(${ECH})"><g class="cib-disque"><circle class="fcl tr" r="${R + 10}"/>
      ${Array.from({ length: N }, (_, i) => `<path class="f${i % 4 + 1} tr" d="M0 0L${pt((i - .5) * pas, R)}A${R} ${R} 0 0 1 ${pt((i + .5) * pas, R)}Z"/><g transform="rotate(${i * 45})"><text class="cib-lot" y="-96" font-size="48"></text></g>`).join('')}
      <circle class="fcl tr" r="42"/><circle class="cib-centre tr" r="28"/><circle class="for tr" r="13"/></g></g>
      <g class="cib-arc"><g class="cib-recul"><path class="cib-corde"/><path class="cib-bois"/><path class="cib-bois"/>
        <rect class="fbr tr" x="-24" y="-58" width="48" height="24" rx="9"/><path class="for tr" d="M-20 -58H-12V-34H-20ZM12 -58H20V-34H12Z"/>
        <g class="cib-gant"><rect class="f4 tr" x="-19" y="-12" width="38" height="30" rx="12"/><path d="M-7 -11V3M5 -11V3" stroke="var(--tr)" stroke-width="3"/></g></g></g>
      <g class="cib-fleche"><g class="cib-vol"><path class="cib-trainee" d="M-14 ${LONG + 14}V${LONG + 70}M0 ${LONG + 20}V${LONG + 100}M14 ${LONG + 14}V${LONG + 70}"/>
        <path class="fcl tr" d="M-3.5 12H3.5V${LONG}H-3.5Z"/><path class="fcl tr" d="M0 -4L11 20L0 14L-11 20Z"/><path class="cib-centre tr" d="M-3.5 ${LONG - 36}L-16 ${LONG - 22}V${LONG + 2}L-3.5 ${LONG - 10}ZM3.5 ${LONG - 36}L16 ${LONG - 22}V${LONG + 2}L3.5 ${LONG - 10}Z"/></g></g>`,
    remplir(o) { o.afficher(o.$$('.cib-lot')); },
    repos(o) { encocher(o, arc(o, 0, BAS)); },
    async jouer(o) {
      const k = o.trouver(o.$$('.cib-lot')), d = o.hasard(17) - 8;
      const fin = 1440 + 180 - k * 45 + d;     // la zone du lot s'arrête en bas, face à l'arc
      const doux = t => t * t * (3 - 2 * t);

      // 1. L'archer lève l'arc et bande la corde, la cible tourne puis ralentit
      const cible = o.bouger('.cib-disque', [{ transform: 'rotate(0deg)' }, { transform: `rotate(${fin}deg)` }], 3300, { easing: 'cubic-bezier(.25,.6,.3,1)' });
      await o.bouger('.cib-gant', [{ opacity: 0 }, { opacity: 1 }], 400);
      await o.suivre(1700, t => encocher(o, arc(o, doux(t), BAS + (HAUT - BAS) * doux(t))));
      // 2. En joue : l'arc bandé tremble, de plus en plus fort
      let pointe = 0;
      await o.suivre(o.jackpot ? 1800 : 1100, t => { const v = t < 1 ? Math.sin(t * 70) * (.6 + 2 * t) : 0; pointe = arc(o, 1, HAUT, v); encocher(o, pointe, v); });
      await cible;

      // 3. La corde claque et vibre, l'arc recule, la flèche file vers la cible
      const y = o.jackpot ? CY : CY + 96 * ECH, vol = (dy, e, r = 0) => ({ transform: `translate(0px,${dy}px) rotate(${r}deg) scale(${e})` });
      o.bouger('.cib-gant', [{ opacity: 1 }, { opacity: 0 }], 80);
      const claque = o.suivre(700, t => arc(o, t < .06 ? 1 - t / .06 : -Math.cos((t - .06) * 60) * Math.exp(-5 * t), HAUT));
      o.bouger('.cib-recul', [{ transform: 'translate(0px,0px)' }, { transform: 'translate(0px,-14px)', offset: .15 }, { transform: 'translate(0px,10px)', offset: .5 }, { transform: 'translate(0px,0px)' }], 500);
      o.bouger('.cib-trainee', [{ opacity: 0 }, { opacity: .9, offset: .3 }, { opacity: 0 }], 260);
      await o.bouger('.cib-vol', [vol(0, 1), vol(y - pointe, .58)], 240, { easing: 'cubic-bezier(.3,0,.8,.8)' });

      // 4. Impact : la flèche vibre dans la cible, qui encaisse le coup
      o.or();
      o.bouger('.cib-vol', [0, 9, -8, 6, -4, 2, 0].map(r => vol(y - pointe, .58, r)), 520);
      o.gerbe(6, CX, y, { force: 70, duree: 500 });
      await o.bouger('.cib-disque', [1, .93, 1.04, 1].map(e => ({ transform: `rotate(${fin}deg) scale(${e})` })), 350);
      await claque;
      if (o.jackpot) {
        o.gerbe(50, CX, CY, { force: 280 }); o.gerbe(14, CX, CY, { emojis: ['🎉', '⭐', '🎊'], force: 240 });
        o.bouger('.cib-fleche', [{ opacity: 1 }, { opacity: 0 }], 300);
        o.bouger('.cib-disque', [{ opacity: 1, transform: `rotate(${fin}deg) scale(1)` }, { opacity: 0, transform: `rotate(${fin + 60}deg) scale(1.5)` }], 500);
        await o.attendre(1300);
      } else await o.attendre(350);
      await o.reveler(CX, y);
    },
  });
})();
