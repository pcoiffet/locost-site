// « Cacher le rapport » : les persos de la semaine flottent sur tout l'écran, se lancent à la souris, et le bouton
// « Goofy mode » tire au sort une bêtise de 10 secondes. Chargé seulement au premier clic (voir rapport.js).
window.modeJeu = (() => {
  const couche = document.createElement('div'); couche.className = 'espace'; couche.hidden = true;
  couche.innerHTML = '<canvas class="etoiles"></canvas><canvas class="etoiles fx"></canvas>';
  const boutons = document.createElement('div'); boutons.className = 'boutons-jeu';
  boutons.innerHTML = '<button type="button" class="bouton-jeu">Afficher le rapport</button><button type="button" class="bouton-goofy" aria-pressed="false" title="10 secondes en accéléré, un nouveau clic arrête tout">Goofy mode</button>';
  document.body.append(couche, boutons);
  const ciel = couche.querySelector('.etoiles'), ctx = ciel.getContext('2d');
  const fx = couche.querySelector('.fx'), fc = fx.getContext('2d');
  let sombre = true, scint = [], passants = [], prochFilante = 0, prochComete = 0;
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const corps = [];                                       // rempli par peupler() à chaque ouverture : la semaine peut avoir changé
  const nouveau = (el, i) => ({
    el, i, sel: el.classList.contains('sel'), f: el.classList.contains('sel') ? .6 : 1, x: 0, y: 0, vx: 0, vy: 0, a: (Math.random() - .5) * 30, va: (Math.random() - .5) * 20, r: 50, prise: null,
    // profondeur : chaque perso avance et recule lentement (échelle 0,85 -> 1,15), à son propre rythme
    zp: Math.random() * 6.28, zv: 6.28 / (16 + Math.random() * 14), z: 1, gs: 1, gt: 1 });   // gs/gt : taille goofy actuelle / visée
  let W = 0, H = 0, G = 0, D = 0, taille = 0, actif = false, pret = false;
  const souris = { x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0 };

  function etoiles() {
    const dpr = devicePixelRatio || 1;
    ciel.width = W * dpr; ciel.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const fond = getComputedStyle(document.body).backgroundColor.match(/\d+/g) || [255, 255, 255];
    sombre = (+fond[0] + +fond[1] + +fond[2]) / 3 < 100;
    fx.width = W * dpr; fx.height = H * dpr; fc.setTransform(dpr, 0, 0, dpr, 0, 0);
    scint = Array.from({ length: Math.round(W * H / 40000) }, () => ({
      x: Math.random() * W, y: Math.random() * H, p: Math.random() * 6.28, v: .6 + Math.random() * 1.6, t: .8 + Math.random() * 1.2 }));
    ctx.clearRect(0, 0, W, H);
    for (let k = 0; k < W * H / 3500; k++) {
      const x = Math.random() * W, y = Math.random() * H, t = Math.random();
      ctx.fillStyle = sombre ? `rgba(255,255,255,${.15 + .55 * t * t})` : `rgba(120,100,60,${.08 + .2 * t})`;
      ctx.beginPath(); ctx.arc(x, y, t > .97 ? 1.6 : .4 + t * .8, 0, 7); ctx.fill();
    }
  }

  function mesure() {
    W = innerWidth; H = innerHeight;
    G = W / 2; D = W / 2;                                 // départ : une moitié de l'écran chacune
    actif = document.body.classList.contains('jeu');
    couche.hidden = !actif;
    if (!actif) return;
    if (trace.width !== W || trace.height !== H) { trace.width = W; trace.height = H; }
    taille = Math.max(90, Math.min(200, Math.min(W, H) / 4));
    for (const c of corps) {
      c.r0 = taille * c.f * (c.sel ? .4 : .46); c.r = c.r0 * c.z;
      c.el.style.width = c.el.style.height = taille * c.f + 'px';
      if (!pret) {                                           // départ : alternés gauche / droite
        const gauche = c.i % 2 === 0, n = Math.ceil(corps.length / 2), k = Math.floor(c.i / 2);
        c.x = gauche ? G / 2 : (D + W) / 2;
        c.y = H * (k + .5) / n + (Math.random() - .5) * 30;
        const ang = Math.random() * 6.28, v = calme ? 0 : 18 + Math.random() * 14;
        c.vx = Math.cos(ang) * v; c.vy = Math.sin(ang) * v;
      }
    }
    pret = true;
    etoiles();
  }

  function contraindre(c) {
    const r = c.r;
    if (c.x < r) { c.x = r; c.vx = Math.abs(c.vx) * .9; }
    if (c.x > W - r) { c.x = W - r; c.vx = -Math.abs(c.vx) * .9; }
    if (c.y < r) { c.y = r; c.vy = Math.abs(c.vy) * .9; }
    if (c.y > H - r) { c.y = H - r; c.vy = -Math.abs(c.vy) * .9; }
  }

  // ---- animations du fond : scintillement permanent, étoiles filantes et comètes de temps en temps
  const hasard = (a, b) => a + Math.random() * (b - a);
  function lancer(type) {
    const deGauche = Math.random() < .5, ang = hasard(.15, .55) * (deGauche ? 1 : -1) + (deGauche ? 0 : Math.PI);
    const v = type === 'filante' ? hasard(900, 1400) : hasard(90, 150);
    passants.push({ type, x: deGauche ? hasard(-50, W * .5) : hasard(W * .5, W + 50), y: hasard(-40, H * .35),
      vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, age: 0,
      vie: type === 'filante' ? hasard(.6, 1.1) : hasard(9, 14), queue: type === 'filante' ? hasard(90, 170) : hasard(160, 260),
      teinte: type === 'filante' ? '255,255,255' : ['180,220,255', '200,255,230', '255,225,180'][Math.floor(Math.random() * 3)] });
  }
  function dessinerFond(t, dt) {   // t : horloge virtuelle (accélérée en goofy mode)
    fc.clearRect(0, 0, W, H);
    if (!sombre || calme) return;
    for (const e of scint) {
      const a = Math.max(0, Math.sin(e.p + t / 1000 * e.v)) ** 3;
      if (a < .02) continue;
      fc.fillStyle = `rgba(255,255,255,${a * .9})`;
      fc.beginPath(); fc.arc(e.x, e.y, e.t, 0, 7); fc.fill();
      if (a > .6) { fc.fillStyle = `rgba(255,255,255,${(a - .6) * .5})`; fc.fillRect(e.x - 4 * e.t, e.y - .3, 8 * e.t, .6); fc.fillRect(e.x - .3, e.y - 4 * e.t, .6, 8 * e.t); }
    }
    if (t > prochFilante) { if (prochFilante) lancer('filante'); prochFilante = t + hasard(3500, 9000); }
    if (t > prochComete) { if (prochComete) lancer('comete'); prochComete = t + hasard(20000, 40000); }
    passants = passants.filter(e => e.age < e.vie);
    for (const e of passants) {
      e.age += dt; e.x += e.vx * dt; e.y += e.vy * dt;
      const fondu = Math.min(1, e.age / (e.type === 'filante' ? .12 : 1.5), (e.vie - e.age) / (e.type === 'filante' ? .35 : 2));
      const v = Math.hypot(e.vx, e.vy), qx = e.x - e.vx / v * e.queue, qy = e.y - e.vy / v * e.queue;
      const g = fc.createLinearGradient(e.x, e.y, qx, qy);
      g.addColorStop(0, `rgba(${e.teinte},${.9 * fondu})`); g.addColorStop(1, `rgba(${e.teinte},0)`);
      fc.strokeStyle = g; fc.lineCap = 'round';
      if (e.type === 'filante') {
        fc.lineWidth = 1.6; fc.beginPath(); fc.moveTo(e.x, e.y); fc.lineTo(qx, qy); fc.stroke();
      } else {
        for (const [l, k] of [[7, .25], [3.5, .5], [1.5, 1]]) {          // queue large et diffuse, coeur fin
          fc.globalAlpha = k; fc.lineWidth = l; fc.beginPath(); fc.moveTo(e.x, e.y); fc.lineTo(qx, qy); fc.stroke();
        }
        fc.globalAlpha = 1;
        const h = fc.createRadialGradient(e.x, e.y, 0, e.x, e.y, 14);
        h.addColorStop(0, `rgba(255,255,255,${fondu})`); h.addColorStop(.3, `rgba(${e.teinte},${.6 * fondu})`); h.addColorStop(1, `rgba(${e.teinte},0)`);
        fc.fillStyle = h; fc.beginPath(); fc.arc(e.x, e.y, 14, 0, 7); fc.fill();
      }
    }
  }

  let avant = performance.now(), horloge = 0, turbo = 1;   // turbo : 20 pendant le goofy mode
  // goofy : null hors goofy mode, sinon { t0, gx, gy, prochG, trou } (gravité folle, tailles au hasard, trou noir final)
  let goofy = null, dernierFlash = 0;
  const DUREE_GOOFY = 10, DEBUT_TROU = 8.4;
  const fond = document.createElement('div'); fond.className = 'disco'; couche.prepend(fond);
  const trace = document.createElement('canvas'); trace.className = 'etoiles trace'; fond.after(trace);   // traînées des toupies
  const tc = trace.getContext('2d');
  const eclair = document.createElement('div'); eclair.className = 'eclair'; couche.append(eclair);
  // fin de la traque : le troll a tout mangé, son titre s'affiche en grand
  const titre = document.createElement('div'); titre.className = 'titre-troll';
  const soleil = document.createElement('div'); soleil.className = 'soleil'; trace.after(soleil);   // derrière le troll couronné
  titre.innerHTML = '<i>✦</i><i>✧</i><i>✦</i><i>✧</i><i>✦</i><i>✧</i><span>Troll de la semaine</span><b></b>'; couche.append(titre);
  function flash(fort) {                       // flash blanc + secousse d'écran, pas plus d'une fois toutes les 120 ms
    const t = performance.now(); if (t - dernierFlash < (fort ? 120 : 400)) return; dernierFlash = t;
    eclair.style.transition = 'none'; eclair.style.opacity = fort ? .85 : .3; void eclair.offsetWidth;
    eclair.style.transition = 'opacity .35s ease-out'; eclair.style.opacity = 0;
    couche.classList.remove('secousse'); void couche.offsetWidth; couche.classList.add('secousse');
  }
  function etapeGoofy(t, dt) {
    const g = goofy, e = (t - g.t0) / 1000;
    if (e < DEBUT_TROU && g.mode === 'sel') {             // pluie de sel : une salière de plus toutes les 0,3 s, jusqu'à 22
      if (e >= g.prochSel && corps.filter(c => c.extra).length < 22) { g.prochSel = e + .3; ajouterSel(); }
      for (const c of corps) if (!c.extra) { c.gt = .65; c.gs += (c.gt - c.gs) * Math.min(1, 4 * dt); }   // persos plus petits, place à la pluie
      return false;
    }
    if (e < DEBUT_TROU && g.mode === 'chasse') {          // la traque : le troll de la semaine géant, les autres en mini
      const T = g.troll;
      if (!g.titre && corps.every(c => c === T || c.mange)) {   // plus personne : il est seul, couronnement
        g.titre = true; titre.querySelector('b').textContent = T.el.title || ''; titre.classList.add('vu'); flash(true);
        soleil.classList.add('vu'); T.el.classList.add('radieux');
      }
      if (g.titre) {                                       // il glisse au centre, sous le titre, et rayonne comme un soleil
        T.vx = T.vy = 0; T.a = 0;
        T.x += (W / 2 - T.x) * Math.min(1, 3 * dt); T.y += (H * .7 - T.y) * Math.min(1, 3 * dt);
        const d = taille * T.f * T.z * T.gs * 2.6;
        soleil.style.width = soleil.style.height = d + 'px'; soleil.style.transform = `translate(${T.x - d / 2}px, ${T.y - d / 2}px)`;
      }
      for (const c of corps) {
        if (c.mange) {                                     // mangé : aspiré dans le troll en rétrécissant, puis disparu jusqu'à la fin
          c.gs *= Math.exp(-9 * dt); c.x += (T.x - c.x) * Math.min(1, 12 * dt); c.y += (T.y - c.y) * Math.min(1, 12 * dt);
          if (c.gs < .03) c.el.style.visibility = 'hidden';
          continue;
        }
        c.gt = c === T ? Math.min(2.6, 1.6 + .1 * (T.repas || 0)) : .55;   // le troll grossit à chaque repas
        c.gs += (c.gt - c.gs) * Math.min(1, 4 * dt);
      }
      return false;
    }
    if (e < DEBUT_TROU && g.mode === 'toupie') {          // toupies : traînées fantômes façon Windows XP qui rame
      for (const c of corps) { c.gt = .6; c.gs += (c.gt - c.gs) * Math.min(1, 4 * dt); }   // toupies plus petites, les traînées prennent de la place
      tc.globalCompositeOperation = 'destination-out'; tc.fillStyle = 'rgba(0,0,0,.14)'; tc.fillRect(0, 0, W, H);
      tc.globalCompositeOperation = 'source-over'; tc.globalAlpha = .55;
      for (const c of corps) {
        const s = taille * c.f * c.z * c.gs;
        tc.save(); tc.translate(c.x, c.y); tc.rotate(c.a * Math.PI / 180); tc.drawImage(c.el, -s / 2, -s / 2, s, s); tc.restore();
      }
      tc.globalAlpha = 1;
      return false;
    }
    if (e < DEBUT_TROU) {
      if (e >= g.prochG) {                                  // la gravité change de sens toutes les 2 s
        const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(d => d[0] !== g.gx || d[1] !== g.gy);
        [g.gx, g.gy] = dirs[Math.floor(Math.random() * dirs.length)]; g.prochG = e + 2; flash(true);
      }
      for (const c of corps) {                              // tailles au hasard, ×0,3 à ×2,6, re-tirées toutes les ~1,2 s
        if (!c.prochT || e >= c.prochT) { c.gt = Math.random() < .5 ? .3 + Math.random() * .5 : 1.2 + Math.random() * 1.4; c.prochT = e + .6 + Math.random() * 1.2; }
        c.gs += (c.gt - c.gs) * Math.min(1, 5 * dt);
      }
      return false;
    }
    // trou noir : tout le monde est aspiré en spirale vers le centre, rétrécit et tourne comme une toupie
    if (!g.trou) { g.trou = true; turbo = 1; flash(true); tc.clearRect(0, 0, W, H); titre.classList.remove('vu'); soleil.classList.remove('vu'); g.troll.el.classList.remove('radieux'); }
    const p = Math.min(1, (e - DEBUT_TROU) / (DUREE_GOOFY - DEBUT_TROU)), cx = W / 2, cy = H / 2;
    for (const c of corps) {
      if (c.mange) continue;
      if (c.prise) { c.prise = null; c.el.classList.remove('tenu'); }
      let dx = c.x - cx, dy = c.y - cy, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
      d *= Math.exp(-(1.5 + 6 * p) * dt); th += (2 + 260 / (d + 30)) * dt;
      c.x = cx + d * Math.cos(th); c.y = cy + d * Math.sin(th); c.a += 900 * dt;
      c.gs = Math.min(c.gs, Math.max(.02, d / 260));
    }
    return true;
  }
  function dessinerTrou(t) {
    const p = Math.min(1, ((t - goofy.t0) / 1000 - DEBUT_TROU) / (DUREE_GOOFY - DEBUT_TROU)), R = 20 + 70 * p, cx = W / 2, cy = H / 2;
    const h = fc.createRadialGradient(cx, cy, R * .6, cx, cy, R * 2.6);
    h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(.25, `rgba(255,170,60,${.9})`); h.addColorStop(.45, 'rgba(180,60,255,.5)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    fc.fillStyle = h; fc.beginPath(); fc.arc(cx, cy, R * 2.6, 0, 7); fc.fill();
    fc.fillStyle = '#000'; fc.beginPath(); fc.arc(cx, cy, R, 0, 7); fc.fill();
  }
  function pas(t) {
    const dt = Math.min(.033, (t - avant) / 1000); avant = t; horloge += dt * 1000 * turbo;
    if (actif) {
      dessinerFond(horloge, dt * turbo);
      const trou = goofy && etapeGoofy(t, dt);
      if (!goofy) for (const c of corps) if (c.gs !== 1) c.gs = Math.abs(1 - c.gs) < .01 ? 1 : c.gs + (1 - c.gs) * Math.min(1, 6 * dt);
      if (trou) dessinerTrou(t);
      else for (let k = 0; k < turbo; k++) physique(dt);      // ×20 = 20 petits pas par image, pour garder des chocs propres
      for (const c of corps) {
        c.r = c.r0 * c.z * c.gs;
        if (!trou) contraindre(c);
        c.el.style.transform = `translate(${c.x - taille * c.f / 2}px, ${c.y - taille * c.f / 2}px) rotate(${c.a}deg) scale(${c.z * c.gs * (c.sx || 1)}, ${c.z * c.gs})`;
        c.el.style.opacity = c.prise ? 1 : (.78 + .22 * (c.z - .85) / .3).toFixed(3);   // plus loin = un peu plus sombre
        c.el.style.zIndex = c.prise ? 99 : Math.round(c.z * 50);
      }
    }
    if (actif) requestAnimationFrame(pas);                 // rapport affiché : plus rien ne tourne
  }

  function physique(dt) {
      for (const c of corps) {
        if (c.prise || c.mange) continue;
        const v = Math.hypot(c.vx, c.vy);
        const mode = goofy && goofy.mode;
        if (mode === 'disco') { c.vx += goofy.gx * 25 * dt; c.vy += goofy.gy * 25 * dt; }   // gravité folle (×20 de temps : ~10 000 px/s² à l'écran)
        else if (mode === 'sel' && c.extra) {                                                // les salières tombent puis rebondissent comme du pop-corn
          c.vy += 18 * dt;
          if ((c.y > H - c.r - 2 && c.vy > -5) || (c.y > H * .6 && Math.abs(c.vy) < 4)) { c.vy = -(30 + Math.random() * 30); c.vx += (Math.random() - .5) * 30; c.va = (Math.random() - .5) * 140; }
        }
        else if (mode === 'chasse' && c === goofy.troll) {                                   // le troll fonce sur la proie la plus proche
          let cible = null, dmin = 1e9;
          const now = performance.now();                                                     // il lâche la proie qu'il vient d'attraper
          for (const o of corps) { if (o === c || o.mange) continue; const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < dmin) { dmin = d; cible = o; } }
          if (cible) { c.vx += (cible.x - c.x) / dmin * 50 * dt; c.vy += (cible.y - c.y) / dmin * 50 * dt; }
          const vmax = now - goofy.t0 > 4500 ? 48 : 33;                                   // fringale après 4,5 s : il faut finir le buffet avant le titre
          const w = Math.hypot(c.vx, c.vy); if (w > vmax) { c.vx *= vmax / w; c.vy *= vmax / w; }   // un poil moins vite que les proies : la traque dure
        }
        else if (v > 45) { const f = Math.max(.2, 1 - .35 * dt); c.vx *= f; c.vy *= f; }      // freinage doux après un lancer
        else if (!calme && v < 15) { const f = 1 + .8 * dt; c.vx = (c.vx || 1) * f; c.vy = (c.vy || 1) * f; }  // dérive
        if (mode === 'chasse' && c !== goofy.troll) {                                      // les autres fuient quand il approche
          const T = goofy.troll, dx = c.x - T.x, dy = c.y - T.y, d = Math.hypot(dx, dy) || 1;
          if (d < 520) { const k = 20 + 50 * (1 - d / 520); c.vx += dx / d * k * dt; c.vy += dy / d * k * dt; }
          const m = 170;                                                                    // les murs repoussent : personne ne se laisse coincer
          if (c.x < m) c.vx += 70 * (1 - c.x / m) * dt; if (c.x > W - m) c.vx -= 70 * (1 - (W - c.x) / m) * dt;
          if (c.y < m) c.vy += 70 * (1 - c.y / m) * dt; if (c.y > H - m) c.vy -= 70 * (1 - (H - c.y) / m) * dt;
          const w = Math.hypot(c.vx, c.vy); if (w > 38) { c.vx *= 38 / w; c.vy *= 38 / w; }
        }
        // rotation lente : freinée au-delà de 12 °/s, jamais plus de 70 °/s
        c.va *= 1 - (Math.abs(c.va) > 12 ? 1.5 : .3) * dt; c.va = Math.max(-70, Math.min(70, c.va));
        if (!calme && Math.abs(c.va) < 3) c.va += (Math.random() - .5) * .5;
        if (mode === 'toupie') c.va = c.toupie;
        if (mode === 'chasse') {                            // la traque : tout le monde debout, tourné vers où il court
          c.va = 0; c.a = ((c.a + 180) % 360 + 360) % 360 - 180; c.a -= c.a * Math.min(1, 12 * dt);
          if (Math.abs(c.vx) > 2) c.sx = c.vx < 0 ? -1 : 1;
        }                                             // ~800 à 1 400 °/s à l'écran
        // le curseur qui passe tout près pousse le perso
        const dx = c.x - souris.x, dy = c.y - souris.y, d = Math.hypot(dx, dy), zone = c.r + 40;
        if (d < zone && d > 1 && performance.now() - souris.t < 80) {
          const vs = Math.min(1200, Math.hypot(souris.vx, souris.vy)), k = (1 - d / zone) * .012 * vs;
          c.vx += dx / d * k; c.vy += dy / d * k;
          c.va += Math.sign(dx * souris.vy - dy * souris.vx) * (1 - d / zone) * 1.5;
          const v2 = Math.hypot(c.vx, c.vy); if (v2 > 260) { c.vx *= 260 / v2; c.vy *= 260 / v2; }
        }
        c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
        if (!calme) { c.zp += c.zv * dt; c.z = 1 + .15 * Math.sin(c.zp); c.r = c.r0 * c.z * c.gs; }
      }
      // chocs entre persos (masses égales, un peu élastiques)
      for (let p = 0; p < corps.length; p++) for (let q = p + 1; q < corps.length; q++) {
        const A = corps[p], B = corps[q];
        if (A.mange || B.mange) continue;
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), min = A.r + B.r;
        if (d >= min || d < .01) continue;
        const nx = dx / d, ny = dy / d, chev = min - d;
        if (A.sel !== B.sel && !(goofy && goofy.mode === 'chasse')) {                  // le pot de sel : « bump », le perso touché part en flèche, le sel bouge à peine
          const s = A.sel ? 1 : -1, P = A.sel ? B : A, S = A.sel ? A : B;
          if (!P.prise) { P.x += s * nx * chev; P.y += s * ny * chev; } else if (!S.prise) { S.x -= s * nx * chev; S.y -= s * ny * chev; }
          const vn = (P.vx - S.vx) * nx * s + (P.vy - S.vy) * ny * s;     // vitesse d'éloignement le long du choc
          if (vn < 380 && !P.prise) {
            const k = 380 + Math.random() * 120 - vn;
            P.vx += s * nx * k; P.vy += s * ny * k; P.va += (Math.random() < .5 ? -1 : 1) * 45;
            S.vx -= s * nx * 25; S.vy -= s * ny * 25;
            P.el.classList.remove('bump'); void P.el.offsetWidth; P.el.classList.add('bump');
          }
          continue;
        }
        const pa = A.prise ? 0 : B.prise ? 1 : .5;
        A.x -= nx * chev * pa; A.y -= ny * chev * pa; B.x += nx * chev * (1 - pa); B.y += ny * chev * (1 - pa);
        const rel = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
        if (rel < 0) {
          if (goofy && goofy.mode === 'disco' && rel < -35) flash(false);   // gros choc en mode disco : flash + secousse
          if (goofy && goofy.mode === 'chasse' && (A === goofy.troll || B === goofy.troll)) {   // attrapé !
            const T = goofy.troll, V = A === T ? B : A, t = performance.now();
            if (!V.mange && t - goofy.t0 > 1200) {   // 1,2 s de répit au départ, le temps que tout le monde se disperse
                                       // attrapé : la proie est mangée, le troll grossit
              V.mange = t; V.prise = null; V.el.classList.remove('tenu'); T.repas = (T.repas || 0) + 1; T.vx *= .3; T.vy *= .3;
              flash(false); V.el.classList.remove('bump'); void V.el.offsetWidth; V.el.classList.add('bump');
            }
          }
          const j = -rel * (A.prise || B.prise ? 1.9 : .95);
          if (!A.prise) { A.vx -= nx * j * (B.prise ? 1 : .5); A.vy -= ny * j * (B.prise ? 1 : .5); A.va -= Math.min(15, j * .03); }
          if (!B.prise) { B.vx += nx * j * (A.prise ? 1 : .5); B.vy += ny * j * (A.prise ? 1 : .5); B.va += Math.min(15, j * .03); }
        }
      }
      for (const c of corps) contraindre(c);
  }

  addEventListener('pointermove', e => {
    const t = performance.now(), dt = Math.max(1, t - souris.t) / 1000;
    if (souris.t && dt < .1) { souris.vx = .6 * souris.vx + .4 * (e.clientX - souris.x) / dt; souris.vy = .6 * souris.vy + .4 * (e.clientY - souris.y) / dt; }
    else { souris.vx = souris.vy = 0; }
    souris.x = e.clientX; souris.y = e.clientY; souris.t = t;
  }, { passive: true });

  // attraper, balader, lancer
  function brancher(c) {
    c.el.addEventListener('pointerdown', e => {
      e.preventDefault(); c.el.setPointerCapture(e.pointerId); c.el.classList.add('tenu');
      c.prise = { dx: c.x - e.clientX, dy: c.y - e.clientY, vx: 0, vy: 0, t: performance.now(), hist: [] };
    });
    c.el.addEventListener('pointermove', e => {
      if (!c.prise) return;
      const t = performance.now(), dt = Math.max(1, t - c.prise.t) / 1000, nx = e.clientX + c.prise.dx, ny = e.clientY + c.prise.dy;
      c.prise.vx = .5 * c.prise.vx + .5 * (nx - c.x) / dt; c.prise.vy = .5 * c.prise.vy + .5 * (ny - c.y) / dt;
      c.prise.hist.push({ t, x: nx, y: ny }); while (c.prise.hist.length > 2 && t - c.prise.hist[0].t > 200) c.prise.hist.shift();
      c.x = nx; c.y = ny; c.prise.t = t; c.va = Math.max(-25, Math.min(25, c.prise.vx * .02));
    });
    const lacher = () => {
      if (!c.prise) return;
      // élan du geste : la vitesse la plus forte des ~150 dernières ms (un léger ralenti avant de lâcher ne l'annule pas) ;
      // nulle seulement si la souris était immobile depuis plus de 150 ms
      const t = performance.now(), h = c.prise.hist, cap = v => Math.max(-1600, Math.min(1600, v));
      let vx = 0, vy = 0;
      if (t - c.prise.t <= 150) for (let k = 1; k < h.length; k++) {
        if (t - h[k].t > 150) continue;
        const d = Math.max(8, h[k].t - h[k - 1].t) / 1000, ux = (h[k].x - h[k - 1].x) / d, uy = (h[k].y - h[k - 1].y) / d;
        if (Math.hypot(ux, uy) > Math.hypot(vx, vy)) { vx = ux; vy = uy; }
      }
      c.vx = cap(vx); c.vy = cap(vy);
      c.va = Math.max(-60, Math.min(60, c.vx * .04)); c.prise = null; c.el.classList.remove('tenu');
    };
    c.el.addEventListener('pointerup', lacher); c.el.addEventListener('pointercancel', lacher);
  }

  // ne laisse que le fond étoilé et les persos (Échap pour revenir)
  const bouton = boutons.querySelector('.bouton-jeu');
  let retour = null;
  function basculer(on) {
    document.body.classList.toggle('jeu', on);
    mesure();
    if (!on && retour) { retour(); retour = null; }
    if (on && !calme) for (const c of corps) {           // petite impulsion vers le centre pour qu'ils investissent l'écran
      const dx = W / 2 - c.x + (Math.random() - .5) * W * .5, dy = H / 2 - c.y + (Math.random() - .5) * H * .5, d = Math.hypot(dx, dy) || 1, v = 120 + Math.random() * 80;
      c.vx = dx / d * v; c.vy = dy / d * v;
    }
  }
  // goofy mode : 10 s de fond seul avec tout le monde en accéléré ×20, puis retour à la normale
  const boutonGoofy = boutons.querySelector('.bouton-goofy');
  let finGoofy = null, dernierMode = '';
  // un mode tiré au hasard à chaque clic (jamais deux fois le même d'affilée), tous finissent dans le trou noir
  const MODES = { disco: 'Disco', toupie: 'Toupies', chasse: 'La traque', sel: 'Pluie de sel' };
  function ajouterSel() {
    const modele = corps.find(c => c.sel && !c.extra); if (!modele) return;
    const el = modele.el.cloneNode(); el.classList.add('pluie'); el.classList.remove('bump'); couche.append(el);
    const c = { el, i: corps.length, sel: true, extra: true, f: .6, x: taille + Math.random() * (W - 2 * taille), y: 0, vx: (Math.random() - .5) * 20, vy: 30 + Math.random() * 20,
      a: Math.random() * 360, va: (Math.random() - .5) * 60, prise: null, zp: 0, zv: 0, z: 1, gs: .7, gt: .7 };
    c.r0 = c.r = taille * c.f * .4; c.y = c.r; el.style.width = el.style.height = taille * c.f + 'px';
    corps.push(c);
  }
  function arreterGoofy() {
    if (!finGoofy) return;
    clearInterval(finGoofy); finGoofy = null; turbo = 1; goofy = null; flash(true); tc.clearRect(0, 0, W, H);
    for (let k = corps.length - 1; k >= 0; k--) if (corps[k].extra) { corps[k].el.remove(); corps.splice(k, 1); }
    document.body.classList.remove('goofy', ...Object.keys(MODES).map(m => 'goofy-' + m)); boutonGoofy.textContent = 'Goofy mode'; boutonGoofy.setAttribute('aria-pressed', false);
    for (const c of corps) { c.gs = .05; c.gt = 1; c.prochT = 0; c.prise = null; c.va = (Math.random() - .5) * 20; c.sx = 1; c.mange = 0; c.repas = 0; c.el.style.visibility = ''; }
    titre.classList.remove('vu'); soleil.classList.remove('vu'); for (const c of corps) c.el.classList.remove('radieux');   // ils ressortent du trou noir à leur place de départ
    pret = false;
    basculer(false);                                   // fin du goofy : retour direct au rapport (Paul)
    document.body.classList.remove('retour'); void document.body.offsetWidth; document.body.classList.add('retour');
  }
  boutonGoofy.addEventListener('click', () => {
    if (finGoofy) return arreterGoofy();
    const choix = Object.keys(MODES).filter(m => m !== dernierMode), mode = dernierMode = choix[Math.floor(Math.random() * choix.length)];
    turbo = 20; goofy = { t0: performance.now(), mode, gx: 0, gy: 0, prochG: 0, prochSel: 0, trou: false,
      troll: corps.find(c => !c.sel) };                    // le 1er perso est le troll de la semaine (ordre du classement)
    if (mode === 'toupie') for (const c of corps) c.toupie = (Math.random() < .5 ? -1 : 1) * (40 + Math.random() * 30);
    document.body.classList.add('goofy', 'goofy-' + mode); boutonGoofy.setAttribute('aria-pressed', true);
    let reste = DUREE_GOOFY; boutonGoofy.textContent = MODES[mode] + ' ' + reste;
    finGoofy = setInterval(() => { if (--reste <= 0) arreterGoofy(); else boutonGoofy.textContent = MODES[mode] + ' ' + reste; }, 1000);
  });
  bouton.addEventListener('click', () => { if (finGoofy) arreterGoofy(); else basculer(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && actif) { if (finGoofy) arreterGoofy(); else basculer(false); } });
  addEventListener('resize', () => { if (actif) mesure(); });

  // liste : [{ nom, src }], le troll de la semaine en premier ; sel : image de la salière ; fini : appelé au retour du rapport
  function ouvrir(liste, sel, fini) {
    for (const c of corps) c.el.remove();
    corps.length = 0; pret = false; retour = fini;
    [...liste, { nom: 'Le pot de sel', src: sel, sel: true }].forEach((p, i) => {
      const el = document.createElement('img'); el.className = 'perso' + (p.sel ? ' sel' : ''); el.draggable = false; el.alt = ''; el.title = p.nom; el.src = p.src;
      couche.insertBefore(el, eclair); const c = nouveau(el, i); corps.push(c); brancher(c);
    });
    basculer(true); avant = performance.now(); requestAnimationFrame(pas); boutonGoofy.focus({ preventScroll: true });
  }
  return { ouvrir };
})();
