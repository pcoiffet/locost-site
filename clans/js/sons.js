// Les sons (tous CC0, voir CREDITS.md) : ambiance en boucle et bruits placés dans l'espace autour du joueur.
const FICHIERS = ["feu", "vent", "grillons", "nappe", "corbeau1", "corbeau2", "corbeaux", "ailes", "tonnerre", "souffle", "respiration", "sursaut", "craquement", "coeur", "choc", "hurlement", "pluie"];
const BOUCLES = { feu: 0.55, vent: 0.24, grillons: 0.05, nappe: 0.16, pluie: 0.5 };
const DEPART = { pluie: 0 };        // la pluie attend l'orage

export function creerSons() {
  let ctx = null, maitre = null, volume = 0.4;
  try { const v = parseFloat(localStorage.getItem("cl-volume")); if (v >= 0 && v <= 1) volume = v; } catch {}
  const gain = () => volume * volume * 1.2;       // l'oreille entend en logarithme : le carré rend le curseur régulier
  const sons = {}, boucles = {}, voulu = {}, enPlus = [];
  const chargerUn = async (n, url) => { try { sons[n] = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); } catch {} };

  async function demarrer() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A(); maitre = ctx.createGain(); maitre.gain.value = gain();
    const comp = ctx.createDynamicsCompressor(); maitre.connect(comp); comp.connect(ctx.destination);
    await Promise.all(FICHIERS.map(async n => {
      try { sons[n] = await ctx.decodeAudioData(await (await fetch(`/clans/sons/${n}.mp3?v=1`)).arrayBuffer()); } catch { return; }
      if (!(n in BOUCLES)) return;
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sons[n]; s.loop = true;
      s.loopStart = 0.08; s.loopEnd = sons[n].duration - 0.08;
      g.gain.value = 0; g.gain.setTargetAtTime(BOUCLES[n] * (voulu[n] ?? DEPART[n] ?? 1), ctx.currentTime, 1);
      s.connect(g); g.connect(maitre); s.start(0, Math.random() * 2); boucles[n] = g;
    }));
    await Promise.all(enPlus.map(([n, url]) => chargerUn(n, url)));
  }
  for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, demarrer, { passive: true });

  return {
    get volume() { return volume; },
    // Sons d'un autre jeu posé sur la même scène : chargés au premier geste, comme les autres.
    charger(liste) { for (const x of liste) { enPlus.push(x); if (ctx) chargerUn(...x); } },
    get contexte() { return ctx && { ctx, sortie: maitre }; },
    regler(v) { volume = v; try { localStorage.setItem("cl-volume", String(v)); } catch {} if (maitre) maitre.gain.setTargetAtTime(gain(), ctx.currentTime, 0.05); },
    // k : multiplicateur de la boucle (1 = normal).
    boucle(n, k, duree = 1) { voulu[n] = k; if (boucles[n]) boucles[n].gain.setTargetAtTime(BOUCLES[n] * k, ctx.currentTime, duree / 3); },
    jouer(n, { pos, vol = 1, vitesse = 1, delai = 0 } = {}) {
      if (!ctx || !sons[n] || document.hidden) return;
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sons[n]; s.playbackRate.value = vitesse; g.gain.value = vol; s.connect(g);
      if (pos) { const p = ctx.createPanner(); p.panningModel = "HRTF"; p.refDistance = 5; p.rolloffFactor = 0.7; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; g.connect(p); p.connect(maitre); } else g.connect(maitre);
      s.start(ctx.currentTime + delai);
    },
    // Crépitement synthétique : une rafale de claquements secs dans un souffle qui retombe.
    crepiter(vol = 1, pos) {
      if (!ctx || document.hidden) return;
      const d = 0.9, b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), x = b.getChannelData(0), n = x.length;
      for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * 0.16 * Math.exp(-i / n * 5);
      for (let c = 0; c < 26; c++) { const a = Math.floor(Math.pow(Math.random(), 1.7) * n * 0.9), f = 0.25 + Math.random() * 0.6, l = 60 + Math.random() * 240; for (let i = 0; i < l * 5 && a + i < n; i++) x[a + i] += (Math.random() * 2 - 1) * f * Math.exp(-i / l); }
      const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createBiquadFilter(); s.buffer = b; g.gain.value = vol * 0.5; p.type = "bandpass"; p.frequency.value = 2100; p.Q.value = 0.5; s.connect(p); p.connect(g);
      if (pos) { const q = ctx.createStereoPanner(); q.pan.value = Math.max(-0.8, Math.min(0.8, pos)); g.connect(q); q.connect(maitre); } else g.connect(maitre);
      s.start();
    },
    // Cloche de cimetière : des partiels légèrement faux, comme sur une vraie cloche fêlée ; les graves traînent.
    cloche(pos, vol = 1) {
      if (!ctx || document.hidden) return;
      const d = 5, f0 = 233, b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), x = b.getChannelData(0);
      for (const [r, a, k] of [[0.5, 0.5, 0.7], [1, 0.7, 0.9], [1.19, 0.55, 1.2], [1.51, 0.35, 1.5], [2, 0.6, 1.4], [2.53, 0.25, 2.4], [2.67, 0.22, 2.7], [3.01, 0.25, 3], [4.17, 0.18, 4.5], [5.44, 0.1, 7]])
        for (const e of [-0.6, 0.7]) { const w = 2 * Math.PI * (f0 * r + e); for (let i = 0; i < x.length; i++) { const t = i / ctx.sampleRate; x[i] += Math.sin(w * t) * a * 0.12 * Math.exp(-t * k); } }
      for (let i = 0; i < 900; i++) x[i] += (Math.random() * 2 - 1) * 0.25 * Math.exp(-i / 160);
      for (let i = 0; i < 40; i++) x[i] *= i / 40;
      for (const [delai, v] of [[0, 1], [0.62, 0.75], [1.24, 0.5]]) {
        if (pos) { this.source(b, pos, vol * v * 1.6, 1, delai); continue; }
        const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = vol * v; s.connect(g); g.connect(maitre); s.start(ctx.currentTime + delai);
      }
    },
    // Os qui claquent : des chocs courts et creux, à intervalles réguliers.
    claquer(pos, coups = 6, ecart = 0.357, vol = 1) {
      if (!ctx || document.hidden) return;
      const d = 0.07, b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), x = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) { const t = i / ctx.sampleRate; x[i] = (Math.sin(t * 6283 * 0.92) * 0.6 + Math.sin(t * 6283 * 1.73) * 0.35 + (Math.random() * 2 - 1) * 0.5) * Math.exp(-t * 85); }
      for (let c = 0; c < coups; c++) this.source(b, pos, vol * (0.7 + Math.random() * 0.3), 0.9 + Math.random() * 0.2, 0.35 + c * ecart);
    },
    source(tampon, pos, vol, vitesse, delai) {
      const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createPanner(); s.buffer = tampon; s.playbackRate.value = vitesse; g.gain.value = vol;
      p.panningModel = "HRTF"; p.refDistance = 5; p.rolloffFactor = 0.7; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
      s.connect(g); g.connect(p); p.connect(maitre); s.start(ctx.currentTime + delai);
    },
    // Murmure sans mots : du souffle passé dans des formants qui bougent, d'une oreille à l'autre.
    murmurer(vol = 1) {
      if (!ctx || document.hidden) return;
      const d = 3.8, t0 = ctx.currentTime + 0.4, b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate), x = b.getChannelData(0);
      for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(), env = ctx.createGain(), pan = ctx.createStereoPanner(), c = Math.random() < 0.5 ? -1 : 1; s.buffer = b;
      const voyelles = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870]], F = [0, 1, 2].map(k => { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "bandpass"; f.Q.value = k === 2 ? 1.2 : 7; f.frequency.value = k === 2 ? 5200 : 700; g.gain.value = [1.5, 1.1, 0.16][k]; s.connect(f); f.connect(g); g.connect(env); return f; });
      env.gain.setValueAtTime(0, t0);
      for (let t = 0; t < d - 0.5;) {
        const l = 0.11 + Math.random() * 0.13, v = voyelles[Math.floor(Math.random() * voyelles.length)], pause = Math.random() < 0.18 ? 0.22 : 0;
        F[0].frequency.linearRampToValueAtTime(v[0], t0 + t + l * 0.5); F[1].frequency.linearRampToValueAtTime(v[1], t0 + t + l * 0.5);
        env.gain.linearRampToValueAtTime(vol * (0.6 + Math.random() * 0.5), t0 + t + l * 0.35); env.gain.linearRampToValueAtTime(vol * 0.06, t0 + t + l);
        t += l + pause;
      }
      env.gain.linearRampToValueAtTime(0, t0 + d - 0.1);
      pan.pan.setValueAtTime(c * 0.95, t0); pan.pan.linearRampToValueAtTime(c * 0.7, t0 + d * 0.45); pan.pan.linearRampToValueAtTime(-c * 0.95, t0 + d);
      env.connect(pan); pan.connect(maitre); s.start(t0);
    },
    ecouter(cam) {
      const l = ctx?.listener; if (!l || !l.positionX) return;
      const e = cam.matrixWorld.elements, t = ctx.currentTime;
      l.positionX.setValueAtTime(e[12], t); l.positionY.setValueAtTime(e[13], t); l.positionZ.setValueAtTime(e[14], t);
      l.forwardX.setValueAtTime(-e[8], t); l.forwardY.setValueAtTime(-e[9], t); l.forwardZ.setValueAtTime(-e[10], t);
    },
  };
}
