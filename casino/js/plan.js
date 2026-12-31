// Le plan de La Saline : grottes, galeries, limites de marche. Aucune 3D ici, donc testable sans navigateur.
// Mètres. x vers l'est, z vers le sud (l'entrée). a et b : demi-axes de la grotte ; mur : hauteur où commence la voûte ; h : sommet.
export const PIECES = [
  { cle: "jeu", nom: "Salle de jeu", x: 0, z: 0, a: 19, b: 14, h: 8.6, mur: 4.2 },
  { cle: "ecran", nom: "Grand écran", x: -37, z: -3, a: 13, b: 10.5, h: 9.2, mur: 5.6 },
  { cle: "trophees", nom: "Trophées", x: 24, z: -25, a: 11.5, b: 8.5, h: 7.4, mur: 3.9 },
  { cle: "toilettes", nom: "Toilettes", x: 31.5, z: 3, a: 6.7, b: 6.2, h: 4.8, mur: 3 },
  { cle: "fumoir", nom: "Fumoir", x: -23, z: -25, a: 9, b: 7.6, h: 5.4, mur: 3.3 },
];
export const LARGEUR = 1.6, HAUTEUR = 2.95;      // demi-largeur et hauteur des galeries
const MARGE_A = 0.9, MARGE_B = 0.87, PENETRE = 2.8;

// Une galerie relie deux grottes en ligne droite. (x, z) : bouche côté départ ; (ux, uz) : direction ; l : longueur.
function percer(de, vers, x1, z1, x2, z2) {
  const d = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / d, uz = (z2 - z1) / d;
  const bouche = (p, sens) => { let s = 0; for (; s < 40; s += 0.02) { const x = (sens > 0 ? x1 : x2) + ux * s * sens, z = (sens > 0 ? z1 : z2) + uz * s * sens; if (Math.hypot((x - p.x) / p.a, (z - p.z) / p.b) >= 1) return { x, z }; } };
  const A = bouche(PIECES[de], 1), B = vers < 0 ? { x: x2, z: z2 } : bouche(PIECES[vers], -1);
  return { de, vers, x: A.x, z: A.z, ux, uz, l: (B.x - A.x) * ux + (B.z - A.z) * uz, bx: B.x, bz: B.z };
}
export const GALERIES = [percer(0, 1, -15, -0.8, -28, -2.2), percer(0, 2, 9.5, -7.6, 19, -19.8), percer(0, 3, 16, 1.9, 28, 3), percer(0, -1, 0, 10, 0, 20.5), percer(0, 4, -9.5, -7.6, -19.6, -20.6)];

const local = (g, x, z) => ({ s: (x - g.x) * g.ux + (z - g.z) * g.uz, t: -(x - g.x) * g.uz + (z - g.z) * g.ux });
const debord = (p, x, z, r) => Math.hypot((x - p.x) / (p.a * MARGE_A - r), (z - p.z) / (p.b * MARGE_B - r));
const bornes = (g) => [-PENETRE, g.vers < 0 ? g.l - 1.2 : g.l + PENETRE];

// Où se trouve ce point : grotte (p) la plus proche, et galerie (g) si on est dedans.
export function lieu(x, z) {
  for (let i = 0; i < GALERIES.length; i++) { const g = GALERIES[i], { s, t } = local(g, x, z); if (s > 0 && s < g.l && Math.abs(t) < LARGEUR) return { p: g.vers < 0 || s < g.l / 2 ? g.de : g.vers, g: i, s }; }
  let p = 0, m = Infinity; PIECES.forEach((q, i) => { const k = Math.hypot((x - q.x) / q.a, (z - q.z) / q.b); if (k < m) { m = k; p = i; } }); return { p, g: -1, s: 0 };
}

// Un obstacle est un disque {x, z, r} ou un mur {x, z, x2, z2, r}.
export function repousser(p, r, obstacles) {
  for (const o of obstacles) {
    let ox = o.x, oz = o.z; if (o.x2 !== undefined) { const dx = o.x2 - o.x, dz = o.z2 - o.z, f = Math.max(0, Math.min(1, ((p.x - o.x) * dx + (p.z - o.z) * dz) / (dx * dx + dz * dz))); ox += dx * f; oz += dz * f; }
    const dx = p.x - ox, dz = p.z - oz, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-5) { p.x = ox + dx / d * m; p.z = oz + dz / d * m; }
  }
}
// Ramène un disque de rayon r dans l'espace où l'on marche (union des grottes et des galeries). Modifie p.
export function contenir(p, r, obstacles = []) {
  repousser(p, r, obstacles);
  let mieux = null, dm = Infinity; const essai = (x, z) => { const d = Math.hypot(x - p.x, z - p.z); if (d < dm) { dm = d; mieux = { x, z }; } };
  for (const q of PIECES) { const k = debord(q, p.x, p.z, r); if (k <= 1) return p; essai(q.x + (p.x - q.x) / k, q.z + (p.z - q.z) / k); }
  for (const g of GALERIES) { const { s, t } = local(g, p.x, p.z), [b0, b1] = bornes(g), l = LARGEUR - 0.22 - r, s2 = Math.max(b0, Math.min(b1, s)), t2 = Math.max(-l, Math.min(l, t)); if (s === s2 && t === t2) return p; essai(g.x + g.ux * s2 - g.uz * t2, g.z + g.uz * s2 + g.ux * t2); }
  p.x = mieux.x; p.z = mieux.z; return p;
}
// La caméra peut-elle se tenir là ?
export function libre(x, y, z) {
  // Les portiques : ni dans les poteaux, ni dans le linteau, ni dans la roche qui les entoure.
  for (const g of GALERIES) { const { s, t } = local(g, x, z), a = Math.abs(t); if (a < LARGEUR + 2 && ((s > -1 && s < 1) || (g.vers >= 0 && s > g.l - 1 && s < g.l + 1)) && (a > LARGEUR - 0.45 || y > HAUTEUR - 0.75)) return false; }
  for (const q of PIECES) { const k = Math.hypot((x - q.x) / (q.a * 0.93), (z - q.z) / (q.b * 0.92)); if (k < 1 && y < q.mur + (q.h - q.mur) * 0.6 * Math.sqrt(1 - k * k)) return true; }
  for (const g of GALERIES) { const { s, t } = local(g, x, z), [b0, b1] = bornes(g); if (s > b0 - 0.05 && s < b1 + 0.05 && Math.abs(t) < LARGEUR - 0.35 && y < HAUTEUR - 0.6) return true; }
  return false;
}
