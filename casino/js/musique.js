// La musique de la maison, jouée note à note : aucun fichier. Calée sur l'heure du serveur, donc au même endroit du morceau chez tout le monde.
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
export const DISQUES = ["Salsa du sel", "Techno Locost", "Blues du tilt", "Platines coupées"];
// Accords (graves à aigus), une mesure chacun ; pas = doubles croches.
const MORCEAUX = [
  { bpm: 112, swing: 0.16, accords: [[50, 65, 69, 72, 76], [55, 65, 69, 71, 76], [48, 64, 67, 71, 74], [45, 61, 64, 67, 71], [50, 65, 69, 72, 76], [55, 65, 69, 71, 76], [48, 64, 67, 71, 74], [48, 64, 67, 71, 74]],
    jouer(s, m, t, a, i) { const [b, ...h] = a; if (m % 4 === 0) s.basse(t, b - 12 + [0, 7, 4, 9][m / 4], 0.34, 0.24); if ([3, 6, 11, 14].includes(m)) h.forEach((n, k) => s.piano(t + k * 0.008, n, 0.055, m % 2 ? 0.28 : 0.5)); if (m % 4 === 2 || m % 8 === 7) s.charley(t, 0.035); if (m === 4 || m === 12) s.balai(t, 0.05); if ([0, 6, 10].includes(m)) s.conga(t, m === 6 ? 210 : 165, 0.09); if (i % 4 === 3 && m % 2 === 0) s.piano(t, h[(m / 2) % 4] + 12, 0.05, 0.3); } },
  { bpm: 130, swing: 0, accords: [[41, 65, 68, 72], [41, 65, 68, 72], [44, 63, 68, 72], [39, 63, 67, 70]],
    jouer(s, m, t, a, i) { const [b, ...h] = a; if (m % 4 === 0) s.kick(t, 0.42); if (m % 4 === 2) s.charley(t, 0.07); if (m % 2) s.charley(t, 0.022); if (m === 4 || m === 12) s.balai(t, 0.12); const f = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0][m]; if (f) s.acide(t, b - 12 + ([3, 11, 14].includes(m) ? 12 : 0), 0.12, 280 + 900 * (0.5 + 0.5 * Math.sin(i * 0.39 + m * 0.2))); if (i % 8 > 3 && [0, 3, 6, 10].includes(m)) h.forEach((n) => s.nappe(t, n, 0.035, 0.16)); if (i % 16 > 7 && m % 4 === 2) s.piano(t, h[(m >> 2) % 3] + 12, 0.045, 0.2); } },
  { bpm: 76, swing: 0.3, accords: [[45, 57, 61, 64, 67], [50, 57, 60, 66], [45, 57, 61, 64, 67], [45, 57, 61, 64, 67], [50, 57, 60, 66], [50, 57, 60, 66], [45, 57, 61, 64, 67], [45, 57, 61, 64], [52, 56, 62, 64], [50, 57, 60, 66], [45, 57, 61, 64, 67], [52, 56, 62, 64]],
    jouer(s, m, t, a, i) { const [b, ...h] = a, solo = [69, 72, 74, 75, 76, 79, 81]; if (m % 4 === 0) s.basse(t, b - 12 + [0, 4, 7, 9][m / 4], 0.36, 0.5); if (m === 0 || m === 7) h.forEach((n, k) => s.piano(t + k * 0.012, n, 0.05, 0.9)); if (m % 4 === 0 || m % 4 === 3) s.charley(t, 0.028); if (m === 4 || m === 12) s.balai(t, 0.06); const g = Math.sin(i * 7.3 + m * 3.1); if (i % 2 && m % 2 === 0 && g > -0.1) s.piano(t, solo[Math.floor((g + 1) * 3.4) % 7], 0.075, 0.45); } },
];

export function creerMusique({ sons, heure }) {
  let filtre = null, gain = null, disque = 0, dernier = -1, vol = 0, cut = 18000; const bruits = {};
  const env = (g, t, v, d, a = 0.004) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0005, t + d); };
  const osc = (t, f, v, d, forme, a, f1) => { const c = sons.ctx, o = c.createOscillator(), g = c.createGain(); o.type = forme; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.7); env(g, t, v, d, a); o.connect(g).connect(filtre); o.start(t); o.stop(t + d + 0.02); return o; };
  const souffle = (t, v, d, type, f) => { const c = sons.ctx; bruits.b ??= (() => { const b = c.createBuffer(1, c.sampleRate, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; return b; })(); const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = bruits.b; q.type = type; q.frequency.value = f; env(g, t, v, d, 0.002); s.connect(q).connect(g).connect(filtre); s.start(t, Math.random() * 0.8); s.stop(t + d + 0.02); };
  const S = {
    basse: (t, n, v, d) => { osc(t, midi(n), v, d, "triangle", 0.008); osc(t, midi(n), v * 0.35, d * 0.7, "sine", 0.008); }, piano: (t, n, v, d) => { osc(t, midi(n), v, d, "triangle"); osc(t, midi(n) * 2.003, v * 0.35, d * 0.6, "sine"); osc(t, midi(n) * 4, v * 0.12, d * 0.25, "sine"); },
    nappe: (t, n, v, d) => { osc(t, midi(n), v, d, "sawtooth", 0.01); osc(t, midi(n) * 1.007, v, d, "sawtooth", 0.01); }, kick: (t, v) => osc(t, 150, v, 0.26, "sine", 0.002, 42), conga: (t, f, v) => osc(t, f, v, 0.17, "sine", 0.002, f * 0.8), charley: (t, v) => souffle(t, v, 0.045, "highpass", 7500), balai: (t, v) => souffle(t, v, 0.16, "bandpass", 2300),
    acide: (t, n, v, f) => { const c = sons.ctx, o = c.createOscillator(), q = c.createBiquadFilter(), g = c.createGain(); o.type = "sawtooth"; o.frequency.value = midi(n); q.type = "lowpass"; q.Q.value = 9; q.frequency.setValueAtTime(f * 2.6, t); q.frequency.exponentialRampToValueAtTime(f, t + 0.11); env(g, t, v, 0.16); o.connect(q).connect(g).connect(filtre); o.start(t); o.stop(t + 0.18); },
  };
  return {
    get disque() { return disque; }, set disque(n) { disque = n; dernier = -1; }, get bpm() { return MORCEAUX[disque]?.bpm || 0; },
    // Où l'on est dans le morceau, en temps : sert à faire bouger le décor en rythme.
    battement: () => (MORCEAUX[disque] ? (heure() / 60000 * MORCEAUX[disque].bpm) % 1 : 0),
    // v : force voulue ; f : coupure du filtre, basse quand on écoute depuis une autre salle.
    regler(v, f) { vol = v; cut = f; },
    tour() {
      const c = sons.ctx, m = MORCEAUX[disque]; if (!c || c.state !== "running") return; if (!gain) { filtre = c.createBiquadFilter(); filtre.type = "lowpass"; gain = c.createGain(); gain.gain.value = 0; filtre.connect(gain).connect(sons.sortie); }
      gain.gain.setTargetAtTime(m ? vol : 0, c.currentTime, 0.25); filtre.frequency.setTargetAtTime(cut, c.currentTime, 0.2); if (!m || (vol < 0.01 && gain.gain.value < 0.01)) { dernier = -1; return; }
      const pas = 15000 / m.bpm, h = heure(), fin = Math.floor((h + 260) / pas); if (dernier < 0 || fin - dernier > 8) dernier = Math.floor(h / pas);
      while (dernier < fin) { dernier++; const k = dernier % 16, mes = Math.floor(dernier / 16), t = c.currentTime + (dernier * pas - h) / 1000 + (k % 2 ? m.swing * pas / 1000 : 0); if (t > c.currentTime) m.jouer(S, k, t, m.accords[mes % m.accords.length], mes); }
    },
  };
}
