/**
 * Animation « Piñata » : trois coups de bâton, la piñata craque, éclate et laisse tomber le lot.
 * Jackpot : pluie de bonbons et de pièces. Socle : commun.js.
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const etoile = (R, r) => Array.from({ length: 14 }, (_, i) => { const a = i * Math.PI / 7, q = i % 2 ? r : R; return `${(q * Math.sin(a)).toFixed(1)} ${(-q * Math.cos(a)).toFixed(1)}`; }).join('L');

  JackpotScene.creer({
    nom: 'pinata', titre: 'Piñata', icone: '🪅',
    style: '.pi-baton,.pi-fente{opacity:0;}.pi-rose{fill:#f72585;}body.light .pi-rose{fill:#1a2a5e;}',
    dessin: `<path class="fbr tr" d="M0 14Q200 -10 400 14V26Q200 2 0 26Z"/>
      ${Array.from({ length: 9 }, (_, i) => `<path class="f${i % 4 + 1} tr" d="M${12 + i * 42} 16H${50 + i * 42}L${31 + i * 42} 52Z"/>`).join('')}
      <g transform="translate(200 10)"><g class="pi-corde"><path d="M0 0V96" stroke="var(--br)" stroke-width="6"/>
        <g transform="translate(0 206)"><g class="pi-corps">
          ${[0, 1, 2, 3, 4, 5, 6].map(i => `<g transform="rotate(${i * 51.43})"><path class="f${i % 2 ? 2 : 1} tr" d="M-5 -122L-14 -160M0 -122V-166M5 -122L14 -160" style="fill:none;stroke-width:5;stroke:var(--c${i % 4 + 1})"/></g>`).join('')}
          <path class="pi-rose tr" d="M${etoile(124, 72)}Z"/><path class="f4 tr" d="M${etoile(96, 58)}Z"/><path class="f1 tr" d="M${etoile(70, 44)}Z"/><path class="f2 tr" d="M${etoile(44, 28)}Z"/>
          <circle cx="-14" cy="-6" r="6" fill="#0a0a14"/><circle cx="14" cy="-6" r="6" fill="#0a0a14"/><path d="M-12 8Q0 20 12 8" fill="none" stroke="#0a0a14" stroke-width="4" stroke-linecap="round"/>
          <path class="pi-fente" d="M-70 -40L-44 -22L-52 -6L-22 10" fill="none" stroke="#0a0a14" stroke-width="7"/><path class="pi-fente" d="M72 26L44 18L40 40L10 34L2 62" fill="none" stroke="#0a0a14" stroke-width="7"/>
        </g></g></g></g>
      <g transform="translate(350 392)"><g class="pi-baton"><rect class="fbr tr" x="-11" y="-190" width="22" height="200" rx="11"/><path class="f1 tr" d="M-11 -40H11V-26H-11ZM-11 -16H11V-2H-11Z"/></g></g>`,
    async jouer(o) {
      const fentes = o.$$('.pi-fente');
      for (let n = 0; n < 3; n++) {
        const a = 8 + n * 7;
        o.bouger('.pi-baton', [{ opacity: 1, transform: 'rotate(40deg)' }, { opacity: 1, transform: 'rotate(52deg)', offset: .5, easing: 'ease-in' }, { opacity: 1, transform: 'rotate(-38deg)', offset: .8 }, { opacity: 1, transform: 'rotate(40deg)' }], 850);
        await o.attendre(680);
        if (n < 2) {
          o.bouger(fentes[n], [{ opacity: 0 }, { opacity: 1 }], 60);
          o.gerbe(4 + n * 3, 220, 200, { emojis: ['🍬', '🍭'], force: 130, duree: 800 });
          await o.bouger('.pi-corde', [0, a, -a * .7, a * .4, 0].map(r => ({ transform: `rotate(${r}deg)` })), 620);
        }
      }
      o.or();
      o.bouger('.pi-corps', [{ opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1.18)', offset: .3 }, { opacity: 0, transform: 'scale(1.5) rotate(20deg)' }], 420);
      o.gerbe(o.jackpot ? 34 : 16, 200, 215, { emojis: ['🍬', '🍭', '🍫'], force: 230 });
      if (o.jackpot) { o.pluie(36); o.gerbe(26, 200, 215, { force: 260 }); }
      await o.attendre(o.jackpot ? 1200 : 450);
      await o.reveler(200, 215);
    },
  });
})();
