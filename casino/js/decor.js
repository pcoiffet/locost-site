// Assemble La Saline : cinq grottes et leurs galeries, l'éclairage et ce qu'on affiche selon l'endroit où l'on est.
import * as T from "three";
import { creerAtelier, fusionner, toile } from "casino/atelier";
import { creuser, galerie } from "casino/grotte";
import { PIECES, GALERIES, HAUTEUR, LARGEUR, contenir, lieu, libre } from "casino/plan";
import { salleDeJeu, JEU } from "casino/salle-jeu";
import { salleEcran, CINEMA, ECRAN } from "casino/ecran";
import { salleTrophees, TROPHEES, STATUE } from "casino/trophees";
import { salleToilettes, TOILETTES } from "casino/toilettes";
import { salleFumoir, FUMOIR, AMBIANCE } from "casino/fumoir";
import { semaine, trollDuMois } from "casino/rapport";

const VOIT = 13;       // au-delà, une grotte voisine n'est pas dessinée : un voile sombre ferme la galerie

export function creerDecor(scene, { leger }) {
  const A = creerAtelier(scene, leger), { alea } = A, ambiances = [JEU, CINEMA, TROPHEES, TOILETTES, FUMOIR];
  scene.background = new T.Color("#1c0b10"); scene.fog = new T.Fog("#2a1117", 18, 48);

  // ---- Sols et planches.
  const dalles = (fond, base, r, g, b, n = 8) => toile(1024, 1024, (c, l) => { const t = l / n; c.fillStyle = fond; c.fillRect(0, 0, l, l); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = base + alea() * 22; c.fillStyle = `rgb(${v * r},${v * g},${v * b})`; c.fillRect(i * t + 2, j * t + 2, t - 4, t - 4); } for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,220,205,${alea() * 0.09})`; c.fillRect(alea() * l, alea() * l, 2 + alea() * 14, 1 + alea() * 3); } });
  const sols = [
    { carte: dalles("#2a1a1b", 62, 1.2, 0.74, 0.7), pas: 10 },
    { carte: toile(512, 512, (c, l) => { c.fillStyle = "#3d0d1c"; c.fillRect(0, 0, l, l); c.strokeStyle = "rgba(214,150,80,.35)"; c.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128 + 64, y = j * 128 + 64; for (const r of [52, 34]) { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.stroke(); } } }), pas: 5, rugueux: 0.95, blocs: 3 },
    { carte: dalles("#160e10", 40, 1.25, 0.95, 0.85, 4), pas: 9, rugueux: 0.42 },
    { carte: toile(512, 512, (c, l) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = (i + j) % 2 ? 236 : 44; c.fillStyle = `rgb(${v},${v + ((i + j) % 2 ? -4 : 26)},${v + ((i + j) % 2 ? -8 : 28)})`; c.fillRect(i * 64, j * 64, 64, 64); } c.strokeStyle = "rgba(90,100,105,.6)"; c.lineWidth = 2; for (let i = 0; i <= 8; i++) { c.strokeRect(i * 64, -9, 0.1, 600); c.strokeRect(-9, i * 64, 600, 0.1); } }), pas: 4, rugueux: 0.36, blocs: 2.2 },
    // Parquet à chevrons.
    { carte: toile(1024, 1024, (c, l) => { c.fillStyle = "#23100a"; c.fillRect(0, 0, l, l); const w = 128, e = 32; for (let x = -1; x <= 4; x++) for (let y = -2; y < 34; y++) for (const s of [0, 1]) { const v = 46 + alea() * 26; c.fillStyle = `rgb(${v * 1.45},${v * 0.8},${v * 0.5})`; const X = x * w * 2 + s * w, Y = y * e; c.beginPath(); if (s) { c.moveTo(X, Y); c.lineTo(X + w, Y + w); c.lineTo(X + w, Y + w + e - 3); c.lineTo(X, Y + e - 3); } else { c.moveTo(X, Y + w); c.lineTo(X + w - 2, Y); c.lineTo(X + w - 2, Y + e - 3); c.lineTo(X, Y + w + e - 3); } c.fill(); } }), pas: 6, rugueux: 0.38, blocs: 2.6, vide: { ...AMBIANCE, r: 2.9 } },
  ];
  const planches = toile(512, 256, (c, l, h) => { for (let i = 0; i < 6; i++) { const v = 58 + alea() * 24; c.fillStyle = `rgb(${v * 1.35},${v * 0.78},${v * 0.5})`; c.fillRect(0, i * h / 6 + 1, l, h / 6 - 3); for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(20,8,4,${alea() * 0.25})`; c.fillRect(alea() * l, i * h / 6 + alea() * 36, 40 + alea() * 160, 1.5); } } });

  // ---- Une salle = un groupe. On fusionne ce qui ne bouge pas.
  const groupes = PIECES.map(() => new T.Group()), couloirs = new T.Group(), bati = []; scene.add(...groupes, couloirs);
  [salleDeJeu, salleEcran, salleTrophees, salleToilettes, salleFumoir].forEach((f, i) => { A.ici = groupes[i]; creuser(A, PIECES[i], sols[i]); bati[i] = f(A) || {}; fusionner(groupes[i]); });
  A.ici = couloirs; for (const g of GALERIES) galerie(A, g, planches); fusionner(couloirs); A.ici = scene; bati[2].racine = groupes[2];

  // ---- Voiles au bout des galeries, quand la salle voisine n'est pas dessinée.
  const degrade = toile(64, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#1a0a0e"); g.addColorStop(1, "#4a2219"); c.fillStyle = g; c.fillRect(0, 0, 64, 128); });
  const voiles = GALERIES.map((g) => { if (g.vers < 0) return null; const m = new T.Mesh(new T.PlaneGeometry(LARGEUR * 2 + 1.2, HAUTEUR + 0.9), new T.MeshBasicMaterial({ map: degrade, transparent: true, side: T.DoubleSide, fog: false })); m.rotation.y = Math.atan2(g.ux, g.uz); scene.add(m); return m; });

  // ---- Lumières. Quatre lampes au plus, qui suivent le joueur de salle en salle : leur nombre ne change jamais, donc aucun à-coup.
  const ciel = new T.HemisphereLight("#ffe2d2", "#4a2a2c", 0.8), soleil = new T.DirectionalLight("#ffedd8", 1.7); scene.add(ciel, soleil, soleil.target);
  soleil.castShadow = true; soleil.shadow.mapSize.setScalar(leger ? 1024 : 2048); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.03; Object.assign(soleil.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 26 });
  const lampes = Array.from({ length: leger ? 3 : 4 }, () => { const l = new T.PointLight("#ffb070", 0, 10, 1.7); scene.add(l); return l; });
  let ambiance = -1, vise = 0, force = 0, visibles = new Set([0]);
  const installer = (n) => { ambiance = n; ambiances[n].lampes.slice(0, lampes.length).forEach(([x, y, z, f, p, c = "#ffb070"], i) => { const l = lampes[i]; l.position.set(x, y, z); l.color.set(c); l.distance = p; l.userData.f = leger ? f * 0.75 : f; }); };
  installer(0); force = 1;

  // Appelé à chaque image avec la position du joueur.
  function suivre(x, z, dt, direct) {
    const ou = lieu(x, z); vise = ou.p; if (direct) { installer(vise); force = 1; }
    if (vise !== ambiance) { force -= dt * 3.2; if (force <= 0) { force = 0; installer(vise); } } else force = Math.min(1, force + dt * 2.6);
    for (const l of lampes) l.intensity = l.userData.f * force; const a = ambiances[vise], k = direct ? 1 : 1 - Math.exp(-3 * dt); ciel.intensity += (a.hemi + (leger ? 0.25 : 0) - ciel.intensity) * k; soleil.intensity += (a.soleil - soleil.intensity) * k;
    const vues = new Set([ou.p]);
    GALERIES.forEach((g, i) => { const m = voiles[i]; if (!m) return; m.visible = false; const cote = ou.p === g.de ? 0 : ou.p === g.vers ? 1 : -1; if (cote < 0) return; const d = ou.g === i ? 0 : cote ? Math.hypot(x - g.bx, z - g.bz) : Math.hypot(x - g.x, z - g.z), o = Math.max(0, Math.min(1, (d - VOIT + 2.5) / 2.5)); if (o < 1) vues.add(cote ? g.de : g.vers); if (o > 0) { m.visible = true; m.material.opacity = o; const s = cote ? -0.1 : 0.1; m.position.set((cote ? g.x : g.bx) - g.ux * s, HAUTEUR / 2, (cote ? g.z : g.bz) - g.uz * s); } });
    groupes.forEach((g, i) => { g.visible = vues.has(i); }); visibles = vues; return ou;
  }

  // Le rapport arrive après coup : la salle s'ouvre sans l'attendre.
  const pret = Promise.allSettled([semaine().then((s) => { bati[1].projeter(s); bati[2].exposer(s); }), trollDuMois().then((t) => bati[2].couronner(t))]).then((r) => { for (const e of r) if (e.status === "rejected") console.warn("La Saline, rapport :", e.reason); });

  return {
    sieges: A.sieges, croupiers: A.croupiers, statue: STATUE, ecran: ECRAN, soleil, pret, lieu, libre, suivre, toilettes: bati[3], roulette: bati[0].roulette, fumoir: { ...AMBIANCE, souffler: bati[4].souffler },
    contenir: (p, r) => contenir(p, r, A.obstacles), visible: (x, z) => visibles.has(lieu(x, z).p),
    expo(x, z) { let m = null, d = Infinity; for (const e of A.expos) { const k = Math.hypot(e.x - x, e.z - z); if (k < e.r && k < d) { d = k; m = e; } } return m; },
    tour(t) { for (const f of A.anime) f(t); },
  };
}
