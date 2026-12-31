// Bibliothèque de sons du loup-garou : un événement du jeu -> une ou plusieurs variantes tirées au hasard.
// Une variante est une liste de couches jouées ensemble : { s: fichier, vol, vitesse (nombre ou [min, max]), delai, ou: "loin" | "moi" | "lui" }.
// "loin" = quelque part dans la forêt, "lui" = à la place du joueur concerné, "moi" (défaut) = dans la tête.
// Un nouveau rôle ajoute ses fichiers à FICHIERS et ses lignes au CATALOGUE, sans toucher au reste.
// Fichiers : sons CC0 d'OpenGameArt (voir clans/CREDITS.md), plus ceux du jeu des clans (feu, souffle, coeur, hurlement...).

const FICHIERS = ["grogne1", "grogne2", "grogne3", "grogne4", "attaque1", "attaque2", "attaque3", "loup", "bulles", "bulle1", "bulle2", "bouchon",
  "toux", "malaise", "tir", "armer", "foule", "embrasement", "cri", "coup", "chouette"];

const CATALOGUE = {
  // Ambiance
  nuitTombe: [[{ s: "chouette", ou: "loin", vol: 0.8 }, { s: "souffle", vol: 0.6, vitesse: 0.7, delai: 0.3 }], [{ s: "chouette", ou: "loin", vol: 0.7, vitesse: 0.9 }, { s: "chouette", ou: "loin", vol: 0.5, delai: 1.4 }]],
  jourSeLeve: [[{ s: "souffle", vol: 0.5, vitesse: 1.2 }, { s: "chouette", ou: "loin", vol: 0.3, vitesse: 1.3, delai: 0.8 }]],
  // Loups
  loupsReveil: [[{ s: "hurlement", ou: "loin", vol: 1.2, vitesse: [0.82, 0.95], delai: 0.4 }], [{ s: "hurlement", ou: "loin", vol: 1.1, vitesse: [0.95, 1.05] }, { s: "hurlement", ou: "loin", vol: 0.7, vitesse: [1.1, 1.2], delai: 1.1 }]],
  loupsRodent: [1, 2, 3, 4].map(i => [{ s: "grogne" + i, ou: "loin", vol: 0.55, vitesse: [0.8, 1] }]),
  loupChoisit: [[{ s: "loup", vol: 0.55, vitesse: [0.9, 1.1] }], [{ s: "grogne1", vol: 0.5, vitesse: [1, 1.15] }]],
  loupsAttaque: [1, 2, 3].map(i => [{ s: "attaque" + i, ou: "loin", vol: 0.9, vitesse: [0.85, 1] }, { s: "craquement", ou: "loin", vol: 0.8, delai: 0.3 }]),
  // Voyante (le carillon est synthétisé : voir cristal())
  voyanteReveil: [[{ s: "souffle", vol: 0.7, vitesse: 0.6 }]],
  voyanteVision: [[{ s: "souffle", vol: 0.6, vitesse: 1.6 }]],
  // Sorcière
  sorciereReveil: [[{ s: "bulles", vol: 0.55, vitesse: [0.9, 1] }]],
  potionVie: [[{ s: "bouchon", vol: 1 }, { s: "bulle1", vol: 0.8, delai: 0.25 }, { s: "bulle2", vol: 0.7, delai: 0.45, vitesse: 1.2 }]],
  potionMort: [[{ s: "bouchon", vol: 1, vitesse: 0.8 }, { s: "bulles", vol: 0.7, vitesse: 0.55, delai: 0.2 }]],
  // Chasseur
  chasseurArme: [[{ s: "armer", vol: 1 }, { s: "coeur", vol: 0.9, delai: 0.6 }]],
  chasseurTir: [[{ s: "tir", vol: 1.1 }, { s: "tir", ou: "loin", vol: 0.35, vitesse: 0.7, delai: 0.35 }]],
  // Corbeau, salvateur, cupidon, idiot, ancien (les autres sons de ces rôles sont synthétisés : voir plus bas)
  corbeauPose: [[{ s: "ailes", vol: 0.9 }, { s: "corbeau1", vol: 1.1, delai: 0.5 }, { s: "corbeau2", vol: 0.8, delai: 1.5 }], [{ s: "ailes", vol: 0.9 }, { s: "corbeau2", vol: 1.1, delai: 0.5 }, { s: "corbeau1", vol: 0.8, delai: 1.4 }]],
  corbeauMarque: [[{ s: "corbeau2", vol: 0.8, vitesse: 0.9 }, { s: "ailes", vol: 0.7, delai: 0.3 }]],
  ancienSurvit: [[{ s: "attaque2", vol: 0.7 }, { s: "malaise", vol: 0.5, delai: 0.9, vitesse: 0.85 }]],
  // Village
  verdict: [[{ s: "foule", vol: 0.55 }, { s: "choc", vol: 0.6, vitesse: 0.8 }]],
  // Morts
  mortLoups: [[{ s: "attaque1", ou: "lui", vol: 0.8 }, { s: "coup", ou: "lui", vol: 0.8, delai: 0.4 }], [{ s: "attaque2", ou: "lui", vol: 0.8 }, { s: "coup", ou: "lui", vol: 0.7, delai: 0.6, vitesse: 0.9 }]],
  mortBucher: [[{ s: "embrasement", ou: "lui", vol: 1.2, vitesse: 0.7 }, { s: "embrasement", ou: "lui", vol: 1, vitesse: 0.55, delai: 0.3 }, { s: "cri", ou: "lui", vol: 0.7, delai: 0.6, vitesse: 0.85 }]],
  mortTir: [[{ s: "coup", ou: "lui", vol: 1, vitesse: 0.8 }, { s: "choc", ou: "lui", vol: 0.8, delai: 0.1 }]],
  mortPoison: [[{ s: "toux", ou: "lui", vol: 0.8 }, { s: "malaise", ou: "lui", vol: 0.5, delai: 1.6 }]],
  mortChagrin: [[{ s: "souffle", ou: "lui", vol: 0.7, vitesse: 0.6, delai: 0.4 }]],
  mortDepart: [[{ s: "souffle", ou: "lui", vol: 0.6, vitesse: 1.3 }]],
  // Fin de partie
  victoireVillage: [[{ s: "foule", vol: 0.5, vitesse: 1.05 }, { s: "souffle", vol: 0.5, vitesse: 1.4 }]],
  victoireLoups: [[{ s: "hurlement", ou: "loin", vol: 1.3, vitesse: 0.85 }, { s: "hurlement", ou: "loin", vol: 1, vitesse: 0.95, delai: 0.7 }, { s: "hurlement", ou: "loin", vol: 0.8, vitesse: 1.1, delai: 1.3 }]],
};

const tirer = v => Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : v;

export function creerBruitages(sons, scene) {
  sons.charger(FICHIERS.map(n => [n, `/loup-garou/sons/${n}.mp3?v=1`]));
  const derniere = {};
  function bruit(evt, { lui, vol = 1, delai = 0 } = {}) {
    const vs = CATALOGUE[evt];
    if (!vs) return;
    // Jamais deux fois de suite la même variante.
    let k = Math.floor(Math.random() * vs.length);
    if (vs.length > 1 && k === derniere[evt]) k = (k + 1) % vs.length;
    derniere[evt] = k;
    for (const c of vs[k]) {
      const pos = c.ou === "loin" ? scene.lieu() : c.ou === "lui" && lui ? scene.position(lui)?.clone().setY(1.3) : undefined;
      sons.jouer(c.s, { pos, vol: (c.vol ?? 1) * vol, vitesse: tirer(c.vitesse ?? 1), delai: (c.delai ?? 0) + delai });
    }
  }
  // Carillon de cristal de la voyante : des partiels aigus qui montent et tintent, un peu désaccordés.
  function cristal(vol = 1) {
    const c = sons.contexte;
    if (!c || document.hidden) return;
    const { ctx, sortie } = c, t0 = ctx.currentTime + 0.05;
    [1318, 1568, 1760, 2093, 2637, 3136].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + i * 0.09;
      o.type = "sine"; o.frequency.setValueAtTime(f * 0.995, t); o.frequency.linearRampToValueAtTime(f * 1.004, t + 1.6);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11 * vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 2.2);
      o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 2.3);
    });
  }
  // Grognements de loin, de temps en temps, pendant tout le tour des loups : tout le monde les entend.
  let rode = 0;
  function rodent(actif) {
    clearTimeout(rode);
    if (!actif) return;
    const suite = () => { bruit("loupsRodent"); rode = setTimeout(suite, 5000 + Math.random() * 7000); };
    rode = setTimeout(suite, 3500 + Math.random() * 3000);
  }
  // Bouillonnement du chaudron tant que la sorcière est réveillée (pour elle seule).
  let bout = 0;
  function chaudron(actif) {
    clearInterval(bout);
    if (!actif) return;
    bruit("sorciereReveil"); bout = setInterval(() => bruit("sorciereReveil", { vol: 0.8 }), 4600);
  }
  // Un battement synthétisé (« poum-poum ») : deux coups sourds très graves.
  function battement(vol = 1) {
    const c = sons.contexte;
    if (!c || document.hidden) return;
    const { ctx, sortie } = c;
    for (const [d, f, v] of [[0, 62, 1], [0.17, 52, 0.7]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + 0.02 + d;
      o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9 * vol * v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(g); g.connect(sortie); o.start(t); o.stop(t + 0.3);
    }
  }
  // Cœur qui bat plus vite quand on est accusé (0 = arrêt).
  let bat = 0, rythme = 0;
  function coeur(vitesse) {
    if (vitesse === rythme) return;
    rythme = vitesse; clearTimeout(bat);
    if (!vitesse) return;
    const suite = () => { battement(0.6 + vitesse * 0.3); bat = setTimeout(suite, 1100 / (0.8 + vitesse * 0.7)); };
    suite();
  }
  // Une note synthétisée : fréquence qui glisse de f0 à f1, attaque et extinction douces.
  function note(type, f0, f1, debut, duree, vol, filtre = 0) {
    const c = sons.contexte;
    if (!c || document.hidden) return;
    const { ctx, sortie } = c, t = ctx.currentTime + 0.03 + debut, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + duree * 0.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.12, duree * 0.15)); g.gain.exponentialRampToValueAtTime(0.0005, t + duree);
    if (filtre) { const q = ctx.createBiquadFilter(); q.type = "bandpass"; q.frequency.value = filtre; q.Q.value = 1.6; o.connect(q); q.connect(g); } else o.connect(g);
    g.connect(sortie); o.start(t); o.stop(t + duree + 0.05);
  }
  // La corde de l'arc de Cupidon qui claque, puis la flèche qui se plante.
  function arc(delai = 0) {
    note("triangle", 240, 150, delai, 0.5, 0.35); note("sawtooth", 480, 300, delai, 0.14, 0.12, 900);
    sons.jouer("souffle", { vol: 0.5, vitesse: 2.4, delai: delai + 0.08 }); sons.jouer("coup", { vol: 0.35, vitesse: 1.8, delai: delai + 0.85 });
  }
  // Vibration grave et claire du bouclier du salvateur.
  function egide() { [98, 147, 196, 294.5, 392].forEach((f, i) => note("sine", f, f * 1.01, i * 0.07, 2.6, 0.13)); }
  // Le braiment de l'âne : hi-han, hi-han.
  function braiment() { for (const d of [0, 0.95]) { note("sawtooth", 520, 760, d, 0.36, 0.3, 1200); note("sawtooth", 260, 170, d + 0.38, 0.5, 0.4, 700); } }
  // Un cœur qui ralentit, puis s'arrête.
  function dernierSouffle() { [0, 0.8, 1.8, 3.1].forEach((d, i) => setTimeout(() => battement(1 - i * 0.18), d * 1000)); }
  return { arc, egide, braiment, dernierSouffle, bruit, cristal, rodent, chaudron, coeur, battement };
}
