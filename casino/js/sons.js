// Tous les sons de La Saline : quelques fichiers, et beaucoup de petits bruits fabriqués sur place. Un seul volume pour tout.
const FICHIERS = { pas1: "/casino/sons/pas1.mp3?v=1", pas2: "/casino/sons/pas2.mp3?v=1", pas3: "/casino/sons/pas3.mp3?v=1", pas4: "/casino/sons/pas4.mp3?v=1", jetons: "/casino/sons/jetons.mp3?v=1", toux: "/loup-garou/sons/toux.mp3?v=1", feu: "/clans/sons/feu.mp3?v=1", bouchon: "/loup-garou/sons/bouchon.mp3?v=1", bulles: "/loup-garou/sons/bulles.mp3?v=1" };
const CLE = "saline-volume", garde = parseFloat(localStorage.getItem(CLE));

export function creerSons() {
  let a = null, maitre = null, bruit = null, volume = Number.isFinite(garde) ? Math.max(0, Math.min(1, garde)) : 0.7; const tampons = {}, boucles = {}, oreille = { x: 0, z: 0 };
  async function ouvrir() {
    if (a) { if (a.state !== "running") a.resume().catch(() => {}); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    a = new C(); maitre = a.createGain(); maitre.gain.value = volume ** 1.6; const c = a.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; maitre.connect(c).connect(a.destination);
    bruit = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    await Promise.all(Object.entries(FICHIERS).map(async ([n, u]) => { try { tampons[n] = await a.decodeAudioData(await (await fetch(u)).arrayBuffer()); } catch {} }));
  }
  const pret = (vol) => a && a.state === "running" && vol > 0.008;
  // Un souffle filtré qui glisse de f0 à f1 : cartes, sel, eau, gaz, tout y passe.
  function souffle(vol, { duree = 0.2, type = "bandpass", f0 = 1500, f1 = f0, q = 1, attaque = 0.008, quand = 0 } = {}) {
    const t = a.currentTime + quand, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = bruit; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + duree);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attaque); g.gain.exponentialRampToValueAtTime(0.0008, t + duree); s.connect(f).connect(g).connect(maitre); s.start(t, Math.random()); s.stop(t + duree + 0.02);
  }
  function note(vol, f0, { duree = 0.3, forme = "triangle", f1 = f0, quand = 0, attaque = 0.006 } = {}) {
    const t = a.currentTime + quand, o = a.createOscillator(), g = a.createGain(); o.type = forme; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attaque); g.gain.exponentialRampToValueAtTime(0.0006, t + duree); o.connect(g).connect(maitre); o.start(t); o.stop(t + duree + 0.02);
  }
  const midi = (n) => 440 * 2 ** ((n - 69) / 12), arpege = (v, notes, pas, o = {}) => notes.forEach((n, i) => note(v, midi(n), { duree: 0.5, quand: i * pas, ...o }));
  const FABRIQUE = {
    carte: (v) => { souffle(v * 0.9, { duree: 0.09, f0: 2600, f1: 900, q: 0.8 }); souffle(v * 0.5, { duree: 0.03, f0: 700, quand: 0.06 }); },
    bille: (v) => souffle(v * 1.6, { duree: 0.018, f0: 2600 + Math.random() * 900, q: 2, attaque: 0.001 }),
    levier: (v) => { for (let i = 0; i < 5; i++) souffle(v, { duree: 0.02, f0: 1900 - i * 160, q: 3, attaque: 0.001, quand: i * 0.045 }); note(v, 130, { f1: 55, duree: 0.2, forme: "sine", quand: 0.25 }); },
    rouleau: (v) => { note(v, 170, { f1: 70, duree: 0.13, forme: "sine" }); souffle(v * 0.7, { duree: 0.03, f0: 1500, q: 2, attaque: 0.001 }); },
    cran: (v) => souffle(v, { duree: 0.012, f0: 3300, q: 3, attaque: 0.001 }),
    petitgain: (v) => arpege(v * 0.5, [76, 80, 83, 88], 0.07), gain: (v) => arpege(v * 0.5, [64, 68, 71, 76, 80, 83, 88, 92], 0.075),
    jackpot: (v) => { for (let k = 0; k < 4; k++) [64, 71, 76, 80, 83, 88].forEach((n, i) => note(v * 0.45, midi(n + (k % 2) * 2), { duree: 0.6, quand: k * 0.42 + i * 0.065 })); for (let i = 0; i < 26; i++) souffle(v * 0.35, { duree: 0.05, f0: 3500 + Math.random() * 2500, q: 5, quand: 0.4 + i * 0.075 }); },
    perdu: (v) => arpege(v * 0.4, [62, 61, 60, 59], 0.17, { forme: "sawtooth", duree: 0.22 }),
    sel: (v) => souffle(v * 0.7, { duree: 0.55, type: "highpass", f0: 3800, f1: 6500, attaque: 0.04 }), plouf: (v) => { note(v * 0.8, 320, { f1: 950, duree: 0.13, forme: "sine" }); note(v * 0.5, 520, { f1: 1300, duree: 0.1, forme: "sine", quand: 0.11 }); },
    pleurs: (v) => { for (let i = 0; i < 4; i++) note(v * 0.35, 620 - i * 45, { f1: 430 - i * 40, duree: 0.24, forme: "triangle", quand: i * 0.27, attaque: 0.05 }); },
    verre: (v) => { note(v * 0.4, 2300, { duree: 0.5, forme: "sine" }); note(v * 0.25, 3700, { duree: 0.35, forme: "sine" }); }, glouglou: (v) => { for (let i = 0; i < 5; i++) note(v * 0.4, 210 + i * 35, { f1: 330 + i * 45, duree: 0.09, forme: "sine", quand: i * 0.13 }); },
    splat: (v) => { souffle(v, { duree: 0.2, f0: 700, f1: 180, q: 0.7, attaque: 0.002 }); note(v * 0.6, 150, { f1: 50, duree: 0.14, forme: "sine" }); }, oeuf: (v) => { souffle(v * 0.8, { duree: 0.05, f0: 3200, q: 1.5, attaque: 0.001 }); souffle(v * 0.6, { duree: 0.22, f0: 600, f1: 200, quand: 0.04 }); },
    popcorn: (v) => { for (let i = 0; i < 9; i++) souffle(v * 0.7, { duree: 0.025, f0: 900 + Math.random() * 1200, q: 2, attaque: 0.001, quand: Math.random() * 0.8 }); },
    robinet: (v) => souffle(v * 0.5, { duree: 2.2, f0: 2400, f1: 2100, q: 0.5, attaque: 0.15 }), seche: (v) => { souffle(v * 0.8, { duree: 2.6, f0: 900, f1: 1150, q: 0.6, attaque: 0.2 }); note(v * 0.16, 90, { f1: 170, duree: 2.6, forme: "sawtooth", attaque: 0.4 }); },
    bombe: (v) => { for (let i = 0; i < 3; i++) souffle(v * 0.5, { duree: 0.3, type: "highpass", f0: 5200, attaque: 0.03, quand: i * 0.36 }); }, chasse: (v) => { souffle(v, { duree: 1.6, f0: 500, f1: 1500, q: 0.9, attaque: 0.25 }); souffle(v * 0.9, { duree: 3, f0: 1200, f1: 180, q: 1.1, attaque: 0.6, quand: 0.7 }); },
    groin: (v) => { for (let i = 0; i < 2; i++) { note(v * 0.55, 92 + i * 14, { f1: 66, duree: 0.2, forme: "sawtooth", quand: i * 0.24 }); souffle(v * 0.6, { duree: 0.2, f0: 420, f1: 260, q: 3, quand: i * 0.24 }); } },
    ping: (v) => { note(v * 0.45, 660, { duree: 0.16, forme: "sine" }); note(v * 0.4, 990, { duree: 0.3, forme: "sine", quand: 0.09 }); }, pop: (v) => note(v * 0.5, 300, { f1: 720, duree: 0.09, forme: "sine" }), rails: (v) => { for (let i = 0; i < 14; i++) { souffle(v * 0.5, { duree: 0.05, f0: 500, q: 2, quand: i * 0.16 }); note(v * 0.2, 1900 + (i % 2) * 260, { duree: 0.05, quand: i * 0.16 }); } },
    tampon: (v) => { note(v, 120, { f1: 48, duree: 0.13, forme: "sine" }); souffle(v * 0.6, { duree: 0.05, f0: 900, attaque: 0.001 }); }, secret: (v) => arpege(v * 0.4, [69, 73, 76, 81, 85, 88], 0.11, { forme: "sine", duree: 0.9 }), ggwp: (v) => { arpege(v * 0.4, [60, 64, 67, 72, 76, 79, 84], 0.09, { duree: 1.1 }); arpege(v * 0.3, [48, 55, 60], 0.09, { duree: 1.6, forme: "sine" }); },
    buches: (v) => { for (let i = 0; i < 8; i++) souffle(v, { duree: 0.03 + Math.random() * 0.04, f0: 700 + Math.random() * 1700, q: 1.6, attaque: 0.001, quand: i * 0.07 + Math.random() * 0.05 }); }, saut: (v) => note(v * 0.3, 240, { f1: 520, duree: 0.16, forme: "sine" }), klaxon: (v) => { for (const f of [311, 392]) note(v * 0.25, f, { duree: 0.5, forme: "square", attaque: 0.02 }); },
  };
  return {
    ouvrir, note: (v, n, o) => pret(v) && note(v, midi(n), o), souffle: (v, o) => pret(v) && souffle(v, o), get ctx() { return a; }, get sortie() { return maitre; }, oreille,
    jouer(n, vol) { if (!pret(vol)) return; if (FABRIQUE[n]) return FABRIQUE[n](vol); if (!tampons[n]) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = tampons[n]; s.playbackRate.value = 0.92 + Math.random() * 0.16; g.gain.value = vol; s.connect(g).connect(maitre); s.start(); },
    // Le même son, posé quelque part : il faiblit avec la distance.
    ici(n, x, z, vol) { this.jouer(n, vol / (1 + Math.hypot(x - oreille.x, z - oreille.z) ** 2 * 0.035)); },
    // Un fond qui tourne en boucle (le feu) : on ne règle que sa force.
    fond(n, vol) { if (!a || !tampons[n]) return; if (!boucles[n]) { if (vol < 0.01) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = tampons[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(maitre); s.start(); boucles[n] = g; } boucles[n].gain.value = vol; },
    get volume() { return volume; }, set volume(v) { volume = Math.max(0, Math.min(1, v)); try { localStorage.setItem(CLE, volume); } catch {} if (maitre) maitre.gain.setTargetAtTime(volume ** 1.6, a.currentTime, 0.05); },
  };
}
