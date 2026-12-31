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
import { creerParticules, habillerEcran, habillerTrophees, habillerToilettes, habillerFumoir, cacherOeufs } from "casino/ambiance";

const VOIT = 13;       // au-delà, une grotte voisine n'est pas dessinée : un voile sombre ferme la galerie

export function creerDecor(scene, { leger }) {
  const A = Object.assign(creerAtelier(scene, leger), { scene, actions: [], vie: [], fusionner, voit: (p) => visibles.has(p) }), { alea } = A, ambiances = [JEU, CINEMA, TROPHEES, TOILETTES, FUMOIR];
  scene.background = new T.Color("#1c0b10"); scene.fog = new T.Fog("#2a1117", 18, 48);

  let visibles = new Set([0]); const particules = creerParticules(scene, leger);

  // ---- Sols et planches.
  const sols = [
    // Marbre noir et aubergine en losanges, joints de laiton, veines pâles.
    { carte: toile(1024, 1024, (c, l) => {
      const n = 4, t = l / n; c.fillStyle = "#1c1218"; c.fillRect(0, 0, l, l); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const g = c.createLinearGradient(i * t - t / 2, j * t - t / 2, i * t + t / 2, j * t + t / 2); g.addColorStop(0, "#4a2435"); g.addColorStop(1, "#331826"); c.fillStyle = g; c.beginPath(); c.moveTo(i * t, j * t - t / 2); c.lineTo(i * t + t / 2, j * t); c.lineTo(i * t, j * t + t / 2); c.lineTo(i * t - t / 2, j * t); c.fill(); }
      for (let i = 0; i < 90; i++) { let x = alea() * l, y = alea() * l, a = alea() * 6; c.strokeStyle = `rgba(255,225,214,${0.03 + alea() * 0.12})`; c.lineWidth = 0.6 + alea() * 1.6; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (alea() - 0.5) * 1.1; x += Math.cos(a) * 22; y += Math.sin(a) * 22; c.lineTo(x, y); } c.stroke(); }
      c.strokeStyle = "#a87a3c"; c.lineWidth = 3; for (let i = -n; i <= 2 * n; i++) { c.beginPath(); c.moveTo((i - 0.5) * t, -t); c.lineTo((i - 0.5) * t + l + t * 2, l + t); c.moveTo((i + 0.5) * t, -t); c.lineTo((i + 0.5) * t - l - t * 2, l + t); c.stroke(); } c.fillStyle = "#d9a04a"; for (let i = 0; i < n; i++) for (let j = 0; j <= n; j++) for (const [x, y] of [[(i + 0.5) * t, j * t], [j * t, (i + 0.5) * t]]) { c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x + 11, y); c.lineTo(x, y + 11); c.lineTo(x - 11, y); c.fill(); }
    }), pas: 6.4, rugueux: 0.3, blocs: 2.4 },
    { carte: toile(512, 512, (c, l) => { c.fillStyle = "#3d0d1c"; c.fillRect(0, 0, l, l); c.strokeStyle = "rgba(214,150,80,.35)"; c.lineWidth = 3; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128 + 64, y = j * 128 + 64; for (const r of [52, 34]) { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); c.stroke(); } } }), pas: 5, rugueux: 0.95, blocs: 3 },
    // Dalles octogonales miel, cabochons noirs et étoiles de laiton.
    { carte: toile(1024, 1024, (c, l) => { const n = 4, t = l / n, k = t * 0.27; c.fillStyle = "#a8763a"; c.fillRect(0, 0, l, l);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i * t, y = j * t, v = 0.86 + alea() * 0.28, g = c.createLinearGradient(x, y, x + t, y + t); g.addColorStop(0, `rgb(${112 * v},${74 * v},${48 * v})`); g.addColorStop(1, `rgb(${84 * v},${52 * v},${36 * v})`); c.fillStyle = g; c.beginPath(); for (const [a, b] of [[k, 2], [t - k, 2], [t - 2, k], [t - 2, t - k], [t - k, t - 2], [k, t - 2], [2, t - k], [2, k]]) c.lineTo(x + a, y + b); c.fill(); }
      for (let i = 0; i < 120; i++) { let x = alea() * l, y = alea() * l, a = alea() * 6; c.strokeStyle = `rgba(255,232,200,${0.03 + alea() * 0.1})`; c.lineWidth = 0.6 + alea() * 1.4; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 8; q++) { a += (alea() - 0.5) * 1.2; x += Math.cos(a) * 18; y += Math.sin(a) * 18; c.lineTo(x, y); } c.stroke(); }
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const x = i * t, y = j * t, r = k - 5; c.fillStyle = "#1a0d10"; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.fill(); c.fillStyle = "#c8913f"; c.beginPath(); for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4, d = q % 2 ? r * 0.17 : r * 0.55; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); } }), pas: 6, rugueux: 0.34 },
    { carte: toile(512, 512, (c, l) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = (i + j) % 2 ? 236 : 44; c.fillStyle = `rgb(${v},${v + ((i + j) % 2 ? -4 : 26)},${v + ((i + j) % 2 ? -8 : 28)})`; c.fillRect(i * 64, j * 64, 64, 64); } c.strokeStyle = "rgba(90,100,105,.6)"; c.lineWidth = 2; for (let i = 0; i <= 8; i++) { c.strokeRect(i * 64, -9, 0.1, 600); c.strokeRect(-9, i * 64, 600, 0.1); } }), pas: 4, rugueux: 0.36, blocs: 2.2 },
    // Parquet à chevrons.
    { carte: toile(1024, 1024, (c, l) => { c.fillStyle = "#23100a"; c.fillRect(0, 0, l, l); const w = 128, e = 32; for (let x = -1; x <= 4; x++) for (let y = -2; y < 34; y++) for (const s of [0, 1]) { const v = 46 + alea() * 26; c.fillStyle = `rgb(${v * 1.45},${v * 0.8},${v * 0.5})`; const X = x * w * 2 + s * w, Y = y * e; c.beginPath(); if (s) { c.moveTo(X, Y); c.lineTo(X + w, Y + w); c.lineTo(X + w, Y + w + e - 3); c.lineTo(X, Y + e - 3); } else { c.moveTo(X, Y + w); c.lineTo(X + w - 2, Y); c.lineTo(X + w - 2, Y + e - 3); c.lineTo(X, Y + w + e - 3); } c.fill(); } }), pas: 6, rugueux: 0.38, blocs: 2.6, vide: { ...AMBIANCE, r: 2.9 } },
  ];
  const planches = toile(512, 256, (c, l, h) => { for (let i = 0; i < 6; i++) { const v = 58 + alea() * 24; c.fillStyle = `rgb(${v * 1.35},${v * 0.78},${v * 0.5})`; c.fillRect(0, i * h / 6 + 1, l, h / 6 - 3); for (let k = 0; k < 9; k++) { c.fillStyle = `rgba(20,8,4,${alea() * 0.25})`; c.fillRect(alea() * l, i * h / 6 + alea() * 36, 40 + alea() * 160, 1.5); } } });

  // ---- Une salle = un groupe. On fusionne ce qui ne bouge pas.
  const groupes = PIECES.map(() => new T.Group()), couloirs = new T.Group(), bati = []; scene.add(...groupes, couloirs);
  [salleDeJeu, salleEcran, salleTrophees, salleToilettes, salleFumoir].forEach((f, i) => { A.ici = groupes[i]; creuser(A, PIECES[i], sols[i]); bati[i] = f(A) || {}; [null, () => habillerEcran(A, ECRAN), () => habillerTrophees(A, STATUE), () => habillerToilettes(A, bati[3]), () => habillerFumoir(A, AMBIANCE, bati[4])][i]?.(); fusionner(groupes[i]); });
  A.ici = couloirs; for (const g of GALERIES) galerie(A, g, planches); fusionner(couloirs); A.ici = scene; bati[2].racine = groupes[2];
  const oeufs = cacherOeufs(A, groupes, [[-13.6, 0.16, -8.2], [-45.3, 0.5, 2.6], [24, 0.16, -27.9], [36.95, 1.16, 3], [-25.6, 0.16, -31.2]]);

  // ---- Voiles au bout des galeries, quand la salle voisine n'est pas dessinée.
  const degrade = toile(64, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#1a0a0e"); g.addColorStop(1, "#4a2219"); c.fillStyle = g; c.fillRect(0, 0, 64, 128); });
  const voiles = GALERIES.map((g) => { if (g.vers < 0) return null; const m = new T.Mesh(new T.PlaneGeometry(LARGEUR * 2 + 1.2, HAUTEUR + 0.9), new T.MeshBasicMaterial({ map: degrade, transparent: true, side: T.DoubleSide, fog: false })); m.rotation.y = Math.atan2(g.ux, g.uz); scene.add(m); return m; });

  // ---- Lumières. Quatre lampes au plus, qui suivent le joueur de salle en salle : leur nombre ne change jamais, donc aucun à-coup.
  const ciel = new T.HemisphereLight("#ffe2d2", "#4a2a2c", 0.8), soleil = new T.DirectionalLight("#ffedd8", 1.7); scene.add(ciel, soleil, soleil.target);
  soleil.castShadow = true; soleil.shadow.mapSize.setScalar(leger ? 1024 : 2048); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.03; Object.assign(soleil.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 26 });
  const lampes = Array.from({ length: leger ? 3 : 4 }, () => { const l = new T.PointLight("#ffb070", 0, 10, 1.7); scene.add(l); return l; });
  // Reflets : le laiton, le marbre et le verre renvoient une petite scène peinte (lustres chauds, tentures sombres). Rien de plus à dessiner à chaque image.
  let ambiance = -1, vise = 0, force = 0;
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
    sieges: A.sieges, croupiers: A.croupiers, actions: A.actions, oeufs, jet: particules.jet, machines: bati[0].machines, statue: STATUE, ecran: ECRAN, soleil, pret, lieu, libre, suivre, toilettes: bati[3], roulette: bati[0].roulette, blackjack: bati[0].blackjack, cartes: bati[0].cartes, fumoir: { ...AMBIANCE, souffler: bati[4].souffler },
    contenir: (p, r) => contenir(p, r, A.obstacles), visible: (x, z) => visibles.has(lieu(x, z).p),
    expo(x, z) { let m = null, d = Infinity; for (const e of A.expos) { const k = Math.hypot(e.x - x, e.z - z); if (k < e.r && k < d) { d = k; m = e; } } return m; },
    refleter(rendu) {
      if (leger) return; const s = new T.Scene(), p = new T.PMREMGenerator(rendu), boite = (c, x, y, z, a, b, d) => { const m = new T.Mesh(new T.BoxGeometry(a, b, d), new T.MeshBasicMaterial({ color: c })); m.material.color.multiplyScalar(c === "#ffcf94" ? 9 : 1); m.position.set(x, y, z); s.add(m); };
      s.background = new T.Color("#2b1418"); boite("#ffcf94", 0, 4.6, 0, 2.6, 0.3, 2.6); for (const [x, z] of [[4, 2], [-4, 2], [3, -4], [-3, -4]]) boite("#ffcf94", x, 2.2, z, 0.5, 1.1, 0.5); boite("#7a4a40", 0, 0, -6, 12, 6, 0.4); boite("#5d2f38", 0, 0, 6, 12, 6, 0.4); boite("#14090d", 0, -3, 0, 14, 0.4, 14); scene.environment = p.fromScene(s, 0.03).texture; scene.environmentIntensity = 0.42; p.dispose();
    },
    // J : ce que les objets ont le droit de faire dans le jeu (sons, bulles, particules).
    tour(t, dt, J) { for (const f of [...A.anime]) f(t); for (const f of A.vie) f(t, J, visibles.has(0)); particules.tour(dt); },
  };
}
