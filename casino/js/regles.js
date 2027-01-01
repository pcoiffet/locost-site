// Les règles de la roulette que la page a besoin de connaître pour dessiner et prévenir. Ni 3D ni réseau ici.
// Rien de ce fichier ne décide d'un gain : le tirage, les plafonds et les paiements sont refaits par la base (fonctions cs_*).
export const ORDRE = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const teinte = (n) => (n === 0 ? "vert" : ROUGES.has(n) ? "rouge" : "noir");
export const couleur = (n) => ({ vert: "#17724a", rouge: "#b3202f", noir: "#17161c" })[teinte(n)];
export const JETONS = [5, 10, 25, 50], TOTAL = 100;

// Le tapis : place de chaque case sur l'image de 1400 x 560 (x, y : coin ; l, h : taille), texte, plafond.
const L = 100, H = 118, simples = [["bas", "1-18"], ["pair", "Pair"], ["rouge", "Rouge"], ["noir", "Noir"], ["impair", "Impair"], ["haut", "19-36"]];
export const CASES = [
  { cle: "0", texte: "0", x: 4, y: 4, l: 90, h: H * 3, max: 10, fond: "vert" },
  ...Array.from({ length: 36 }, (_, i) => ({ cle: String(i + 1), texte: String(i + 1), x: 94 + Math.floor(i / 3) * L, y: 4 + (2 - i % 3) * H, l: L, h: H, max: 10, fond: teinte(i + 1) })),
  ...[3, 2, 1].map((c, i) => ({ cle: `c${c}`, texte: "2:1", dit: `Colonne ${c}`, x: 94 + 12 * L, y: 4 + i * H, l: 100, h: H, max: 50 })),
  ...["1 à 12", "13 à 24", "25 à 36"].map((t, i) => ({ cle: `d${i + 1}`, texte: t, x: 94 + i * 4 * L, y: 4 + 3 * H, l: 4 * L, h: 88, max: 50 })),
  ...simples.map(([cle, texte], i) => ({ cle, texte, x: 94 + i * 2 * L, y: 92 + 3 * H, l: 2 * L, h: 100, max: 100, fond: cle === "rouge" || cle === "noir" ? cle : undefined })),
];
export const CASE = Object.fromEntries(CASES.map((c) => [c.cle, c]));
export const gagne = (cle, n) => (cle === String(n) ? true : n === 0 ? false : ({ d: () => +cle[1] === Math.floor((n - 1) / 12) + 1, c: () => +cle[1] === (n - 1) % 3 + 1 })[/^[dc]\d$/.test(cle) ? cle[0] : ""]?.() ?? ({ rouge: ROUGES.has(n), noir: !ROUGES.has(n), pair: n % 2 === 0, impair: n % 2 === 1, bas: n < 19, haut: n > 18 })[cle] ?? false);
export const somme = (cases) => Object.values(cases).reduce((a, b) => a + b, 0);
export const grains = (n) => `${n.toLocaleString("fr-FR")} grain${Math.abs(n) > 1 ? "s" : ""}`;

// Le lancer, en secondes depuis le départ de la bille. Même calcul chez tout le monde, d'après l'heure du serveur : la bille est au même endroit sur tous les écrans.
export const ARRET = 6.4, RESULTAT = 6.9, REPRISE = 8.3, VITESSE = 0.35;
const PAS = Math.PI * 2 / 37;
// Angle (sens des aiguilles d'une montre, vu de dessus), rayon et hauteur de la bille ; `heure` en secondes.
export function bille(numero, ecoule, heure) {
  const u = Math.max(0, Math.min(1, ecoule / ARRET)), a = ORDRE.indexOf(numero) * PAS - heure * VITESSE - Math.PI * 2 * 9.4 * (1 - u) ** 2.1, chute = Math.max(0, Math.min(1, (u - 0.62) / 0.3)), f = chute * chute * (3 - 2 * chute);
  const saut = u > 0.8 && u < 1 ? Math.abs(Math.sin((u - 0.8) / 0.2 * Math.PI * 3)) * (1 - u) * 0.42 : 0;
  return { angle: a, rayon: 0.69 + (0.47 - 0.69) * f + saut * 0.12, haut: 0.165 + (0.105 - 0.165) * f + saut, u };
}

// ---- Blackjack. Une carte est un nombre de 0 à 51 : figure = % 13 (0 as, 1 deux… 9 dix, 10 valet, 11 dame, 12 roi), couleur = / 13.
export const FIGURES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "V", "D", "R"], COULEURS = ["♠", "♥", "♣", "♦"];
export const JETONS_BJ = [10, 20, 50, 100], PLACES = 5;
export const valeur = (v) => Math.min(v % 13 + 1, 10);
export function total(cartes) { const t = cartes.reduce((a, v) => a + valeur(v), 0), souple = cartes.some((v) => v % 13 === 0) && t <= 11; return { t: souple ? t + 10 : t, souple }; }
export const partageable = (m) => m.cartes.length === 2 && valeur(m.cartes[0]) === valeur(m.cartes[1]);
// Le film d'une donne, en millisecondes d'heure du serveur : même distribution, au même instant, chez tout le monde.
const PAS_DONNE = 260;
export function film(t) {
  const n = new Set(t.mains.map((m) => m.place)).size, debut = t.donne_le + 300, servi = debut + (2 * n + 1) * PAS_DONNE + 380, revele = t.fini_le ? Math.max(t.fini_le, servi) + 450 : Infinity, k = t.croupier.length;
  return { carte: (rang, i) => debut + (rang + i * (n + 1)) * PAS_DONNE, croupier: (i) => (i < 2 ? debut + (n + i * (n + 1)) * PAS_DONNE : revele + 720 * (i - 1)), servi, revele, verdict: revele + (k > 1 ? 480 + 720 * (k - 2) : 0), fin: t.fini_le ? t.fini_le + t.pause : Infinity };
}

// ---- Les machines à sel. Même ordre et mêmes gains que cs__machine dans la base.
export const SYMBOLES = ["croco", "phaco", "diamant", "œuf", "bonbon", "salière", "?"], GAINS = [150, 60, 40, 30, 20, 10, 3], MISES_MACHINE = [5, 10];
