/**
 * Socle commun des animations en scène (capsule, coffre, pince, plinko…) : une animation = un dessin SVG 400 × 400
 * et une fonction `jouer`. Le socle s'occupe du reste : montage, thèmes, révélation du lot, jackpot, toucher qui
 * accélère, choix du joueur, mouvement réduit, nettoyage. Le résultat est déjà décidé : rien ici ne le change.
 * Contrat commun des animations : voir la documentation, « Créer votre propre animation ».
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  // Couleurs : --c1 à --c4 (objets), --tr (traits), --cl (clair), --fd (fond), --enc (texte), --vo (voile)
  const STYLE = `
.sc{--c1:#FFD700;--c2:#4cc9f0;--c3:#4361ee;--c4:#ff8a1f;--tr:#0a0a14;--cl:#f4f6ff;--fd:#101a3c;--enc:#fff;--vo:rgba(6,6,16,.82);--br:#8a4b1c;--or:#FFD700;}
body.light .sc{--c1:#1a7fe8;--c2:#a9d3fb;--c3:#1a2a5e;--c4:#5ea9f5;--tr:#1a2a5e;--cl:#fff;--fd:#d8ebff;--enc:#1a2a5e;--vo:rgba(232,244,255,.92);--br:#3f6fae;--or:#1a7fe8;}
.sc svg{display:block;width:100%;height:100%;overflow:visible;}
.sc *{pointer-events:none;}
.sc.choix [data-choix],.sc.choix [data-choix] *{pointer-events:all;cursor:pointer;}
.sc text{text-anchor:middle;}
.f1{fill:var(--c1);}.f2{fill:var(--c2);}.f3{fill:var(--c3);}.f4{fill:var(--c4);}.fcl{fill:var(--cl);}.ffd{fill:var(--fd);}.fbr{fill:var(--br);}.for{fill:var(--or);}.ftr{fill:var(--tr);}
.tr{stroke:var(--tr);stroke-width:3;stroke-linejoin:round;}.tr1{stroke:var(--or);stroke-width:4;stroke-linejoin:round;}
.ombre{fill:rgba(0,0,0,.2);}.reflet{fill:none;stroke:rgba(255,255,255,.6);stroke-width:8;stroke-linecap:round;}
.sc-ens{font-family:"Luckiest Guy",sans-serif;letter-spacing:2px;fill:var(--enc);}
.sc-voile{fill:var(--vo);opacity:0;}.sc-rayons{fill:var(--or);opacity:0;}.sc-lot{opacity:0;}
.sc-nom{font-family:Nunito,sans-serif;font-weight:900;fill:var(--enc);}
.sc-jp{font:46px "Luckiest Guy",sans-serif;letter-spacing:2px;fill:var(--or);display:none;}.sc.jackpot .sc-jp{display:block;}
.sc-consigne{opacity:0;transition:opacity .25s;}.sc.choix .sc-consigne{opacity:1;}
.sc-temps{fill:var(--fd);stroke:var(--or);stroke-width:7;}.sc-arc{fill:none;stroke:var(--tr);stroke-width:7;}.sc-consigne .sc-chiffre{font-size:34px!important;fill:var(--enc)!important;}
.sc-consigne rect{fill:var(--or);}.sc-consigne text{font:22px "Luckiest Guy",sans-serif;letter-spacing:1px;fill:#0a0a14;}body.light .sc-consigne text{fill:#fff;}`;

  function style(id, css) {
    if (document.getElementById(id)) return;
    const s = document.createElement('style'); s.id = id; s.textContent = css;
    document.head.appendChild(s);
  }

  // Nom sur deux lignes au plus, taille adaptée à la ligne la plus longue. y : position de la 1re ligne,
  // ou milieu du bloc si `centre`
  function ecrireNom(el, nom, { x = 0, y = 0, large = 350, max = 38, centre = false } = {}) {
    let c = Array.from(nom); if (c.length > 44) c = [...c.slice(0, 43), '…'];
    nom = c.join('');
    const l = [''];
    nom.split(/\s+/).forEach(m => {
      const k = l.length - 1;
      if (l[k] && k === 0 && (l[k] + ' ' + m).length > Math.max(16, nom.length / 2 + 2)) l.push(m); else l[k] += (l[k] ? ' ' : '') + m;
    });
    const t = Math.min(max, large / (.6 * Math.max(...l.map(v => v.length), 1)));
    el.setAttribute('font-size', t);
    el.textContent = '';
    l.forEach((v, i) => {
      const s = document.createElementNS(NS, 'tspan');
      s.setAttribute('x', x); s.setAttribute('y', y + (i - (centre ? (l.length - 1) / 2 : 0)) * t * 1.05);
      s.textContent = v; el.appendChild(s);
    });
  }

  const hasard = n => 0 | Math.random() * n;

  /**
   * Déclare une animation. d = { nom, titre, icone, label, style, dessin, devant, consigne, remplir(o), jouer(o), repos(o) }
   *   dessin / devant : SVG derrière / devant le lot révélé (chaînes fixes, jamais de texte de l'événement)
   *   remplir(o)      : affiche les lots (o.lots) à l'arrêt ; jouer(o) : met en scène, puis finit par o.reveler()
   *   repos(o)        : remet en place ce que `suivre` a dessiné (le reste est automatique)
   */
  function creer(d) {
    let zone = null, scene, signature = '', anims = [], minuteur = 0, compte = 0, raf = 0, vitesse = 1, choix = null, voile = false;

    const o = {
      lots: [], lot: null, jackpot: false, hasard,
      $: s => scene.querySelector(s),
      $$: s => [...scene.querySelectorAll(s)],

      // Joue un mouvement et attend sa fin. Un toucher accélère, sans rien changer d'autre
      bouger(el, images, duree, options = {}) {
        if (typeof el === 'string') el = o.$(el);
        const a = el.animate(images, { duration: duree, fill: 'forwards', easing: 'ease-in-out', ...options });
        a.playbackRate = vitesse; anims.push(a);
        return new Promise(fin => { a.onfinish = fin; });
      },
      attendre: ms => new Promise(fin => { minuteur = setTimeout(fin, ms / vitesse); }),

      // Répartit les lots sur des éléments <text> (en boucle s'il y a moins de lots que de places)
      afficher(textes) {
        textes.forEach((t, i) => {
          const l = o.lots.length ? o.lots[i % o.lots.length] : { id: -1, emoji: '❓' };
          t.textContent = l.emoji; t.dataset.id = l.id;
        });
      },
      // Place où figure le lot gagné ; s'il n'y est pas, il remplace un autre lot
      trouver(textes) {
        const ou = textes.map((t, i) => t.dataset.id === String(o.lot.id) ? i : -1).filter(i => i >= 0);
        if (ou.length) return ou[hasard(ou.length)];
        const i = hasard(textes.length);
        textes[i].textContent = o.lot.emoji; textes[i].dataset.id = o.lot.id;
        return i;
      },
      // Image par image : cb(t) avec t de 0 à 1 (pour ce que `bouger` ne sait pas faire, comme une corde qui se tend)
      suivre(duree, cb) {
        return new Promise(fin => {
          let t = 0, avant = performance.now();
          const image = now => {
            t = Math.min(1, t + Math.max(0, now - avant) * vitesse / duree); avant = now;
            cb(t);
            if (t < 1) raf = requestAnimationFrame(image); else fin();
          };
          raf = requestAnimationFrame(image);
        });
      },
      // Le joueur touche un élément [data-choix] avant la fin du compte à rebours ; sinon un élément est pris au hasard
      choisir(secondes = 10) {
        const els = o.$$('[data-choix]');
        scene.classList.add('choix');
        return new Promise(fin => {
          choix = el => { clearInterval(compte); choix = null; scene.classList.remove('choix'); fin(els.indexOf(el)); };
          const chiffre = o.$('.sc-chiffre'); let reste = secondes;
          chiffre.textContent = reste;
          // L'anneau se vide pendant que les secondes défilent
          o.bouger('.sc-arc', [{ strokeDashoffset: 201 }, { strokeDashoffset: 0 }], secondes * 1000, { easing: 'linear' });
          compte = setInterval(() => {
            reste--; chiffre.textContent = reste;
            if (reste <= 0) choix(els[hasard(els.length)]);
          }, 1000);
        });
      },
      // Projette n particules depuis (x, y) : pièces, ou emojis fournis
      gerbe(n, x, y, { emojis = null, force = 200, duree = 1300 } = {}) {
        const g = o.$('.sc-particules');
        for (let i = 0; i < n; i++) {
          const p = document.createElementNS(NS, emojis ? 'text' : 'circle');
          if (emojis) { p.textContent = emojis[i % emojis.length]; p.setAttribute('font-size', 30); }
          else { p.setAttribute('r', 7 + hasard(6)); p.setAttribute('class', (i % 3 ? 'for' : 'f4') + ' tr'); }
          g.appendChild(p);
          const dx = (Math.random() - .5) * force * 2, haut = -force * (.4 + Math.random() * .7), r = hasard(720) - 360;
          o.bouger(p, [
            { opacity: 1, transform: `translate(${x}px,${y}px) rotate(0deg)`, easing: 'cubic-bezier(.2,.6,.5,1)' },
            { opacity: 1, transform: `translate(${x + dx * .6}px,${y + haut}px) rotate(${r / 2}deg)`, offset: .4, easing: 'cubic-bezier(.5,0,.8,.5)' },
            { opacity: 0, transform: `translate(${x + dx}px,${y + 260}px) rotate(${r}deg)` }], duree + hasard(500), { delay: hasard(250), fill: 'both' });
        }
      },
      // Pluie dorée du jackpot
      pluie(n) {
        const g = o.$('.sc-particules');
        for (let i = 0; i < n; i++) {
          const p = document.createElementNS(NS, 'circle'), x = hasard(400);
          p.setAttribute('r', 7 + hasard(6)); p.setAttribute('class', (i % 3 ? 'for' : 'f4') + ' tr'); g.appendChild(p);
          o.bouger(p, [{ opacity: 1, transform: `translate(${x}px,-30px)` }, { opacity: 1, transform: `translate(${x + hasard(60) - 30}px,380px)`, offset: .9 }, { opacity: 0, transform: `translate(${x}px,400px)` }],
            1000 + hasard(700), { delay: hasard(1100), easing: 'ease-in', fill: 'both' });
        }
      },
      voiler(ms = 400) { if (!voile) { voile = true; o.bouger('.sc-voile', [{ opacity: 0 }, { opacity: 1 }], ms); } },
      rayonner() {
        o.bouger('.sc-rayons', [{ opacity: 0, transform: 'rotate(0deg)' }, { opacity: .35, transform: 'rotate(40deg)', offset: .2 }, { opacity: .35, transform: 'rotate(200deg)' }], 5200, { easing: 'linear' });
      },
      // Fin commune : le lot jaillit de (x, y), avec rayons et pluie dorée pour un jackpot
      async reveler(x = 200, y = 200) {
        o.voiler();
        if (o.jackpot) { o.rayonner(); o.pluie(26); }
        await o.bouger('.sc-lot', [{ opacity: 0, transform: `translate(${x - 200}px,${y - 200}px) scale(.2)` }, { opacity: 1, transform: 'translate(0px,0px) scale(1)' }], 500, { easing: 'cubic-bezier(.2,1.4,.4,1)' });
        await o.attendre(o.jackpot ? 1700 : 750);
      },
    };

    function ranger() {
      clearTimeout(minuteur); clearInterval(compte); cancelAnimationFrame(raf);
      anims.forEach(a => a.cancel()); anims = []; voile = false; choix = null;
      o.$('.sc-particules').textContent = '';
      scene.classList.remove('jackpot', 'choix');
      if (d.repos) d.repos(o);
    }
    function toucher(e) {
      if (choix) { const el = e.target.closest('[data-choix]'); if (el) choix(el); return; }
      vitesse = 3;
      anims.forEach(a => { if (a.playState === 'running') a.playbackRate = 3; });
    }

    (window.JackpotAnimations = window.JackpotAnimations || {})[d.nom] = {
      nom: d.nom, titre: d.titre, icone: d.icone,

      monter(z, lots) {
        style('style-commun', STYLE); if (d.style) style('style-' + d.nom, d.style);
        o.lots = lots;
        if (zone !== z) {
          zone = z; signature = '';
          zone.innerHTML = `<div class="scene sc sc-${d.nom}" role="img"><svg viewBox="0 0 400 400">${d.dessin}
            <rect class="sc-voile" x="-14" y="-8" width="428" height="412" rx="18"/>
            <g transform="translate(200 190)"><g class="sc-rayons">${Array.from({ length: 12 }, (_, i) => `<path d="M0 0L-16 -190H16Z" transform="rotate(${i * 30})"/>`).join('')}</g></g>
            <g transform="translate(200 200)"><g class="sc-lot"><text class="sc-jp" y="-140"></text><text class="sc-emoji" y="35" font-size="130"></text><text class="sc-nom"></text></g></g>
            ${d.devant || ''}<g class="sc-particules"></g>
            <g class="sc-consigne"><rect x="50" y="${d.consigneY || 356}" width="300" height="38" rx="19"/><text class="sc-texte" x="212" y="${(d.consigneY || 356) + 28}"></text>
              <g transform="translate(46 ${(d.consigneY || 356) + 18})"><circle class="sc-temps" r="32"/><circle class="sc-arc" r="32" transform="rotate(-90)" stroke-dasharray="201" stroke-dashoffset="201"/><text class="sc-chiffre" y="12"></text></g></g></svg></div>`;
          scene = zone.firstElementChild;
          scene.setAttribute('aria-label', d.titre);
          o.$('.sc-jp').textContent = 'JACKPOT'; o.$('.sc-texte').textContent = d.consigne || '';
          zone.addEventListener('pointerdown', toucher);
        }
        const sig = JSON.stringify(lots.map(l => [l.id, l.emoji]));
        if (sig !== signature) { signature = sig; ranger(); if (d.remplir) d.remplir(o); }
      },

      async jouer({ lot, jackpot }) {
        ranger(); vitesse = 1;
        o.lot = lot; o.jackpot = jackpot;
        o.$('.sc-emoji').textContent = lot.emoji;
        ecrireNom(o.$('.sc-nom'), lot.name, { y: 110 });
        if (matchMedia('(prefers-reduced-motion:reduce)').matches) { // mouvement réduit : simple fondu vers le lot
          if (jackpot) scene.classList.add('jackpot');
          o.voiler(350);
          await o.bouger('.sc-lot', [{ opacity: 0 }, { opacity: 1 }], 350);
          await o.attendre(jackpot ? 1400 : 800);
          return;
        }
        if (d.remplir) signature = '';   // un lot a pu en remplacer un autre : redessiner au prochain montage
        o.or = () => { if (jackpot) scene.classList.add('jackpot'); };
        await d.jouer(o);
      },

      repos() { ranger(); },
      theme() {},   // couleurs en CSS (body.light)

      demonter() {
        if (zone) { ranger(); zone.removeEventListener('pointerdown', toucher); zone.innerHTML = ''; }
        zone = null;
      },
    };
  }

  // Dessins partagés : demi-boules autour de (0,0)
  const boule = (r, c) => `<path class="fcl tr" d="M${-r} 0A${r} ${r} 0 0 0 ${r} 0Z"/><path class="f${c} tr haut" d="M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z"/>`;

  window.JackpotScene = { creer, ecrireNom, style, boule };
})();
