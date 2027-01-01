// Les grottes et les galeries : parois de sel, sols, blocs, cristaux, portiques de mine.
import * as T from "three";
import { bruit, hasard, toile } from "casino/atelier";
import { PIECES, GALERIES, LARGEUR, HAUTEUR } from "casino/plan";

const SEL = { jeu: ["#f7e6da", "#d9a090", "#b5715a"], ecran: ["#c98f86", "#8f4f50", "#5f2c36"], trophees: ["#ffeacb", "#dca978", "#a8693f"], toilettes: ["#fbf6f2", "#d9d6d8", "#a9b3bd"], fumoir: ["#c98a63", "#8a4f38", "#54291f"] };

function maille(pts, cols, matiere, ombre) {
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pts, 3)); g.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, matiere); m.receiveShadow = ombre; return m;
}

// Une grotte : une nappe enroulée autour de la salle, bosselée, facettée comme du sel gemme, percée là où débouchent les galeries.
export function creuser(A, q, sol) {
  const { alea, mat, leger } = A, [cBlanc, cRose, cAmbre] = SEL[q.cle].map((c) => new T.Color(c)), c = new T.Color(), graine = q.x * 0.37;
  const bouches = GALERIES.flatMap((g) => [g.de === PIECES.indexOf(q) && { x: g.x, z: g.z, ux: g.ux, uz: g.uz }, PIECES[g.vers] === q && { x: g.bx, z: g.bz, ux: -g.ux, uz: -g.uz }]).filter(Boolean);
  const devant = (x, z, large, fond = 3) => bouches.some((b) => { const s = (x - b.x) * b.ux + (z - b.z) * b.uz, t = -(x - b.x) * b.uz + (z - b.z) * b.ux; return Math.abs(t) < large && Math.abs(s) < fond; });
  const N = Math.round(Math.PI * (q.a + q.b) / 1.25), M = q.h > 6 ? 13 : 9, pts = [], cols = [], ech = Math.min(1, q.b / 9);
  const point = (i, j) => {
    const ii = (i % N + N) % N, v = j / M, secoue = j && j < M ? 1 : 0, an = (ii + (j % 2) * 0.5 * secoue + secoue * 0.32 * Math.sin(ii * 12.9 + j * 78.2)) / N * Math.PI * 2;
    const mur = Math.min(1, v / 0.5) + (secoue && v < 0.5 ? 0.035 * Math.sin(ii * 39.3 + j * 11.1) : 0), dome = Math.max(0, (v - 0.5) / 0.5);
    const k = (1 + 0.06 * mur) * Math.cos(dome * Math.PI / 2), y = mur * q.mur + Math.sin(dome * Math.PI / 2) * (q.h - q.mur);
    const ux = Math.cos(an), uz = Math.sin(an), x = ux * q.a * k, z = uz * q.b * k, X = x + graine, Z = z + graine;
    const d = ech * (0.55 * bruit(X * 0.55, y * 0.7, Z * 0.55) * (j ? 1 : 0.4) + 0.35 * Math.abs(bruit(X * 1.3 + 4, y * 1.1, Z * 1.3)));
    return new T.Vector3(q.x + x + ux * d * (1 - dome * 0.6), y + d * dome * 1.3 - (j ? 0 : 0.2), q.z + z + uz * d * (1 - dome * 0.6));
  };
  const tri = (...p) => {
    const m = p[0].clone().add(p[1]).add(p[2]).divideScalar(3); if (m.y < HAUTEUR + 0.95 && devant(m.x, m.z, LARGEUR + 0.8)) return;
    const n = bruit(m.x * 0.6 + graine, m.y * 0.8, m.z * 0.6); c.copy(cRose).lerp(n > 0 ? cBlanc : cAmbre, Math.min(0.9, Math.abs(n) * 1.1 + alea() * 0.3)).multiplyScalar(1 - 0.72 * Math.max(0, Math.min(1, (m.y - 2.6) / q.h)));
    for (const s of p) { pts.push(s.x, s.y, s.z); cols.push(c.r, c.g, c.b); }
  };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = point(i, j), r = point(i + 1, j), s = point(i, j + 1), t = point(i + 1, j + 1); tri(p, r, t); if (j < M - 1) tri(p, t, s); }
  A.roche ??= mat("#ffffff", { vertexColors: true, roughness: 0.5, side: T.DoubleSide, emissive: "#3a1610", emissiveIntensity: 0.4 });
  A.rocheFroide ??= mat("#ffffff", { vertexColors: true, roughness: 0.4, side: T.DoubleSide, emissive: "#20262c", emissiveIntensity: 0.4 });
  A.ici.add(maille(pts, cols, q.cle === "toilettes" ? A.rocheFroide : A.roche, !leger));

  // Sol : un disque un peu plus grand que la grotte, carrelé en coordonnées du monde.
  const s = new T.CircleGeometry(1, 64), p = s.attributes.position, uv = s.attributes.uv;
  for (let i = 0; i < p.count; i++) { p.setXY(i, p.getX(i) * q.a * 1.12, p.getY(i) * q.b * 1.12); uv.setXY(i, (p.getX(i) + q.x) / sol.pas, (p.getY(i) - q.z) / sol.pas); }
  sol.carte.wrapS = sol.carte.wrapT = T.RepeatWrapping; const f = A.pose(s, mat("#ffffff", { map: sol.carte, roughness: sol.rugueux ?? 0.42 }), q.x, 0, q.z, A.ici, false); f.rotation.x = -Math.PI / 2;

  // Blocs au pied des parois et bouquets de cristaux.
  const blocs = [], sel = [], nb = Math.round((q.a + q.b) * (sol.blocs ?? 3.9));
  for (let i = 0; i < nb; i++) {
    const an = alea() * Math.PI * 2, k = 0.965 + alea() * 0.07, t = (0.25 + alea() ** 2 * 1.05) * Math.max(0.6, ech), x = q.x + Math.cos(an) * q.a * k, z = q.z + Math.sin(an) * q.b * k; if (devant(x, z, LARGEUR + 0.5 + t * 0.7, 4) || (sol.vide && Math.hypot(x - sol.vide.x, z - sol.vide.z) < sol.vide.r)) continue;
    blocs.push([x, t * 0.25, z, t]); if (i % 3 === 0 && q.cle !== "toilettes") for (let e = 0; e < 4; e++) sel.push([x + (alea() - 0.5) * 0.9, z + (alea() - 0.5) * 0.9, (0.5 + alea() * 1.3) * Math.max(0.55, ech), an]);
  }
  const o = new T.Object3D(), froid = q.cle === "toilettes";
  A.bloc ??= mat("#ffffff", { flatShading: true, roughness: 0.4, emissive: "#5a2416", emissiveIntensity: 0.35 }); A.cristal ??= mat("#ffffff", { flatShading: true, roughness: 0.15, emissive: "#b0563a", emissiveIntensity: 0.38 });
  const ib = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), A.bloc, blocs.length), tons = froid ? ["#f7f3f0", "#d5d9de", "#ffffff", "#bcc6cf"] : ["#f3d6c8", "#dba290", "#fff0e6", "#c98672"];
  blocs.forEach(([x, y, z, t], i) => { o.position.set(x, y, z); o.rotation.set(alea() * 3, alea() * 3, alea() * 3); o.scale.set(t, t * (0.7 + alea() * 0.5), t); o.updateMatrix(); ib.setMatrixAt(i, o.matrix); ib.setColorAt(i, c.set(tons[i % 4])); }); ib.receiveShadow = true; A.ici.add(ib);
  const prisme = new T.CylinderGeometry(0.13, 0.16, 1, 6); prisme.translate(0, 0.5, 0); const pointe = new T.ConeGeometry(0.13, 0.22, 6); pointe.translate(0, 1.11, 0);
  for (const g of [prisme, pointe]) { const ic = new T.InstancedMesh(g, A.cristal, sel.length), h = hasard(77); sel.forEach(([x, z, t, an], i) => { o.position.set(x, -0.05, z); o.rotation.set(-Math.sin(an) * 0.35 + (h() - 0.5) * 0.7, h() * 3, Math.cos(an) * 0.35 + (h() - 0.5) * 0.7); o.scale.set(t * 1.1, t, t * 1.1); o.updateMatrix(); ic.setMatrixAt(i, o.matrix); ic.setColorAt(i, c.set(["#ffd9cb", "#ffb7a0", "#fff3ec"][i % 3])); }); A.ici.add(ic); }
}

// Une galerie : voûte de roche, plancher, portique de bois et enseigne à chaque bout.
export function galerie(A, g, planches) {
  const { alea, bois } = A, cap = Math.atan2(g.ux, g.uz), pts = [], cols = [], c = new T.Color(), teintes = SEL.jeu.map((t) => new T.Color(t));
  const monde = (t, y, s) => new T.Vector3(g.x + g.ux * s - g.uz * t, y, g.z + g.uz * s + g.ux * t);
  const K = 10, arche = (w, h, s, rugosite) => Array.from({ length: K + 1 }, (_, i) => { const a = Math.PI * (1 - i / K), y = i === 0 || i === K ? -0.1 : h * (0.45 + 0.55 * Math.sin(a)) * (i === 1 || i === K - 1 ? 0.8 : 1), t = Math.cos(a) * w * (i > 1 && i < K - 1 ? 1.12 : 1), r = 1 + rugosite * bruit(i * 1.7, s * 0.9, g.x); return monde(t * (i === 0 || i === K ? 1 : r), y * r, s); });
  const rangs = [arche(LARGEUR + 2, HAUTEUR + 2.1, -(-1.5), 0.05), arche(LARGEUR + 0.12, HAUTEUR + 0.1, -0.35, 0.03)]; const fin = g.vers < 0 ? g.l : g.l + 0.35;
  for (let s = 0.7; s < fin - 0.5; s += 1.05) rangs.push(arche(LARGEUR + 0.12, HAUTEUR + 0.1, s, 0.11));
  rangs.push(arche(LARGEUR + 0.12, HAUTEUR + 0.1, fin, 0.03)); if (g.vers >= 0) rangs.push(arche(LARGEUR + 2, HAUTEUR + 2.1, g.l - 1.5, 0.05));
  const tri = (...p) => { const m = p[0].clone().add(p[1]).add(p[2]).divideScalar(3), n = bruit(m.x * 0.9, m.y, m.z * 0.9); c.copy(teintes[1]).lerp(n > 0 ? teintes[0] : teintes[2], Math.min(0.9, Math.abs(n) + alea() * 0.3)).multiplyScalar(0.86); for (const q of p) { pts.push(q.x, q.y, q.z); cols.push(c.r, c.g, c.b); } };
  for (let j = 0; j + 1 < rangs.length; j++) for (let i = 0; i < K; i++) { const a = rangs[j], b = rangs[j + 1]; tri(a[i], a[i + 1], b[i + 1]); tri(a[i], b[i + 1], b[i]); }
  A.ici.add(maille(pts, cols, A.roche, false));

  const carte = planches.clone(); carte.wrapS = carte.wrapT = T.RepeatWrapping; carte.repeat.set(1, Math.round((g.l + 2.2) / 2.6)); carte.needsUpdate = true;
  const f = A.groupe(g.x + g.ux * (g.l / 2), g.z + g.uz * (g.l / 2), cap), p = A.pose(new T.PlaneGeometry(LARGEUR * 2 + 0.5, g.l + 1.4), A.mat("#ffffff", { map: carte, roughness: 0.8 }), 0, 0.022, 0, f, false); p.rotation.x = -Math.PI / 2;
  // Étais tous les 3 m, et portiques aux deux bouches.
  const etais = []; for (let s = 2.2; s < g.l - 1.5; s += 2.8) etais.push([s, 0.16]); etais.push([-0.3, 0.27]); if (g.vers >= 0) etais.push([g.l + 0.3, 0.27]);
  for (const [s, e] of etais) {
    const m = A.groupe(g.x + g.ux * s, g.z + g.uz * s, cap); for (const t of [-1, 1]) { const b = A.pose(new T.BoxGeometry(e, HAUTEUR, e * 1.1), bois, t * (LARGEUR - 0.02), HAUTEUR / 2, 0, m); b.rotation.z = t * 0.03; }
    const l = A.pose(new T.BoxGeometry(LARGEUR * 2 + 0.85, e * 1.15, e * 1.2), bois, 0, HAUTEUR - 0.05, 0, m); l.rotation.z = (alea() - 0.5) * 0.03;
    if (e > 0.2) for (const t of [-1, 1]) { const j = A.pose(new T.BoxGeometry(0.12, 0.75, 0.12), bois, t * (LARGEUR - 0.33), HAUTEUR - 0.38, 0, m); j.rotation.z = t * -0.8; }
  }
  if (g.vers >= 0) {
    A.enseigne(PIECES[g.vers].nom, g.x - g.ux * 0.75, HAUTEUR + 0.62, g.z - g.uz * 0.75, cap + Math.PI, 0.95, undefined, undefined, true);
    A.enseigne(PIECES[g.de].nom, g.bx + g.ux * 0.75, HAUTEUR + 0.62, g.bz + g.uz * 0.75, cap, 0.95, undefined, undefined, true);
    for (const s of [g.l * 0.33, g.l * 0.7]) { const t = (s < g.l / 2 ? 1 : -1) * (LARGEUR - 0.18); A.lampeDeSel(g.x + g.ux * s - g.uz * t, g.z + g.uz * s + g.ux * t, 0.17); }
  } else {
    // Dehors, il fait toujours nuit sur les marais salants : lune, tas de sel et bassins.
    const nuit = toile(768, 768, (c, l) => {
      const y0 = 470, ciel = c.createLinearGradient(0, 0, 0, y0); ciel.addColorStop(0, "#070a1c"); ciel.addColorStop(0.65, "#1a2350"); ciel.addColorStop(1, "#5b4a78"); c.fillStyle = ciel; c.fillRect(0, 0, l, y0);
      for (let i = 0; i < 150; i++) { c.globalAlpha = 0.25 + ((i * 37) % 70) / 100; c.fillStyle = "#fff4e2"; c.fillRect((i * 263) % l, (i * 149) % (y0 - 60), 1 + (i % 7 === 0), 1 + (i % 7 === 0)); } c.globalAlpha = 1;
      const h = c.createRadialGradient(500, 235, 20, 500, 235, 170); h.addColorStop(0, "rgba(255,240,210,.55)"); h.addColorStop(1, "rgba(255,240,210,0)"); c.fillStyle = h; c.fillRect(300, 40, 400, 400); c.fillStyle = "#fff3d8"; c.beginPath(); c.arc(500, 235, 36, 0, 7); c.fill();
      const eau = c.createLinearGradient(0, y0, 0, l); eau.addColorStop(0, "#4a4470"); eau.addColorStop(1, "#10142c"); c.fillStyle = eau; c.fillRect(0, y0, l, l - y0);
      for (let i = 0; i < 26; i++) { const y = y0 + 6 + i * i * 0.42, w = 10 + i * 2.2 + (i % 3) * 14; c.fillStyle = `rgba(255,236,200,${0.5 - i * 0.015})`; c.fillRect(500 - w / 2 + (i % 5) * 4 - 8, y, w, 2 + i * 0.08); }
      c.strokeStyle = "#191327"; for (const [y, e] of [[492, 3], [524, 5], [574, 8], [652, 12]]) { c.lineWidth = e; c.beginPath(); c.moveTo(0, y); c.lineTo(l, y); c.stroke(); } for (const x of [-500, -180, 90, 300, 460, 690, 960, 1290]) { c.lineWidth = 5; c.beginPath(); c.moveTo(384 + (x - 384) * 0.42, y0 + 20); c.lineTo(x, l); c.stroke(); }
      for (const [x, y, r] of [[215, 520, 34], [300, 506, 22], [385, 500, 15], [640, 512, 27], [120, 580, 58], [690, 600, 62]]) { const g2 = c.createLinearGradient(x - r, y, x + r, y); g2.addColorStop(0, "#8a86b4"); g2.addColorStop(0.65, "#f6ecf2"); c.fillStyle = g2; c.beginPath(); c.moveTo(x - r * 1.25, y); c.quadraticCurveTo(x - r * 0.3, y - r * 0.5, x, y - r); c.quadraticCurveTo(x + r * 0.3, y - r * 0.5, x + r * 1.25, y); c.fill(); }
    });
    const n = A.pose(new T.PlaneGeometry(6, 6), new T.MeshBasicMaterial({ map: nuit, fog: false }), g.bx - g.ux * 0.2, 1.55, g.bz - g.uz * 0.2, A.ici, false); n.rotation.y = cap + Math.PI; n.receiveShadow = false;
  }
}
