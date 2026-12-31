// La salle de jeu : tapis, blackjacks, roulette, bar, wagonnet, lustres.
import * as T from "three";
import { bruit, toile, fusionner, JOSEFIN, LIMELIGHT } from "casino/atelier";
import { PIECES, GALERIES } from "casino/plan";

const q = PIECES[0];
export const JEU = {
  hemi: 0.8, soleil: 1.7,
  lampes: [[0, 4.2, -4.2, 32, 13], [-9.6, 3.7, 0.6, 30, 12], [9.6, 3.7, 0.6, 30, 12], [-8.6, 2.7, 9, 16, 9, "#ff9a62"]],
};
export function salleDeJeu(A) {
  const { leger, alea, mat, pose, lueur, tabouret, anime, obstacles, croupiers, bois, laiton, cuir, acajou, capiton, sombre, verre, selLumineux } = A;

  // ---- Tapis : éventails art déco, or sur couleur.
  {
    // Motif d'éventails art déco, or sur bordeaux.
    const eventails = (c, x0, y0, l, h, fond) => {
      c.fillStyle = fond; c.fillRect(x0, y0, l, h); c.strokeStyle = "rgba(226,170,92,.62)"; c.lineWidth = 2.5; const r = 32;
      for (let y = y0 + h + r, k = 0; y > y0 - r; y -= r, k++) for (let x = x0 - r + (k % 2 ? r : 0); x < x0 + l + r; x += r * 2) for (const q of [1, 0.68, 0.36]) { c.beginPath(); c.arc(x, y, r * q, Math.PI, 0); c.stroke(); }
    };
    // Le chemin part de l'entrée jusqu'à la roulette.
    const long = 13, chemin = toile(256, 1280, (c, l, h) => { eventails(c, 0, 0, l, h, "#5c1024"); c.strokeStyle = "#dba251"; c.lineWidth = 10; c.strokeRect(12, 12, l - 24, h - 24); });
    const t = pose(new T.PlaneGeometry(2.6, long), mat("#ffffff", { map: chemin, roughness: 0.95 }), 0, 0.012, 6.4, A.ici, false); t.rotation.x = -Math.PI / 2;
    const rond = (x, z, r, fond) => {
      const m = toile(768, 768, (c, l) => { c.beginPath(); c.arc(l / 2, l / 2, l / 2, 0, 7); c.clip(); eventails(c, 0, 0, l, l, fond); c.strokeStyle = "#dba251"; c.lineWidth = 12; c.beginPath(); c.arc(l / 2, l / 2, l / 2 - 16, 0, 7); c.stroke(); });
      const o = pose(new T.CircleGeometry(r, 64), mat("#ffffff", { map: m, roughness: 0.95 }), x, 0.018, z, A.ici, false); o.rotation.x = -Math.PI / 2;
    };
    rond(0, -4.3, 4.3, "#4d1230"); rond(-9.6, 0.5, 3.9, "#123c36"); rond(9.6, 0.5, 3.9, "#123c36");
  }

  // ---- Blackjack : grande demi-lune, joueurs du côté de l'entrée, croupier du côté du fond.
  const RT = 2.3, ANGLES = [-2, -1, 0, 1, 2].map((i) => i * 0.53);      // rayon de la table, place de chaque joueur
  const tapisBJ = toile(leger ? 1024 : 2048, leger ? 512 : 1024, (c, l, h) => {
    c.scale(l / 2048, l / 2048); const or = "#ecc98a", X = 1024, M = 1024 / RT, arc = (r, e) => { c.lineWidth = e; c.beginPath(); c.arc(X, 0, r, 0, Math.PI); c.stroke(); };
    const g = c.createRadialGradient(X, 260, 80, X, 260, 1100); g.addColorStop(0, "#1c7d52"); g.addColorStop(0.6, "#146040"); g.addColorStop(1, "#0b3a28"); c.fillStyle = g; c.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 5000; i++) { c.fillStyle = alea() > 0.5 ? "rgba(255,255,255,.035)" : "rgba(0,0,0,.05)"; c.fillRect(alea() * 2048, alea() * 1024, 3, 3); }
    c.strokeStyle = c.fillStyle = or; c.textAlign = "center"; c.textBaseline = "middle"; arc(2.04 * M, 6); arc(2.0 * M, 2);
    // Texte posé sur un arc, lisible depuis les places des joueurs.
    const courbe = (s, r, police, pas) => { c.font = police; const w = [...s].map((k) => c.measureText(k).width + pas), tot = w.reduce((a, b) => a + b, 0); let q = -tot / 2; [...s].forEach((k, i) => { const a = (q + w[i] / 2) / r; q += w[i]; c.save(); c.translate(X + Math.sin(a) * r, Math.cos(a) * r); c.rotate(-a); c.fillText(k, 0, 0); c.restore(); }); };
    c.fillStyle = "rgba(8,40,28,.55)"; c.beginPath(); c.arc(X, 0, 1.24 * M, 0, Math.PI); c.arc(X, 0, 0.94 * M, Math.PI, 0, true); c.fill(); c.fillStyle = or; arc(1.24 * M, 4); arc(0.94 * M, 4);
    courbe("BLACKJACK PAIE 3 POUR 2", 1.09 * M, "72px Limelight, serif", 7); courbe("LE CROUPIER RESTE À 17", 0.8 * M, '600 30px "Josefin Sans", sans-serif', 6);
    for (const a of ANGLES) { c.save(); c.translate(X, 0); c.rotate(-a); c.translate(0, 1.76 * M); c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 64, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 53, 0, 7); c.stroke(); c.beginPath(); for (const [x, y] of [[0, -30], [21, -8], [12, 28], [-12, 28], [-21, -8]]) c.lineTo(x, y); c.closePath(); c.fill(); c.restore(); }
    c.lineWidth = 3; for (const x of [-92, 4]) c.strokeRect(X + x, 150, 88, 124);
  });
  // Cartes à jouer : figure dessinée sur une petite toile, dos commun aux couleurs de la maison.
  const carton = new T.BoxGeometry(0.21, 0.004, 0.3), tranche = mat("#f4ead9"), cartes = {};
  const face = (s) => cartes[s] ??= mat("#ffffff", { roughness: 0.6, map: toile(136, 192, (c, l, h) => {
    if (s === "dos") { c.fillStyle = "#f7efe0"; c.fillRect(0, 0, l, h); c.fillStyle = "#7c1a30"; c.fillRect(9, 9, l - 18, h - 18); c.strokeStyle = "#e2b062"; c.lineWidth = 3; for (let i = -h; i < l; i += 22) { c.save(); c.beginPath(); c.rect(14, 14, l - 28, h - 28); c.clip(); c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); c.restore(); } return; }
    c.fillStyle = "#fffaf0"; c.fillRect(0, 0, l, h); c.fillStyle = "♥♦".includes(s.at(-1)) ? "#c01f35" : "#1b1a22"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = '700 50px "Josefin Sans", sans-serif'; c.fillText(s.slice(0, -1), 34, 38); c.font = "84px serif"; c.fillText(s.at(-1) + "\uFE0E", l / 2 + 12, h / 2 + 26);
  }) });
  const carte = (g, s, x, z, ry, etage = 0) => { const o = new T.Mesh(carton, [tranche, tranche, face(s), face("dos"), tranche, tranche]); o.position.set(x, 0.962 + etage * 0.005, z); o.rotation.y = ry; o.receiveShadow = true; g.add(o); };
  const COUL = ["#d8434e", "#f1ca57", "#2f6f9f", "#f5efe4", "#23232b"].map((c) => mat(c, { roughness: 0.45 })), jeton = new T.CylinderGeometry(0.052, 0.052, 0.018, 18);
  function jetons(g, x, y, z, n = 5) { for (let p = 0; p < n; p++) pile(g, x + p * 0.13, y, z, p % 5, 5 + (p * 5) % 7); }
  function pile(g, x, y, z, couleur, k) { const im = new T.InstancedMesh(jeton, COUL[couleur], k), o = new T.Object3D(); for (let i = 0; i < k; i++) { o.position.set(x + (alea() - 0.5) * 0.008, y + i * 0.0185, z + (alea() - 0.5) * 0.008); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = true; g.add(im); }

  const demiTour = (profil, m, g) => { const o = pose(new T.LatheGeometry(profil.map(([r, y]) => new T.Vector2(r, y)), leger ? 40 : 72, -Math.PI / 2, Math.PI), m, 0, 0, 0, g); return o; };
  const arcLaiton = (r, y, e, g) => { const o = pose(new T.TorusGeometry(r, e, 8, 64, Math.PI), laiton, 0, y, 0, g); o.rotation.x = Math.PI / 2; return o; };
  const tableBJ = (x, z, nom, mains) => {
    const g = new T.Group(); g.position.set(x, 0, z); A.ici.add(g);
    // Plateau : ceinture d'acajou galbée, filets de laiton, accoudoir capitonné.
    demiTour([[0, 0.66], [1.5, 0.66], [2.0, 0.7], [2.16, 0.76], [2.24, 0.84], [2.36, 0.88], [2.36, 0.92]], acajou, g);
    demiTour([[2.04, 0.94], [2.07, 0.985], [2.15, 1.012], [2.27, 1.012], [2.37, 0.985], [2.41, 0.94], [2.38, 0.9]], capiton, g);
    arcLaiton(2.045, 0.957, 0.013, g); arcLaiton(2.37, 0.885, 0.017, g); arcLaiton(2.13, 0.75, 0.014, g);
    const plateau = new T.CircleGeometry(2.06, 72, Math.PI, Math.PI), p = plateau.attributes.position, uv = plateau.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * RT) + 0.5, 1 + p.getY(i) / RT);
    const f = new T.Mesh(plateau, mat("#ffffff", { map: tapisBJ, roughness: 0.95 })); f.rotation.x = -Math.PI / 2; f.position.y = 0.955; f.receiveShadow = true; g.add(f);
    // Côté croupier : traverse droite et panneau.
    pose(new T.BoxGeometry(4.8, 0.13, 0.14), acajou, 0, 0.915, -0.05, g); pose(new T.BoxGeometry(4.78, 0.02, 0.05), laiton, 0, 0.985, -0.02, g); pose(new T.BoxGeometry(4.3, 0.2, 0.06), acajou, 0, 0.76, 0.03, g);
    // Deux pieds taillés dans le sel, éclairés de l'intérieur.
    for (const s of [-1, 1]) {
      const bloc = new T.CylinderGeometry(0.3, 0.4, 0.5, 9, 3), q = bloc.attributes.position; for (let i = 0; i < q.count; i++) { const b = 1 + 0.17 * bruit(q.getX(i) * 6 + s, q.getY(i) * 7, q.getZ(i) * 6); q.setX(i, q.getX(i) * b); q.setZ(i, q.getZ(i) * b); } bloc.computeVertexNormals();
      pose(bloc, selLumineux, s * 1.05, 0.37, 0.85, g); pose(new T.CylinderGeometry(0.5, 0.56, 0.12, 28), acajou, s * 1.05, 0.06, 0.85, g); pose(new T.CylinderGeometry(0.44, 0.34, 0.08, 28), laiton, s * 1.05, 0.63, 0.85, g); const b = pose(new T.TorusGeometry(0.49, 0.018, 8, 32), laiton, s * 1.05, 0.125, 0.85, g); b.rotation.x = Math.PI / 2;
      lueur(x + s * 1.05, 0.35, z + 0.85, 1.9, 0.5);
    }
    // Repose-pieds.
    arcLaiton(1.95, 0.2, 0.024, g); for (const a of [-1.3, -0.8, -0.27, 0.27, 0.8, 1.3]) pose(new T.CylinderGeometry(0.014, 0.02, 0.2, 8), laiton, Math.sin(a) * 1.95, 0.1, Math.cos(a) * 1.95, g);
    // Banque du croupier : sept rangées de jetons couchés.
    pose(new T.BoxGeometry(1.02, 0.03, 0.4), sombre, 0, 0.963, 0.24 - 0.04, g); for (const s of [-1, 1]) pose(new T.BoxGeometry(0.03, 0.06, 0.4), laiton, s * 0.52, 0.985, 0.2, g);
    { const N = 18, im = new T.InstancedMesh(jeton, mat("#ffffff", { roughness: 0.45 }), 7 * N), o = new T.Object3D(), c = new T.Color(); let k = 0; for (let i = 0; i < 7; i++) for (let j = 0; j < N; j++) { o.position.set((i - 3) * 0.138, 1.0, 0.03 + j * 0.0195); o.rotation.set(Math.PI / 2, 0, 0); o.scale.setScalar(1.15); o.updateMatrix(); im.setMatrixAt(k, o.matrix); im.setColorAt(k++, c.set(j % 6 === 5 ? "#fff6e6" : ["#d8434e", "#2f6f9f", "#23232b", "#f1ca57", "#23232b", "#2f6f9f", "#d8434e"][i])); } g.add(im); }
    // Sabot à droite, défausse à gauche.
    const sabot = new T.Group(); sabot.position.set(1.28, 0.955, 0.42); sabot.rotation.y = -0.45; g.add(sabot); const caisse = pose(new T.BoxGeometry(0.27, 0.2, 0.46), sombre, 0, 0.1, 0, sabot); caisse.rotation.x = 0.12; pose(new T.BoxGeometry(0.29, 0.03, 0.05), laiton, 0, 0.045, 0.25, sabot); pose(new T.BoxGeometry(0.17, 0.004, 0.2), face("dos"), 0, 0.02, 0.32, sabot, false);
    const def = new T.Group(); def.position.set(-1.28, 0.955, 0.42); def.rotation.y = 0.45; g.add(def); pose(new T.BoxGeometry(0.17, 0.09, 0.24), [tranche, tranche, face("dos"), tranche, tranche, tranche], 0, 0.045, 0, def); pose(new T.BoxGeometry(0.23, 0.2, 0.3), verre, 0, 0.1, 0, def, false);
    // Une main en cours, pour l'ambiance : le vrai jeu la remplacera à l'étape blackjack.
    carte(g, mains[0], -0.13, 0.56, 0); carte(g, "dos", 0.13, 0.56, 0);
    mains.slice(1).forEach(([place, un, deux, couleur, k]) => { const a = ANGLES[place], s = Math.sin(a), co = Math.cos(a); carte(g, un, s * 1.46 - co * 0.06, co * 1.46 + s * 0.06, a); carte(g, deux, s * 1.4 + co * 0.07, co * 1.4 - s * 0.07, a - 0.06, 1); pile(g, s * 1.76, 0.965, co * 1.76, couleur, k); });
    // Porte-verres entre les places, et deux verres oubliés.
    [-1.5, -0.5, 0.5, 1.5].forEach((i, n) => { const a = i * 0.53, px = Math.sin(a) * 2.22, pz = Math.cos(a) * 2.22; const an = pose(new T.TorusGeometry(0.068, 0.012, 8, 24), laiton, px, 1.016, pz, g); an.rotation.x = Math.PI / 2; const creux = new T.Mesh(new T.CircleGeometry(0.066, 20), sombre); creux.rotation.x = -Math.PI / 2; creux.position.set(px, 1.015, pz); g.add(creux); if (n % 3 === 0) { pose(new T.CylinderGeometry(0.052, 0.045, 0.15, 14), verre, px, 1.09, pz, g, false); pose(new T.CylinderGeometry(0.046, 0.043, 0.07, 14), mat("#c96a1e", { roughness: 0.2, emissive: "#6b2c06" }), px, 1.055, pz, g, false); } });
    // Plaque des mises.
    const plaque = toile(256, 128, (c, l, h) => { c.fillStyle = "#1a1016"; c.fillRect(0, 0, l, h); c.strokeStyle = "#e2b062"; c.lineWidth = 7; c.strokeRect(8, 8, l - 16, h - 16); c.fillStyle = "#ffe2b4"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = '600 30px "Josefin Sans", sans-serif'; c.fillText("MISES", l / 2, 42); c.font = "44px Limelight, serif"; c.fillText("10 à 100", l / 2, 86); });
    const pl = pose(new T.BoxGeometry(0.34, 0.17, 0.015), [laiton, laiton, laiton, laiton, new T.MeshBasicMaterial({ map: plaque }), laiton], -0.84, 1.045, 0.26, g); pl.rotation.set(-0.28, 0.2, 0);

    for (const a of ANGLES) tabouret(x + Math.sin(a) * 2.86, z + Math.cos(a) * 2.86, a + Math.PI, nom);
    obstacles.push({ x, z: z + 0.65, r: 1.72 }); for (const s of [-1, 1]) obstacles.push({ x: x + s * 1.4, z: z + 0.5, r: 1.02 }, { x: x + s, z: z + 1, r: 1 });
    croupiers.push({ x, z: z - 0.55, ry: 0 }); obstacles.push({ x, z: z - 0.55, r: 0.4 });
  };
  tableBJ(-9.6, -0.6, "blackjack 1", ["9♦", [1, "K♠", "5♥", 0, 4], [3, "A♥", "Q♣", 1, 7]]); tableBJ(9.6, -0.6, "blackjack 2", ["6♣", [0, "8♠", "8♦", 2, 3], [2, "10♥", "7♣", 0, 6]]);

  // ---- Roulette : table ovale, cylindre à gauche, tapis de mises à droite.
  const ORDRE = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const couleur = (n) => n === 0 ? "#17724a" : ROUGES.has(n) ? "#b3202f" : "#17161c";
  {
    const g = new T.Group(); g.position.set(0, 0, -4.6); A.ici.add(g);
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
    const roue = A.vif(new T.Group()); cyl.add(roue);
    const cases = toile(1024, 1024, (c, l) => { const r = l / 2, pas = Math.PI * 2 / 37; c.translate(r, r); ORDRE.forEach((n, i) => { c.save(); c.rotate(i * pas); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r, -pas / 2 - Math.PI / 2, pas / 2 - Math.PI / 2); c.fillStyle = couleur(n); c.fill(); c.strokeStyle = "#e2b062"; c.lineWidth = 4; c.stroke(); c.fillStyle = "#fff6e3"; c.textAlign = "center"; c.font = '600 44px "Josefin Sans", sans-serif'; c.fillText(String(n), 0, -r + 58); c.restore(); }); c.beginPath(); c.arc(0, 0, r * 0.62, 0, 7); c.fillStyle = "#6b3420"; c.fill(); c.stroke(); });
    const d = new T.Mesh(new T.CircleGeometry(0.6, 64), mat("#ffffff", { map: cases, roughness: 0.35 })); d.rotation.x = -Math.PI / 2; d.position.y = 0.075; roue.add(d);
    pose(new T.ConeGeometry(0.16, 0.16, 24), laiton, 0, 0.16, 0, roue); pose(new T.SphereGeometry(0.045, 16, 12), laiton, 0, 0.27, 0, roue); for (let i = 0; i < 4; i++) { const b = pose(new T.CylinderGeometry(0.014, 0.014, 0.42, 8), laiton, 0, 0.17, 0, roue); b.rotation.set(0, i * Math.PI / 4, Math.PI / 2); }
    const bille = A.vif(pose(new T.SphereGeometry(0.026, 14, 10), mat("#ffffff", { roughness: 0.1, emissive: "#777777" }), 0.52, 0.11, 0, cyl));
    fusionner(roue); anime.push((t) => { roue.rotation.y = t * 0.35; bille.position.set(Math.cos(-t * 0.35) * 0.47, 0.105, Math.sin(-t * 0.35) * 0.47); });
    jetons(g, 1.6, 0.97, -0.72); jetons(g, 0.3, 0.97, -0.72, 4);
    [[-0.95, 1.55, Math.PI], [0, 1.55, Math.PI], [0.95, 1.55, Math.PI], [1.9, 1.45, Math.PI + 0.35], [-1.9, 1.45, Math.PI - 0.35], [2.95, 0.1, -Math.PI / 2]].forEach(([x, z, ry]) => tabouret(x, z - 4.6, ry, "roulette"));
    for (const x of [-1.5, -0.5, 0.5, 1.5]) obstacles.push({ x, z: -4.6, r: 1.12 });
    croupiers.push({ x: 0.7, z: -6.15, ry: 0 }); obstacles.push({ x: 0.7, z: -6.15, r: 0.4 });
  }


  // ---- Le bar, courbé le long de la paroi.
  {
    const c0 = 2.02, c1 = 2.6, sur = (a, k) => [q.x + Math.cos(a) * q.a * k, q.z + Math.sin(a) * q.b * k];
    // Ruban vertical ou horizontal qui suit la paroi, entre deux distances et deux hauteurs.
    const ruban = (k1, k2, y1, y2, m) => { const n = 22, p = [], i = []; for (let e = 0; e <= n; e++) { const a = c0 + (c1 - c0) * e / n, [xa, za] = sur(a, k1), [xb, zb] = sur(a, k2); p.push(xa, y1, za, xb, y1, zb, xb, y2, zb, xa, y2, za); if (e < n) for (let f = 0; f < 4; f++) { const o = e * 4, g = (f + 1) % 4; i.push(o + f, o + g, o + 4 + g, o + f, o + 4 + g, o + 4 + f); } } const d = n * 4; i.push(0, 2, 1, 0, 3, 2, d, d + 1, d + 2, d, d + 2, d + 3); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(i); const plat = g.toNonIndexed(); plat.computeVertexNormals(); return pose(plat, m); };
    ruban(0.735, 0.785, 0, 1.0, acajou); ruban(0.715, 0.8, 1.0, 1.07, bois); ruban(0.713, 0.718, 0.99, 1.08, laiton); ruban(0.728, 0.735, 0.16, 0.2, laiton);
    // Étagères et bouteilles éclairées par-derrière.
    ruban(0.93, 0.945, 0, 2.7, acajou); const fond = new T.MeshBasicMaterial({ color: "#ffb56b", fog: false }); for (const y of [1.15, 1.7, 2.25]) { ruban(0.89, 0.935, y, y + 0.04, bois); ruban(0.922, 0.929, y + 0.05, y + 0.42, fond); }
    const corps = new T.CylinderGeometry(0.045, 0.05, 0.22, 10); corps.translate(0, 0.11, 0); const col = new T.CylinderGeometry(0.016, 0.026, 0.13, 8); col.translate(0, 0.28, 0); const n = 96, mb = mat("#ffffff", { transparent: true, opacity: 0.86, roughness: 0.1 }), o = new T.Object3D(), teinte = new T.Color();
    for (const g of [corps, col]) { const im = new T.InstancedMesh(g, mb, n); for (let i = 0; i < n; i++) { const [x, z] = sur(c0 + 0.03 + (c1 - c0 - 0.06) * ((i % 32) + 0.5) / 32, 0.907), e = 0.85 + ((i * 7) % 5) * 0.075; o.position.set(x, [1.19, 1.74, 2.29][Math.floor(i / 32)], z); o.scale.set(e, e, e); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, teinte.set(["#3f6b3a", "#b5651d", "#e9d9b8", "#7a1f2b", "#d9a441", "#2f5d73"][(i * 5) % 6])); } A.ici.add(im); }
    // Une salière géante : la boisson de la maison.
    const [sx, sz] = sur(2.13, 0.757); pose(new T.CylinderGeometry(0.1, 0.13, 0.34, 8), verre, sx, 1.24, sz, A.ici, false); pose(new T.CylinderGeometry(0.095, 0.12, 0.2, 8), mat("#fff6ef", { roughness: 0.9 }), sx, 1.18, sz, A.ici, false); pose(new T.SphereGeometry(0.105, 16, 8, 0, 7, 0, 1.57), laiton, sx, 1.4, sz);
    for (let i = 0; i < 4; i++) { const a = c0 + 0.09 + i * 0.135, [x, z] = sur(a, 0.665), [cx, cz] = sur(a, 0.76); tabouret(x, z, Math.atan2(cx - x, cz - z), "bar"); }
    for (let i = 0; i <= 8; i++) { const [x, z] = sur(c0 + (c1 - c0) * i / 8, 0.77); obstacles.push({ x, z, r: 0.62 }); }
    const am = 2.31, [bx, bz] = sur(am, 0.85), [rx, rz] = sur(am, 0.6); croupiers.push({ x: bx, z: bz, ry: Math.atan2(rx - bx, rz - bz), nom: "chef", teint: 4 });
    const [ex, ez] = sur(am, 0.915); A.enseigne("Bar", ex, 3.25, ez, Math.atan2(rx - ex, rz - ez), 1.15, "#ffe0ec", "#ff3d7a"); lueur(ex, 3.2, ez, 4, 0.4, "#ff9ab8");
  }

  // ---- L'enseigne de la maison et le wagonnet de sel.
  A.enseigne("La Saline", 0, 4, -q.b + 1.5, 0, 1.9); A.enseigne("Sortie", 0, 3.6, GALERIES[3].z - 0.8, Math.PI, 0.95);
  {
    const wx = 6.2, wz = 9.4, w = A.groupe(wx, wz, -0.7), fer = mat("#4b4648", { roughness: 0.5, metalness: 0.5 });
    for (const x of [-0.42, 0.42]) pose(new T.BoxGeometry(0.07, 0.07, 3), fer, x, 0.06, 0, w); for (let i = 0; i < 5; i++) pose(new T.BoxGeometry(1.25, 0.05, 0.16), bois, 0, 0.025, -1.2 + i * 0.6, w);
    const caisse = new T.CylinderGeometry(0.86, 0.6, 0.72, 4, 1); caisse.rotateY(Math.PI / 4); caisse.scale(0.85, 1, 1.2); pose(caisse, fer, 0, 0.72, 0, w);
    for (const [x, z] of [[-0.42, -0.45], [0.42, -0.45], [-0.42, 0.45], [0.42, 0.45]]) { const r = pose(new T.CylinderGeometry(0.19, 0.19, 0.08, 18), fer, x, 0.27, z, w); r.rotation.z = Math.PI / 2; }
    const tas = mat("#ffd9cc", { flatShading: true, roughness: 0.35, emissive: "#7a2c1c", emissiveIntensity: 0.4 }); for (let i = 0; i < 12; i++) { const b = pose(new T.DodecahedronGeometry(0.16 + alea() * 0.15, 0), tas, (alea() - 0.5) * 0.7, 1.08 + alea() * 0.18, (alea() - 0.5) * 0.95, w); b.rotation.set(alea() * 3, alea() * 3, 0); }
    obstacles.push({ x: wx, z: wz, r: 0.95 });
  }

  // ---- Lampes de sel au pied des parois, lustres, poussière de sel.
  for (const [an, s] of [[0.42, 0.6], [0.95, 0.55], [2.85, 0.55], [3.62, 0.6], [4.1, 0.5], [4.45, 0.55], [4.95, 0.55], [5.75, 0.6], [6.15, 0.5]]) A.lampeDeSel(q.x + Math.cos(an) * q.a * 0.93, q.z + Math.sin(an) * q.b * 0.93, s);
  A.lustre(0, -4.3, 5.2, 1.35, q.h); A.lustre(-9.6, 0.5, 4.6, 0.9, q.h - 0.8); A.lustre(9.6, 0.5, 4.6, 0.9, q.h - 0.8);
  if (!leger) {
    const n = 300, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (alea() - 0.5) * 30; p[i * 3 + 1] = alea() * 5; p[i * 3 + 2] = (alea() - 0.5) * 22; }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); const pts = new T.Points(g, new T.PointsMaterial({ color: "#ffd9b8", size: 0.028, transparent: true, opacity: 0.55, depthWrite: false })); A.ici.add(pts);
    anime.push((t) => { pts.position.set(Math.sin(t * 0.07) * 0.8, Math.sin(t * 0.11) * 0.3, Math.cos(t * 0.05) * 0.8); });
  }
}
