/**
 * Animation « Machine à sous » : trois rouleaux dessinés sur canvas (styles dans jackpot.css).
 * Contrat commun des animations : voir la documentation, « Créer votre propre animation ».
 * Licence : AGPL-3.0-or-later (voir LICENSE).
 */
(() => {
  'use strict';
  const RW = 220, RH = 240, ITEM_H = RH; // dessin en 2x (net sur tablette), taille affichée en CSS
  // Durées : rouleau 3 beaucoup plus long pour le suspense
  const SPIN_DUR = [2000, 3500, 7000];
  const TI = 4; // index d'atterrissage dans le tableau de symboles
  const reels = [{ symbols: [] }, { symbols: [] }, { symbols: [] }];
  let zone = null, lots = [], clair = false;

  const canvas = r => zone.querySelector('#reel-' + r);

  function buildSymbols() {
    for (let r = 0; r < 3; r++) {
      if (!lots.length) { reels[r].symbols = [{ emoji:'❓', name:'Vide', id:-1 }]; continue; }
      let pool = [];
      lots.forEach(g => {
        const t = Math.max(1, Math.round(g.weight / 4));
        for (let i = 0; i < t; i++) pool.push({ ...g });
      });
      while (pool.length < 12) pool = [...pool, ...pool];
      reels[r].symbols = shuffle(pool);
    }
  }

  function shuffle(a) {
    const b = [...a];
    for (let i = b.length - 1; i > 0; i--) {
      const j = 0 | Math.random() * (i + 1);
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }

  function drawFrame(r, offset) {
    const ctx = canvas(r).getContext('2d');
    const syms = reels[r].symbols, n = syms.length;
    if (!n) return;
    const bgColor  = clair ? '#ffffff' : '#060610';
    const txtColor = clair ? '#0a1a3a' : '#ffffff';
    const lblColor = clair ? 'rgba(10,26,58,0.6)' : 'rgba(255,255,255,0.52)';
    const lineColor= clair ? 'rgba(26,127,232,0.35)' : 'rgba(255,215,0,0.28)';
    const fadeColor= clair ? 'rgba(255,255,255,' : 'rgba(6,6,16,';

    reels[r].lastOff = offset;
    ctx.clearRect(0, 0, RW, RH);
    ctx.fillStyle = bgColor; ctx.fillRect(0, 0, RW, RH);
    const norm = ((offset % (n * ITEM_H)) + n * ITEM_H) % (n * ITEM_H);
    const base = Math.floor(norm / ITEM_H), frac = norm % ITEM_H;
    for (let i = -1; i <= 2; i++) {
      const idx = ((base + i) % n + n) % n, sym = syms[idx];
      const cy = i * ITEM_H - frac + ITEM_H / 2;
      if (cy < -ITEM_H || cy > RH + ITEM_H) continue;
      ctx.save(); ctx.font = `${Math.round(RH * .44)}px serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = txtColor;
      ctx.fillText(sym.emoji, RW / 2, cy - RH * .058); ctx.restore();
      ctx.save(); ctx.font = `700 ${Math.round(RH * .083)}px Nunito,sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = lblColor;
      ctx.fillText(sym.name.length > 10 ? sym.name.slice(0, 9) + '…' : sym.name, RW / 2, cy + ITEM_H * .31);
      ctx.restore();
    }
    const g = ctx.createLinearGradient(0, 0, 0, RH);
    g.addColorStop(0, fadeColor+'.88)'); g.addColorStop(.2, fadeColor+'0)');
    g.addColorStop(.8, fadeColor+'0)'); g.addColorStop(1, fadeColor+'.88)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, RW, RH);
    ctx.strokeStyle = lineColor; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, RH / 2); ctx.lineTo(RW, RH / 2); ctx.stroke();
  }

  function easeOutQuart(t) { return 1 - Math.pow(1 - t, 4); }

  // Rouleau 3 : toujours le lot gagné, c'est lui qui décide. Rouleau 1 : le lot gagné aussi (crée l'attente).
  // Rouleau 2 : un AUTRE lot, sauf jackpot : trois rouleaux identiques veulent toujours dire JACKPOT.
  function placerResultat(lot, jackpot) {
    for (let r = 0; r < 3; r++) {
      if (r !== 1 || jackpot) { reels[r].symbols[TI] = { ...lot }; continue; }
      const autres = lots.filter(g => g.id !== lot.id);
      const pool = autres.length ? autres : [{ emoji:'❓', name:'', id:-1 }];
      reels[r].symbols[TI] = { ...pool[0 | Math.random() * pool.length] };
    }
  }

  function tourner(onDone) {
    for (let r = 0; r < 3; r++) {
      const n = reels[r].symbols.length;
      const targetOff = TI * ITEM_H;
      const finalOff = (3 + r) * n * ITEM_H + targetOff;
      const dur = SPIN_DUR[r];
      const t0 = performance.now() + 150 + r * 80;
      if (reels[r]._raf) cancelAnimationFrame(reels[r]._raf);
      const frame = now => {
        if (now < t0) { reels[r]._raf = requestAnimationFrame(frame); return; }
        const tp = Math.min((now - t0) / dur, 1);
        drawFrame(r, easeOutQuart(tp) * finalOff);
        if (tp < 1) { reels[r]._raf = requestAnimationFrame(frame); }
        else { drawFrame(r, targetOff); if (r === 2) setTimeout(onDone, 300); }
      };
      reels[r]._raf = requestAnimationFrame(frame);
    }
  }

  (window.JackpotAnimations = window.JackpotAnimations || {}).machine = {
    nom: 'machine',
    titre: 'Machine à sous',
    icone: '🎰',

    monter(z, l, theme) {
      lots = l; clair = theme === 'clair';
      if (zone !== z) {
        zone = z;
        zone.innerHTML = `
          <div class="coin-area">
            <div class="coin-slot"><span class="coin-slot-label">Insérez votre pièce</span></div>
            <div class="coin" id="coin">🪙</div>
          </div>
          <div class="reels-container" role="img" aria-label="Rouleaux de la machine à sous">
            <canvas class="reel-canvas" id="reel-0" width="${RW}" height="${RH}"></canvas>
            <div class="reel-sep"></div>
            <canvas class="reel-canvas" id="reel-1" width="${RW}" height="${RH}"></canvas>
            <div class="reel-sep"></div>
            <canvas class="reel-canvas" id="reel-2" width="${RW}" height="${RH}"></canvas>
          </div>`;
      }
      buildSymbols();
      for (let r = 0; r < 3; r++) drawFrame(r, 0);
    },

    jouer({ lot, jackpot }) {
      const coin = zone.querySelector('#coin');
      coin.classList.remove('dropping'); void coin.offsetWidth; coin.classList.add('dropping');
      buildSymbols();
      placerResultat(lot, jackpot);
      return new Promise(fin => tourner(() => {
        // Entourer chaque rouleau qui affiche le lot gagné (pas seulement le dernier)
        for (let r = 0; r < 3; r++) {
          if (jackpot || reels[r].symbols[TI].id === lot.id) canvas(r).classList.add('winning');
        }
        fin();
      }));
    },

    repos() { for (let r = 0; r < 3; r++) canvas(r).classList.remove('winning'); },

    theme(t) {
      clair = t === 'clair';
      for (let r = 0; r < 3; r++) drawFrame(r, reels[r].lastOff || 0);
    },

    demonter() {
      reels.forEach(r => { cancelAnimationFrame(r._raf); r.lastOff = 0; });
      if (zone) zone.innerHTML = '';
      zone = null;
    }
  };
})();
