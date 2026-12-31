// La grotte de sel : tout est construit par code (aucun modèle à télécharger). Ne connaît ni les joueurs ni le réseau.
import * as T from "three";

export const GROTTE = { a: 15.5, b: 11.5, h: 7.2 };      // demi-axes du sol et hauteur sous plafond, en mètres
const bruit = (x, y, z) => Math.sin(x * 1.7 + z * 0.6) * Math.cos(y * 1.3 - x * 0.4) * 0.5 + Math.sin(z * 2.3 + y * 1.9) * 0.3 + Math.sin((x + y + z) * 3.7) * 0.2;
function hasard(graine) { let g = graine; return () => (g = (g * 16807) % 2147483647) / 2147483647; }

function toile(l, h, dessin) {
  const c = document.createElement("canvas"); c.width = l; c.height = h;
  dessin(c.getContext("2d"), l, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function creerDecor(scene, { leger }) {
  const alea = hasard(20261231), obstacles = [], sieges = [], anime = [];
  const Mat = leger ? T.MeshLambertMaterial : T.MeshStandardMaterial;
  const mat = (color, o = {}) => { const { roughness, metalness, ...r } = o; return new Mat(leger ? { color, ...r } : { color, roughness: roughness ?? 0.7, metalness: metalness ?? 0, ...r }); };
  const bois = mat("#4a2217", { roughness: 0.45 }), laiton = mat("#d9a04a", { roughness: 0.3, metalness: 0.65, emissive: "#4a2a08" }), cuir = mat("#8e1f33", { roughness: 0.5 });
  const pose = (geo, m, x = 0, y = 0, z = 0, parent = scene, ombre = true) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = ombre; o.receiveShadow = true; parent.add(o); return o; };

  scene.background = new T.Color("#1c0b10");
  scene.fog = new T.Fog("#2a1117", 16, 44);

  // ---- Lumières. Une seule porte des ombres ; les halos des lampes sont de simples images.
  scene.add(new T.HemisphereLight("#ffe2d2", "#4a2a2c", leger ? 1.05 : 0.8));
  const soleil = new T.DirectionalLight("#ffedd8", 1.7);
  soleil.castShadow = true; soleil.shadow.mapSize.setScalar(leger ? 1024 : 2048); soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.03;
  Object.assign(soleil.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 26 });
  scene.add(soleil, soleil.target);
  const lampe = (x, y, z, force, portee, couleur = "#ffb070") => { const l = new T.PointLight(couleur, force, portee, 1.7); l.position.set(x, y, z); scene.add(l); return l; };

  const halo = toile(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,196,130,.85)"); g.addColorStop(0.35, "rgba(255,140,80,.28)"); g.addColorStop(1, "rgba(255,110,60,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const lueur = (x, y, z, taille, force = 0.8) => { const s = new T.Sprite(new T.SpriteMaterial({ map: halo, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: force, fog: false })); s.position.set(x, y, z); s.scale.setScalar(taille); scene.add(s); return s; };

  // ---- La paroi : une nappe enroulée autour de la salle, bosselée, facettée comme du sel gemme.
  {
    const N = 84, M = 13, pts = [], cols = [], blanc = new T.Color("#f7e6da"), rose = new T.Color("#d9a090"), ambre = new T.Color("#b5715a"), c = new T.Color();
    const point = (i, j) => {
      const ii = (i % N + N) % N, v = j / M, secoue = j && j < M ? 1 : 0, an = (ii + (j % 2) * 0.5 * secoue + secoue * 0.32 * Math.sin(ii * 12.9 + j * 78.2)) / N * Math.PI * 2;
      const mur = Math.min(1, v / 0.5) + (secoue && v < 0.5 ? 0.035 * Math.sin(ii * 39.3 + j * 11.1) : 0), dome = Math.max(0, (v - 0.5) / 0.5);
      const k = (1 + 0.06 * mur) * Math.cos(dome * Math.PI / 2), y = mur * 3.6 + Math.sin(dome * Math.PI / 2) * (GROTTE.h - 3.6);
      const ux = Math.cos(an), uz = Math.sin(an), x = ux * GROTTE.a * k, z = uz * GROTTE.b * k;
      const d = 0.55 * bruit(x * 0.55, y * 0.7, z * 0.55) * (j ? 1 : 0.4) + 0.35 * Math.abs(bruit(x * 1.3 + 4, y * 1.1, z * 1.3));
      return new T.Vector3(x + ux * d * (1 - dome * 0.6), y + d * dome * 1.3 - (j ? 0 : 0.2), z + uz * d * (1 - dome * 0.6));
    };
    const tri = (...p) => {
      const m = p[0].clone().add(p[1]).add(p[2]).divideScalar(3), n = bruit(m.x * 0.6, m.y * 0.8, m.z * 0.6);
      c.copy(rose).lerp(n > 0 ? blanc : ambre, Math.min(0.9, Math.abs(n) * 1.1 + alea() * 0.3)).multiplyScalar(1 - 0.72 * Math.max(0, (m.y - 2.6) / GROTTE.h));
      for (const q of p) { pts.push(q.x, q.y, q.z); cols.push(c.r, c.g, c.b); }
    };
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = point(i, j), q = point(i + 1, j), r = point(i, j + 1), s = point(i + 1, j + 1); tri(p, q, s); if (j < M - 1) tri(p, s, r); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pts, 3)); g.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, mat("#ffffff", { vertexColors: true, roughness: 0.5, side: T.DoubleSide, emissive: "#3a1610", emissiveIntensity: 0.4 })); m.receiveShadow = !leger; scene.add(m);
  }

  // ---- Sol, chemin de tapis et ronds de tapis.
  {
    const dalles = toile(1024, 1024, (c, l) => {
      c.fillStyle = "#2a1a1b"; c.fillRect(0, 0, l, l);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 62 + alea() * 22; c.fillStyle = `rgb(${v + 14},${v * 0.74},${v * 0.7})`; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); }
      for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(255,220,205,${alea() * 0.09})`; c.fillRect(alea() * l, alea() * l, 2 + alea() * 14, 1 + alea() * 3); }
    });
    dalles.wrapS = dalles.wrapT = T.RepeatWrapping; dalles.repeat.set(4, 4);
    const sol = new T.Mesh(new T.PlaneGeometry(40, 40), mat("#ffffff", { map: dalles, roughness: 0.42 })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);

    // Motif d'éventails art déco, or sur bordeaux.
    const eventails = (c, x0, y0, l, h, fond) => {
      c.fillStyle = fond; c.fillRect(x0, y0, l, h); c.strokeStyle = "rgba(226,170,92,.62)"; c.lineWidth = 2.5; const r = 32;
      for (let y = y0 + h + r, k = 0; y > y0 - r; y -= r, k++) for (let x = x0 - r + (k % 2 ? r : 0); x < x0 + l + r; x += r * 2) for (const q of [1, 0.68, 0.36]) { c.beginPath(); c.arc(x, y, r * q, Math.PI, 0); c.stroke(); }
    };
    const chemin = toile(256, 1024, (c, l, h) => { c.save(); eventails(c, 0, 0, l, h, "#5c1024"); c.restore(); c.strokeStyle = "#dba251"; c.lineWidth = 10; c.strokeRect(12, 12, l - 24, h - 24); });
    const t = new T.Mesh(new T.PlaneGeometry(2.6, 10.4), mat("#ffffff", { map: chemin, roughness: 0.95 })); t.rotation.x = -Math.PI / 2; t.position.set(0, 0.012, 4.6); t.receiveShadow = true; scene.add(t);
    const rond = (x, z, r, fond) => {
      const m = toile(768, 768, (c, l) => { c.beginPath(); c.arc(l / 2, l / 2, l / 2, 0, 7); c.clip(); eventails(c, 0, 0, l, l, fond); c.strokeStyle = "#dba251"; c.lineWidth = 12; c.beginPath(); c.arc(l / 2, l / 2, l / 2 - 16, 0, 7); c.stroke(); });
      const o = new T.Mesh(new T.CircleGeometry(r, 64), mat("#ffffff", { map: m, roughness: 0.95 })); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.018, z); o.receiveShadow = true; scene.add(o);
    };
    rond(0, -4.3, 4.3, "#4d1230"); rond(-8.2, 0.4, 3.4, "#123c36"); rond(8.2, 0.4, 3.4, "#123c36");
  }

  // ---- Blocs de sel au pied des parois, et cristaux.
  {
    const blocs = [], sel = [];
    for (let i = 0; i < 130; i++) {
      const an = alea() * Math.PI * 2, zEntree = Math.sin(an) > 0.93;
      if (zEntree) continue;
      const k = 0.965 + alea() * 0.07, taille = 0.25 + alea() ** 2 * 1.05;
      blocs.push([Math.cos(an) * GROTTE.a * k, taille * 0.25, Math.sin(an) * GROTTE.b * k, taille]);
      if (i % 3 === 0) for (let c = 0; c < 4; c++) sel.push([Math.cos(an) * GROTTE.a * (k - 0.01) + (alea() - 0.5) * 0.9, 0, Math.sin(an) * GROTTE.b * (k - 0.01) + (alea() - 0.5) * 0.9, 0.5 + alea() * 1.3, an]);
    }
    const o = new T.Object3D(), c = new T.Color();
    const ib = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), mat("#ffffff", { flatShading: true, roughness: 0.4, emissive: "#5a2416", emissiveIntensity: 0.35 }), blocs.length);
    blocs.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(alea() * 3, alea() * 3, alea() * 3); o.scale.set(s, s * (0.7 + alea() * 0.5), s); o.updateMatrix(); ib.setMatrixAt(i, o.matrix); ib.setColorAt(i, c.set(["#f3d6c8", "#dba290", "#fff0e6", "#c98672"][i % 4])); });
    ib.receiveShadow = true; scene.add(ib);
    const prisme = new T.CylinderGeometry(0.13, 0.16, 1, 6); prisme.translate(0, 0.5, 0); const pointe = new T.ConeGeometry(0.13, 0.22, 6); pointe.translate(0, 1.11, 0);
    const matCristal = mat("#ffffff", { flatShading: true, roughness: 0.15, emissive: "#b0563a", emissiveIntensity: 0.38 });
    for (const g of [prisme, pointe]) { const ic = new T.InstancedMesh(g, matCristal, sel.length); const h2 = hasard(77); sel.forEach(([x, y, z, s, an], i) => { o.position.set(x, y - 0.05, z); o.rotation.set(-Math.sin(an) * 0.35 + (h2() - 0.5) * 0.7, h2() * 3, Math.cos(an) * 0.35 + (h2() - 0.5) * 0.7); o.scale.set(s * 1.1, s, s * 1.1); o.updateMatrix(); ic.setMatrixAt(i, o.matrix); ic.setColorAt(i, c.set(["#ffd9cb", "#ffb7a0", "#fff3ec"][i % 3])); }); scene.add(ic); }
  }

  // ---- Lampes de sel : de gros blocs éclairés de l'intérieur.
  const matLampe = new T.MeshBasicMaterial({ color: "#ff9a5c", fog: false });
  for (const [an, s] of [[0.32, 0.55], [1.05, 0.5], [2.1, 0.5], [2.82, 0.55], [3.75, 0.6], [4.35, 0.5], [5.05, 0.5], [5.68, 0.6]]) {
    const x = Math.cos(an) * GROTTE.a * 0.93, z = Math.sin(an) * GROTTE.b * 0.93, m = new T.Mesh(new T.IcosahedronGeometry(s, 1), matLampe), p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const q = 1 + 0.16 * bruit(p.getX(i) * 5, p.getY(i) * 5 + an, p.getZ(i) * 5); p.setXYZ(i, p.getX(i) * q * 0.8, p.getY(i) * q * 1.25, p.getZ(i) * q * 0.8); }
    m.position.set(x, s * 1.35, z); scene.add(m); pose(new T.CylinderGeometry(s * 0.75, s * 0.85, 0.16, 20), bois, x, 0.08, z);
    const l = lueur(x * 0.985, s * 1.35, z * 0.985, 4.2, 0.75), ph = alea() * 9; anime.push((t) => { l.material.opacity = 0.7 + 0.07 * Math.sin(t * 1.3 + ph) + 0.04 * Math.sin(t * 4.1 + ph); });
  }

  // ---- Lustres : couronnes de laiton et pendeloques de sel.
  const lustre = (x, z, y, r) => {
    const g = new T.Group(); g.position.set(x, y, z); scene.add(g);
    const pend = new T.ConeGeometry(0.055, 0.42, 5); pend.rotateX(Math.PI);
    const mp = new T.MeshBasicMaterial({ color: "#ffd2a6", fog: false }), pos = [];
    for (const [rr, yy] of [[r, 0], [r * 0.62, -0.42], [r * 0.26, -0.8]]) {
      const t = new T.Mesh(new T.TorusGeometry(rr, 0.035, 8, 48), laiton); t.rotation.x = Math.PI / 2; t.position.y = yy; g.add(t);
      const n = Math.round(rr * 22); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pos.push([Math.cos(a) * rr, yy - 0.24, Math.sin(a) * rr]); }
    }
    const im = new T.InstancedMesh(pend, mp, pos.length), o = new T.Object3D(); pos.forEach(([a, b, c], i) => { o.position.set(a, b, c); o.scale.setScalar(0.8 + alea() * 0.5); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); g.add(im);
    const h = GROTTE.h - y + 0.6; pose(new T.CylinderGeometry(0.025, 0.025, h, 6), laiton, 0, h / 2, 0, g, false);
    lueur(x, y - 0.3, z, r * 5.2, 0.55); lampe(x, y - 0.9, z, leger ? 22 : 30, 11);
    anime.push((t) => { g.rotation.y = Math.sin(t * 0.13 + x) * 0.12; });
  };
  lustre(0, -4.3, 4.9, 1.25); lustre(-8.2, 0.4, 4.3, 0.85); lustre(8.2, 0.4, 4.3, 0.85);
  if (!leger) lampe(0, 2.6, 8.4, 14, 9, "#ff9a62");

  // ---- Tabourets.
  const assise = new T.CylinderGeometry(0.27, 0.25, 0.1, 24), bague = new T.CylinderGeometry(0.28, 0.28, 0.03, 24), pied = new T.CylinderGeometry(0.045, 0.06, 0.52, 12), socle = new T.CylinderGeometry(0.2, 0.24, 0.04, 20);
  const tabouret = (x, z, ry, table) => { pose(assise, cuir, x, 0.6, z); pose(bague, laiton, x, 0.545, z); pose(pied, laiton, x, 0.28, z); pose(socle, laiton, x, 0.02, z); sieges.push({ x, z, ry, table }); };

  // ---- Blackjack : demi-lune, joueurs du côté de l'entrée, croupier du côté du fond.
  const tapisBJ = toile(1024, 512, (c, l, h) => {
    c.fillStyle = "#14633f"; c.fillRect(0, 0, l, h); c.strokeStyle = "rgba(244,214,150,.9)"; c.fillStyle = "rgba(244,214,150,.95)"; c.textAlign = "center"; c.lineWidth = 4;
    c.beginPath(); c.arc(l / 2, 0, 292, 0, Math.PI); c.stroke(); c.beginPath(); c.arc(l / 2, 0, 232, 0, Math.PI); c.stroke();
    c.font = "38px Limelight, serif"; const s = "BLACKJACK 3 POUR 2"; for (let i = 0; i < s.length; i++) { const a = Math.PI / 2 - (i - (s.length - 1) / 2) * -0.088; c.save(); c.translate(l / 2 + Math.cos(Math.PI - a) * 250, Math.sin(a) * 250); c.rotate(Math.PI / 2 - a); c.scale(1, 1); c.fillText(s[i], 0, 14); c.restore(); }
    for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i - 2) * 0.52; c.beginPath(); c.arc(l / 2 + Math.cos(a) * 385, Math.sin(a) * 385, 40, 0, 7); c.stroke(); }
  });
  const tableBJ = (x, z, nom) => {
    const g = new T.Group(); g.position.set(x, 0, z); scene.add(g);
    const demi = (r, h, m, y) => pose(new T.CylinderGeometry(r, r, h, 56, 1, false, -Math.PI / 2, Math.PI), m, 0, y, 0, g);
    demi(1.78, 0.13, bois, 0.86); const bord = pose(new T.TorusGeometry(1.72, 0.07, 10, 48, Math.PI), cuir, 0, 0.935, 0, g); bord.rotation.x = Math.PI / 2;
    const plateau = new T.CircleGeometry(1.68, 56, Math.PI, Math.PI), p = plateau.attributes.position, uv = plateau.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3.36 + 0.5, 1 + p.getY(i) / 1.68);
    const f = new T.Mesh(plateau, mat("#ffffff", { map: tapisBJ, roughness: 0.95 })); f.rotation.x = -Math.PI / 2; f.position.y = 0.932; f.receiveShadow = true; g.add(f);
    pose(new T.CylinderGeometry(0.34, 0.62, 0.8, 24), bois, 0, 0.4, 0.55, g); pose(new T.BoxGeometry(3.5, 0.62, 0.08), bois, 0, 0.55, 0.05, g);
    pose(new T.BoxGeometry(0.26, 0.17, 0.4), mat("#191a22", { roughness: 0.3 }), 1.18, 1.02, 0.3, g);
    jetons(g, -0.42, 0.955, 0.2);
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.56; tabouret(x + Math.sin(a) * 2.28, z + Math.cos(a) * 2.28, a + Math.PI, nom); }
    obstacles.push({ x, z: z + 0.55, r: 1.55 }, { x: x - 1, z: z + 0.35, r: 0.95 }, { x: x + 1, z: z + 0.35, r: 0.95 });
    croupiers.push({ x, z: z - 0.5, ry: 0 }); obstacles.push({ x, z: z - 0.5, r: 0.4 });
  };
  const croupiers = [];
  const COUL = ["#d8434e", "#f1ca57", "#2f6f9f", "#f5efe4", "#23232b"].map((c) => mat(c, { roughness: 0.45 })), jeton = new T.CylinderGeometry(0.052, 0.052, 0.018, 18);
  function jetons(g, x, y, z, n = 5) { for (let p = 0; p < n; p++) { const k = 5 + (p * 5) % 7, im = new T.InstancedMesh(jeton, COUL[p % 5], k), o = new T.Object3D(); for (let i = 0; i < k; i++) { o.position.set(x + p * 0.13 + (alea() - 0.5) * 0.008, y + i * 0.0185, z + (alea() - 0.5) * 0.008); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = true; g.add(im); } }
  tableBJ(-8.2, 0, "blackjack 1"); tableBJ(8.2, 0, "blackjack 2");

  // ---- Roulette : table ovale, cylindre à gauche, tapis de mises à droite.
  const ORDRE = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const couleur = (n) => n === 0 ? "#17724a" : ROUGES.has(n) ? "#b3202f" : "#17161c";
  {
    const g = new T.Group(); g.position.set(0, 0, -4.6); scene.add(g);
    const forme = (l, h) => { const s = new T.Shape(), r = h / 2; s.moveTo(-l / 2 + r, -r); s.lineTo(l / 2 - r, -r); s.absarc(l / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2); s.lineTo(-l / 2 + r, r); s.absarc(-l / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5); return s; };
    const dalle = (l, h, e, m, y) => { const o = pose(new T.ExtrudeGeometry(forme(l, h), { depth: e, bevelEnabled: false, curveSegments: 24 }), m, 0, y, 0, g); o.rotation.x = -Math.PI / 2; return o; };
    dalle(5, 2.2, 0.14, bois, 0.8); dalle(5.06, 2.26, 0.05, cuir, 0.91);
    const feutre = dalle(4.72, 1.92, 0.012, mat("#14633f", { roughness: 0.95 }), 0.955); feutre.castShadow = false;
    dalle(3.6, 1.3, 0.8, bois, 0);
    const tapis = toile(1400, 560, (c, l, h) => {
      c.fillStyle = "#14633f"; c.fillRect(0, 0, l, h); c.textAlign = "center"; c.textBaseline = "middle"; c.strokeStyle = "#f0d79c"; c.lineWidth = 4; const L = 100, H = 118;
      const case_ = (x, y, w, k, txt, fond) => { if (fond) { c.fillStyle = fond; c.fillRect(x, y, w, k); } c.strokeRect(x, y, w, k); c.fillStyle = "#fff6e3"; c.font = `${txt.length > 3 ? 40 : 50}px "Josefin Sans", sans-serif`; c.fillText(txt, x + w / 2, y + k / 2 + 4); };
      case_(4, 4, 90, H * 3, "0", couleur(0)); for (let n = 1; n <= 36; n++) case_(94 + Math.floor((n - 1) / 3) * L, 4 + (2 - (n - 1) % 3) * H, L, H, String(n), couleur(n));
      for (let i = 0; i < 3; i++) { case_(94 + 12 * L, 4 + i * H, 100, H, "2:1"); case_(94 + i * 4 * L, 4 + 3 * H, 4 * L, 88, ["1 à 12", "13 à 24", "25 à 36"][i]); }
      ["1-18", "Pair", "Rouge", "Noir", "Impair", "19-36"].forEach((s, i) => case_(94 + i * 2 * L, 92 + 3 * H, 2 * L, 100, s, i === 2 ? couleur(1) : i === 3 ? couleur(2) : null));
    });
    const f = new T.Mesh(new T.PlaneGeometry(2.75, 1.1), mat("#ffffff", { map: tapis, roughness: 0.95 })); f.rotation.x = -Math.PI / 2; f.position.set(0.72, 0.972, 0.12); f.receiveShadow = true; g.add(f);
    const cyl = new T.Group(); cyl.position.set(-1.52, 0.96, 0); g.add(cyl);
    const cuve = pose(new T.LatheGeometry([[0, 0.02], [0.5, 0.02], [0.6, 0.06], [0.72, 0.15], [0.8, 0.17], [0.82, 0.13], [0.82, 0]].map(([x, y]) => new T.Vector2(x, y)), 64), bois, 0, 0, 0, cyl); cuve.material = mat("#6b3420", { roughness: 0.25, side: T.DoubleSide });
    const roue = new T.Group(); cyl.add(roue);
    const cases = toile(1024, 1024, (c, l) => { const r = l / 2, pas = Math.PI * 2 / 37; c.translate(r, r); ORDRE.forEach((n, i) => { c.save(); c.rotate(i * pas); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, -pas / 2 - Math.PI / 2, pas / 2 - Math.PI / 2); c.fillStyle = couleur(n); c.fill(); c.strokeStyle = "#e2b062"; c.lineWidth = 4; c.stroke(); c.fillStyle = "#fff6e3"; c.textAlign = "center"; c.font = '600 44px "Josefin Sans", sans-serif'; c.fillText(String(n), 0, -r + 58); c.restore(); }); c.beginPath(); c.arc(0, 0, r * 0.62, 0, 7); c.fillStyle = "#6b3420"; c.fill(); c.stroke(); });
    const d = new T.Mesh(new T.CircleGeometry(0.6, 64), mat("#ffffff", { map: cases, roughness: 0.35 })); d.rotation.x = -Math.PI / 2; d.position.y = 0.075; roue.add(d);
    pose(new T.ConeGeometry(0.16, 0.16, 24), laiton, 0, 0.16, 0, roue); pose(new T.SphereGeometry(0.045, 16, 12), laiton, 0, 0.27, 0, roue); for (let i = 0; i < 4; i++) { const b = pose(new T.CylinderGeometry(0.014, 0.014, 0.42, 8), laiton, 0, 0.17, 0, roue); b.rotation.set(0, i * Math.PI / 4, Math.PI / 2); }
    const bille = pose(new T.SphereGeometry(0.026, 14, 10), mat("#ffffff", { roughness: 0.1, emissive: "#777777" }), 0.52, 0.11, 0, cyl);
    anime.push((t) => { roue.rotation.y = t * 0.35; bille.position.set(Math.cos(-t * 0.35) * 0.47, 0.105, Math.sin(-t * 0.35) * 0.47); });
    jetons(g, 1.6, 0.97, -0.72); jetons(g, 0.3, 0.97, -0.72, 4);
    [[-0.95, 1.55, Math.PI], [0, 1.55, Math.PI], [0.95, 1.55, Math.PI], [1.9, 1.45, Math.PI + 0.35], [-1.9, 1.45, Math.PI - 0.35], [2.95, 0.1, -Math.PI / 2]].forEach(([x, z, ry]) => tabouret(x, z - 4.6, ry, "roulette"));
    for (const x of [-1.5, -0.5, 0.5, 1.5]) obstacles.push({ x, z: -4.6, r: 1.12 });
    croupiers.push({ x: 0.7, z: -6.15, ry: 0 }); obstacles.push({ x: 0.7, z: -6.15, r: 0.4 });
  }

  // ---- L'entrée : galerie de mine, rails et wagonnet de sel.
  {
    const z0 = GROTTE.b - 0.7, noir = new T.Mesh(new T.PlaneGeometry(3.1, 3), new T.MeshBasicMaterial({ color: "#0c0406" })); noir.position.set(0, 1.5, z0 + 0.12); noir.rotation.y = Math.PI; scene.add(noir);
    for (const x of [-1.6, 1.6]) pose(new T.BoxGeometry(0.32, 3.1, 0.36), bois, x, 1.55, z0); const linteau = pose(new T.BoxGeometry(4.1, 0.38, 0.42), bois, 0, 3.2, z0); linteau.rotation.z = 0.02;
    const enseigne = toile(1024, 256, (c, l, h) => { c.clearRect(0, 0, l, h); c.font = "150px Limelight, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.shadowColor = "#ff7a3c"; c.shadowBlur = 34; c.fillStyle = "#ffd9a8"; c.fillText("La Saline", l / 2, h / 2); c.fillText("La Saline", l / 2, h / 2); });
    for (const [x, y, z, ry, s] of [[0, 4.15, z0 - 0.5, Math.PI, 1], [0, 3.2, -GROTTE.b + 1.15, 0, 1.45]]) { const e = new T.Mesh(new T.PlaneGeometry(3.6 * s, 0.9 * s), new T.MeshBasicMaterial({ map: enseigne, transparent: true, fog: false, depthWrite: false })); e.position.set(x, y, z); e.rotation.y = ry; scene.add(e); }
    const wx = -3.9, wz = 8.2, w = new T.Group(); w.position.set(wx, 0, wz); w.rotation.y = 0.5; scene.add(w); const fer = mat("#4b4648", { roughness: 0.5, metalness: 0.5 });
    for (const x of [-0.42, 0.42]) pose(new T.BoxGeometry(0.07, 0.07, 3), fer, x, 0.06, 0, w); for (let i = 0; i < 5; i++) pose(new T.BoxGeometry(1.25, 0.05, 0.16), bois, 0, 0.025, -1.2 + i * 0.6, w);
    const caisse = new T.CylinderGeometry(0.86, 0.6, 0.72, 4, 1); caisse.rotateY(Math.PI / 4); caisse.scale(0.85, 1, 1.2); pose(caisse, fer, 0, 0.72, 0, w);
    for (const [x, z] of [[-0.42, -0.45], [0.42, -0.45], [-0.42, 0.45], [0.42, 0.45]]) { const r = pose(new T.CylinderGeometry(0.19, 0.19, 0.08, 18), fer, x, 0.27, z, w); r.rotation.z = Math.PI / 2; }
    const tas = mat("#ffd9cc", { flatShading: true, roughness: 0.35, emissive: "#7a2c1c", emissiveIntensity: 0.4 }); for (let i = 0; i < 12; i++) { const b = pose(new T.DodecahedronGeometry(0.16 + alea() * 0.15, 0), tas, (alea() - 0.5) * 0.7, 1.08 + alea() * 0.18, (alea() - 0.5) * 0.95, w); b.rotation.set(alea() * 3, alea() * 3, 0); }
    obstacles.push({ x: wx, z: wz, r: 0.95 });
  }

  // ---- Poussière de sel en suspension.
  if (!leger) {
    const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (alea() - 0.5) * 24; p[i * 3 + 1] = alea() * 5; p[i * 3 + 2] = (alea() - 0.5) * 18; }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); const pts = new T.Points(g, new T.PointsMaterial({ color: "#ffd9b8", size: 0.028, transparent: true, opacity: 0.55, depthWrite: false })); scene.add(pts);
    anime.push((t) => { pts.position.set(Math.sin(t * 0.07) * 0.8, Math.sin(t * 0.11) * 0.3, Math.cos(t * 0.05) * 0.8); });
  }

  // Garde un disque de rayon r dans la salle et hors des tables. Modifie p.
  function contenir(p, r) {
    for (const o of obstacles) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r; if (d < m && d > 1e-5) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; } }
    const A = GROTTE.a * 0.9 - r, B = GROTTE.b * 0.87 - r, k = Math.hypot(p.x / A, p.z / B); if (k > 1) { p.x /= k; p.z /= k; }
    return p;
  }
  return { sieges, croupiers, contenir, soleil, tour: (t) => { for (const f of anime) f(t); } };
}
