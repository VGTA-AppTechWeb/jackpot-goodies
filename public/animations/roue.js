/**
 * Animation « Roue de la fortune » : une grande roue, une languette qui claque sur les picots, et la roue
 * ralentit jusqu'au lot déjà tiré. Parts de même taille : les poids restent cachés.
 * Le disque est dessiné une seule fois sur canvas, puis tourné en CSS (fluide sur une tablette modeste).
 * Contrat commun des animations : voir la documentation, « Créer votre propre animation ».
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const T = 900, C = T / 2, R = C - 6;   // disque dessiné à 900 px, taille affichée en CSS
  const MAX_PARTS = 12, MIN_PARTS = 6;   // au-delà de 12 lots : 12 parts, le lot gagné y figure toujours
  const DUREE = 4600;                    // tirage normal
  const DUREE_JP1 = 3300, DUREE_JP2 = 2700, DUREE_JP3 = 1300; // jackpot : arrêt sur le lot, tours bonus, part qui clignote
  const TOUR = Math.PI * 2;
  const COULEURS = {
    sombre: [['#FFD700', '#0a0a14'], ['#1b2a5c', '#ffffff'], ['#4cc9f0', '#0a0a14'], ['#0f3460', '#ffffff']],
    clair:  [['#1a7fe8', '#ffffff'], ['#ffffff', '#1a2a5e'], ['#1a2a5e', '#ffffff'], ['#a9d3fb', '#1a2a5e']],
  };
  const STYLE = `
.roue{--jante:clamp(12px,3.4vmin,24px);}
.roue-disque{position:absolute;inset:calc(var(--jante) - 2px);will-change:transform;transition:opacity .3s;}
.roue-disque canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;}
.roue-gain{opacity:0;transition:opacity .25s;}
.roue.fini .roue-gain{opacity:1;}
.roue.fini.jackpot .roue-gain{animation:roueClignote .36s ease-in-out infinite alternate;}
@keyframes roueClignote{from{opacity:.25;}to{opacity:1;}}
.roue-cadre{position:absolute;inset:0;border-radius:50%;border:var(--jante) solid #16213e;
  box-shadow:0 0 0 2px var(--gold),inset 0 0 0 2px var(--gold),0 10px 34px rgba(0,0,0,.5);transition:box-shadow .4s,border-color .4s;}
.roue *{pointer-events:none;}
.roue-amp{position:absolute;inset:0;}
.roue-amp i{position:absolute;left:50%;top:1.15%;width:2.2%;aspect-ratio:1;margin-left:-1.1%;border-radius:50%;background:var(--gold);opacity:.35;}
.roue-amp:nth-child(even) i{opacity:.8;}
.roue.joue .roue-amp i{animation:roueAmp .5s steps(2,jump-none) infinite;}
.roue.joue .roue-amp:nth-child(even) i,.roue.jackpot .roue-amp:nth-child(even) i{animation-delay:-.25s;}
.roue.jackpot .roue-amp i{animation:roueAmp .3s steps(2,jump-none) infinite;background:#fff;}
@keyframes roueAmp{from{opacity:.25;}to{opacity:1;}}
.roue.jackpot .roue-cadre{border-color:#b8860b;box-shadow:0 0 0 2px #FFD700,inset 0 0 0 2px #FFD700,0 0 70px 12px rgba(255,200,0,.75);}
.roue-moyeu{position:absolute;inset:40.5%;border-radius:50%;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(circle at 35% 30%,#fff3b0,#FFD700 45%,#b8860b);border:3px solid #0a0a14;
  box-shadow:0 3px 12px rgba(0,0,0,.45);color:#0a0a14;font-size:clamp(1.3rem,6vmin,2.6rem);line-height:1;}
.roue-languette{position:absolute;left:50%;top:-2.6%;width:8%;height:11.5%;margin-left:-4%;transform-origin:50% 18%;z-index:2;
  filter:drop-shadow(0 3px 4px rgba(0,0,0,.5));}
.roue-languette svg{display:block;width:100%;height:100%;}
.roue-languette path{fill:#e63946;stroke:#fff;}
body.light .roue-cadre{border-color:#1a2a5e;box-shadow:0 0 0 2px #1a7fe8,inset 0 0 0 2px #1a7fe8,0 10px 30px rgba(26,127,232,.3);}
body.light .roue-amp i{background:#bfe0ff;}
body.light .roue-moyeu{background:radial-gradient(circle at 35% 30%,#ffffff,#8cc4fb 45%,#1a7fe8);border-color:#1a2a5e;color:#1a2a5e;}
body.light .roue-languette path{fill:#1a7fe8;}
body.light .roue.jackpot .roue-cadre{border-color:#1a7fe8;box-shadow:0 0 0 2px #fff,inset 0 0 0 2px #fff,0 0 70px 14px rgba(26,127,232,.8);}
body.light .roue.jackpot .roue-amp i{background:#fff;}
@media (prefers-reduced-motion:reduce){
  .roue .roue-amp i,.roue.fini.jackpot .roue-gain{animation:none!important;}
}`;

  let zone = null, roue, disque, fond, gain, languette;
  let parts = [], couleurs = COULEURS.sombre, signature = '', angle = 0, gagnante = -1, gagneJackpot = false;
  let raf = 0, minuteur = 0, vitesse = 1;

  // ── Parts ──────────────────────────────────────────────────────────────────
  function choisirParts(lots) {
    if (!lots.length) return Array.from({ length: MIN_PARTS }, () => ({ id: -1, emoji: '❓', name: '' }));
    if (lots.length > MAX_PARTS) {
      // Garder les parts déjà affichées (la roue ne change pas d'un tour à l'autre), compléter avec les autres lots
      const ids = [...new Set([...parts.map(p => p.id), ...lots.map(l => l.id)])];
      return ids.map(id => lots.find(l => l.id === id)).filter(Boolean).slice(0, MAX_PARTS);
    }
    // Peu de lots : on répète la série pour garder une vraie roue
    const p = [...lots];
    while (p.length < MIN_PARTS) p.push(...lots);
    return p;
  }

  // ── Dessin ─────────────────────────────────────────────────────────────────
  function couleur(i) {
    const n = parts.length, k = i % 4;
    return couleurs[i === n - 1 && k === 0 ? 2 : k]; // la dernière part ne touche jamais une part de même couleur
  }

  // Nom sur deux lignes au plus, réduit puis coupé s'il ne tient pas
  function lignes(ctx, nom, large, taille) {
    for (let t = taille; ; t -= 3) {
      ctx.font = `900 ${t}px Nunito,sans-serif`;
      const l = [''];
      for (const mot of nom.split(/\s+/)) {
        const essai = l[l.length - 1] ? l[l.length - 1] + ' ' + mot : mot;
        if (ctx.measureText(essai).width <= large || !l[l.length - 1]) l[l.length - 1] = essai; else l.push(mot);
      }
      const tient = l.length <= 2 && l.every(x => ctx.measureText(x).width <= large);
      if (tient || t <= taille * .7) {
        return { t, l: l.slice(0, 2).map((x, i) => {
          const suite = i === 1 && l.length > 2;
          if (!suite && ctx.measureText(x).width <= large) return x;
          let c = Array.from(x);
          while (c.length && ctx.measureText(c.join('') + '…').width > large) c.pop();
          return c.join('').trim() + '…';
        }) };
      }
    }
  }

  function secteur(ctx, i) {
    const pas = TOUR / parts.length, a = i * pas - Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(C, C); ctx.arc(C, C, R, a - pas / 2, a + pas / 2); ctx.closePath();
  }

  function etiquette(ctx, i, encre, titre) {
    const n = parts.length, p = parts[i], pas = TOUR / n;
    ctx.save();
    ctx.translate(C, C); ctx.rotate(i * pas);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = encre;
    let y = -R + 88;
    if (titre) { ctx.font = `${n > 8 ? 34 : 52}px "Luckiest Guy",sans-serif`; ctx.fillText(titre, 0, y + 4); y += n > 8 ? 42 : 56; }
    const large = 2 * (R - 110) * Math.tan(Math.min(pas, 1.2) / 2) - 34;
    const { t, l } = lignes(ctx, p.name, large, n > 8 ? 36 : 44);
    ctx.font = `900 ${t}px Nunito,sans-serif`;
    l.forEach(x => { ctx.fillText(x, 0, y); y += t * 1.02; });
    const e = n > 8 ? 76 : 100;
    ctx.font = `${e}px serif`;
    ctx.fillText(p.emoji, 0, y + e * .42);
    ctx.restore();
  }

  function dessiner() {
    const ctx = fond.getContext('2d'), n = parts.length, pas = TOUR / n;
    ctx.clearRect(0, 0, T, T);
    for (let i = 0; i < n; i++) {
      const [c, encre] = couleur(i);
      secteur(ctx, i); ctx.fillStyle = c; ctx.fill();
      etiquette(ctx, i, encre);
    }
    ctx.strokeStyle = couleurs === COULEURS.clair ? '#ffffff' : '#0a0a14'; ctx.lineWidth = 4;
    for (let i = 0; i < n; i++) { secteur(ctx, i); ctx.stroke(); }
    ctx.fillStyle = couleurs === COULEURS.clair ? '#1a2a5e' : '#fff3b0';
    for (let i = 0; i < n; i++) {   // picots, entre deux parts
      const a = (i + .5) * pas - Math.PI / 2;
      ctx.beginPath(); ctx.arc(C + (R - 16) * Math.cos(a), C + (R - 16) * Math.sin(a), 11, 0, TOUR); ctx.fill();
    }
    dessinerGain();
  }

  // Calque affiché à l'arrêt : les autres parts s'assombrissent, la part gagnée ressort (dorée si jackpot)
  function dessinerGain() {
    const ctx = gain.getContext('2d'), clair = couleurs === COULEURS.clair;
    ctx.clearRect(0, 0, T, T);
    if (gagnante < 0) return;
    ctx.fillStyle = clair ? 'rgba(232,244,255,.62)' : 'rgba(6,6,16,.6)';
    ctx.beginPath(); ctx.arc(C, C, R, 0, TOUR); ctx.fill();
    ctx.save(); secteur(ctx, gagnante); ctx.clip();
    if (gagneJackpot) {
      const g = ctx.createRadialGradient(C, C, 60, C, C, R);
      (clair ? ['#ffffff', '#7fc0ff', '#1a7fe8'] : ['#fffbe0', '#FFD700', '#FF9500']).forEach((c, k) => g.addColorStop(k / 2, c));
      ctx.fillStyle = g; ctx.fillRect(0, 0, T, T);
      etiquette(ctx, gagnante, clair ? '#0a1a3a' : '#0a0a14', 'JACKPOT');
    } else {
      ctx.clearRect(0, 0, T, T);
    }
    ctx.restore();
    secteur(ctx, gagnante); ctx.lineJoin = 'round'; ctx.lineWidth = 14;
    ctx.strokeStyle = clair ? '#1a7fe8' : '#ffffff'; ctx.stroke();
  }

  // ── Mouvement ──────────────────────────────────────────────────────────────
  function placer(a) {
    angle = a;
    disque.style.transform = `rotate(${a}rad)`;
    // La languette est poussée par chaque picot, puis revient d'un coup : « clic-clic »
    const pas = TOUR / parts.length, p = (((a / pas + .5) % 1) + 1) % 1;
    languette.style.transform = `rotate(${p > .72 ? -26 * (p - .72) / .28 : 0}deg)`;
  }

  // Avance de `de` à `vers` ; un toucher pendant le tirage accélère l'horloge, jamais le résultat
  function tourner(de, vers, duree, courbe) {
    return new Promise(fin => {
      let t = 0, avant = performance.now();
      const image = now => {
        t = Math.min(1, t + Math.max(0, now - avant) * vitesse / duree); avant = now;
        placer(de + (vers - de) * courbe(t));
        if (t < 1) raf = requestAnimationFrame(image); else fin();
      };
      raf = requestAnimationFrame(image);
    });
  }
  const attendre = ms => new Promise(fin => { minuteur = setTimeout(fin, ms); });
  const ralentir = t => 1 - Math.pow(1 - t, 3.4);
  const relancer = t => 1 - Math.pow(1 - t * t * (3 - 2 * t), 2);
  const accelerer = () => { vitesse = 3; };

  function effacerGain() {
    gagnante = -1; gagneJackpot = false;
    roue.classList.remove('joue', 'jackpot', 'fini');
  }

  (window.JackpotAnimations = window.JackpotAnimations || {}).roue = {
    nom: 'roue',
    titre: 'Roue de la fortune',
    icone: '🎡',

    monter(z, lots, theme) {
      if (!document.getElementById('style-roue')) {
        const s = document.createElement('style'); s.id = 'style-roue'; s.textContent = STYLE;
        document.head.appendChild(s);
      }
      if (zone !== z) {
        zone = z;
        zone.innerHTML = `
          <div class="scene roue" role="img" aria-label="Roue de la fortune">
            <div class="roue-disque"><canvas width="${T}" height="${T}"></canvas><canvas class="roue-gain" width="${T}" height="${T}"></canvas></div>
            <div class="roue-cadre"></div>
            <div class="roue-ampoules">${Array.from({ length: 24 }, (_, i) => `<div class="roue-amp" style="transform:rotate(${i * 15}deg)"><i></i></div>`).join('')}</div>
            <div class="roue-moyeu">★</div>
            <div class="roue-languette"><svg viewBox="0 0 40 65"><path d="M20 62 L4 16 A16 14 0 0 1 36 16 Z" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="15" r="5" fill="#fff"/></svg></div>
          </div>`;
        roue = zone.querySelector('.roue'); disque = zone.querySelector('.roue-disque');
        [fond, gain] = disque.children; languette = zone.querySelector('.roue-languette');
        parts = []; signature = ''; gagnante = -1;
        zone.addEventListener('pointerdown', accelerer);
        // Les polices arrivent parfois après le premier dessin
        if (document.fonts) Promise.all(['900 40px Nunito', '40px "Luckiest Guy"'].map(f => document.fonts.load(f))).then(() => { if (zone) dessiner(); }, () => {});
      }
      const nouvelles = choisirParts(lots), sig = JSON.stringify(nouvelles.map(p => [p.id, p.emoji, p.name]));
      couleurs = COULEURS[theme] || COULEURS.sombre;
      if (sig === signature) { dessiner(); return; }
      parts = nouvelles; signature = sig;
      effacerGain(); dessiner(); placer(angle);
    },

    async jouer({ lot, jackpot }) {
      const reduit = matchMedia('(prefers-reduced-motion:reduce)').matches;
      effacerGain();
      vitesse = 1;
      // Le lot gagné figure toujours sur la roue (plus de 12 lots, ou lot remis en stock entre-temps) :
      // il prend la place d'une part cachée en bas de la roue
      if (!parts.some(p => p.id === lot.id)) {
        const bas = Math.round((Math.PI - angle) / (TOUR / parts.length));
        const i = ((bas % parts.length) + parts.length) % parts.length;
        parts[i] = { ...lot };
        signature = '';
        dessiner();
      }
      const bonnes = parts.map((p, i) => p.id === lot.id ? i : -1).filter(i => i >= 0);
      const cible = bonnes[0 | Math.random() * bonnes.length];
      const pas = TOUR / parts.length;
      // Arrêt un peu au hasard dans la part, jamais sur un picot
      const arrivee = -cible * pas + (Math.random() * .54 - .36) * pas;
      angle = ((angle % TOUR) + TOUR) % TOUR;
      const reste = (((arrivee - angle) % TOUR) + TOUR) % TOUR;
      const fin = angle + reste + TOUR * 5;

      if (reduit) {
        // Mouvement réduit : pas de rotation, un simple fondu vers le résultat
        disque.style.opacity = 0; await attendre(350);
        placer(fin); gagnante = cible; gagneJackpot = jackpot; dessinerGain();
        roue.classList.add('fini'); if (jackpot) roue.classList.add('jackpot');
        disque.style.opacity = 1; await attendre(jackpot ? 1500 : 900);
        return;
      }

      roue.classList.add('joue');
      if (jackpot) {
        // La roue s'arrête sur le lot, s'illumine, repart pour des tours bonus et revient sur la part JACKPOT
        await tourner(angle, fin, DUREE_JP1, ralentir);
        roue.classList.add('jackpot');
        gagnante = cible; gagneJackpot = true; dessinerGain();
        await tourner(fin, fin + TOUR * 4, DUREE_JP2, relancer);
        roue.classList.add('fini');
        await attendre(DUREE_JP3);
      } else {
        await tourner(angle, fin, DUREE, ralentir);
        gagnante = cible; dessinerGain();
        roue.classList.add('fini');
        await attendre(450);
      }
      roue.classList.remove('joue');
    },

    repos() { effacerGain(); },

    theme(t) { couleurs = COULEURS[t] || COULEURS.sombre; dessiner(); },

    demonter() {
      cancelAnimationFrame(raf); clearTimeout(minuteur);
      if (zone) { zone.removeEventListener('pointerdown', accelerer); zone.innerHTML = ''; }
      zone = null;
    }
  };
})();
