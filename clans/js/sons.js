// Les sons (tous CC0, voir CREDITS.md) : ambiance en boucle et bruits placés dans l'espace autour du joueur.
const FICHIERS = ["feu", "vent", "grillons", "nappe", "corbeau1", "corbeau2", "corbeaux", "ailes", "tonnerre", "souffle", "respiration", "sursaut", "craquement", "coeur", "choc", "hurlement"];
const BOUCLES = { feu: 0.75, vent: 0.24, grillons: 0.05, nappe: 0.16 };

export function creerSons() {
  let ctx = null, maitre = null, muet = false;
  try { muet = localStorage.getItem("cl-muet") === "1"; } catch {}
  const sons = {}, boucles = {};

  async function demarrer() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ctx = new A(); maitre = ctx.createGain(); maitre.gain.value = muet ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor(); maitre.connect(comp); comp.connect(ctx.destination);
    await Promise.all(FICHIERS.map(async n => {
      try { sons[n] = await ctx.decodeAudioData(await (await fetch(`/clans/sons/${n}.mp3?v=1`)).arrayBuffer()); } catch { return; }
      if (!(n in BOUCLES)) return;
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sons[n]; s.loop = true;
      s.loopStart = 0.08; s.loopEnd = sons[n].duration - 0.08;
      g.gain.value = 0; g.gain.linearRampToValueAtTime(BOUCLES[n], ctx.currentTime + 3);
      s.connect(g); g.connect(maitre); s.start(0, Math.random() * 2); boucles[n] = g;
    }));
  }
  for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, demarrer, { passive: true });

  return {
    get muet() { return muet; },
    basculer() { muet = !muet; try { localStorage.setItem("cl-muet", muet ? "1" : "0"); } catch {} if (maitre) maitre.gain.setTargetAtTime(muet ? 0 : 0.9, ctx.currentTime, 0.1); return muet; },
    // k : multiplicateur de la boucle (1 = normal).
    boucle(n, k, duree = 1) { if (boucles[n]) boucles[n].gain.setTargetAtTime(BOUCLES[n] * k, ctx.currentTime, duree / 3); },
    jouer(n, { pos, vol = 1, vitesse = 1, delai = 0 } = {}) {
      if (!ctx || !sons[n] || document.hidden) return;
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sons[n]; s.playbackRate.value = vitesse; g.gain.value = vol; s.connect(g);
      if (pos) { const p = ctx.createPanner(); p.panningModel = "HRTF"; p.refDistance = 5; p.rolloffFactor = 0.7; p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; g.connect(p); p.connect(maitre); } else g.connect(maitre);
      s.start(ctx.currentTime + delai);
    },
    ecouter(cam) {
      const l = ctx?.listener; if (!l || !l.positionX) return;
      const e = cam.matrixWorld.elements, t = ctx.currentTime;
      l.positionX.setValueAtTime(e[12], t); l.positionY.setValueAtTime(e[13], t); l.positionZ.setValueAtTime(e[14], t);
      l.forwardX.setValueAtTime(-e[8], t); l.forwardY.setValueAtTime(-e[9], t); l.forwardZ.setValueAtTime(-e[10], t);
    },
  };
}
