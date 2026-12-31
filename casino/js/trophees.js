// La salle des trophées : ceux de la semaine sur leurs socles, les records du groupe, et la statue du troll du mois.
import * as T from "three";
import { toile, paragraphe, fusionner, bruit, JOSEFIN, LIMELIGHT } from "casino/atelier";
import { PIECES } from "casino/plan";

const q = PIECES[2];
export const TROPHEES = { hemi: 0.6, soleil: 1.1, lampes: [[q.x, 4.6, q.z - 0.4, 34, 12, "#ffd9a0"], [q.x - 6, 3.4, q.z - 2.4, 18, 9, "#ffc27a"], [q.x + 6, 3.4, q.z - 2.4, 18, 9, "#ffc27a"], [q.x, 3, q.z + 5, 12, 9, "#ff9a62"]] };
export const STATUE = { x: q.x, z: q.z - 0.9, y: 1.16, echelle: 1.75 };

// Silhouettes des trophées, dans un carré de 2 sur 2. Les noms sont ceux du champ « signe » du rapport.
const rond = (x, y, r) => { const s = new T.Shape(); s.absarc(x, y, r, 0, Math.PI * 2); return s; }, trou = (s, x, y, r) => { const p = new T.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(p); }, poly = (l) => { const s = new T.Shape(); l.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const FORMES = {
  couronne: () => [poly([[-0.9, -0.6], [0.9, -0.6], [1, 0.6], [0.45, 0.05], [0, 0.85], [-0.45, 0.05], [-1, 0.6]]), rond(0, 0.95, 0.13), rond(-1, 0.7, 0.12), rond(1, 0.7, 0.12)],
  carre: () => { const s = poly([[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]), t = new T.Path(); [[-0.45, -0.45], [-0.45, 0.45], [0.45, 0.45], [0.45, -0.45]].forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y))); s.holes.push(t); return [s]; },
  coeur: () => { const s = new T.Shape(); s.moveTo(0, -0.9); s.bezierCurveTo(-1.5, 0.1, -0.95, 1.15, 0, 0.45); s.bezierCurveTo(0.95, 1.15, 1.5, 0.1, 0, -0.9); return [s]; },
  crane: () => { const s = new T.Shape(); s.moveTo(-0.42, -0.9); s.lineTo(0.42, -0.9); s.lineTo(0.42, -0.45); s.bezierCurveTo(1.25, -0.2, 1.05, 1, 0, 1); s.bezierCurveTo(-1.05, 1, -1.25, -0.2, -0.42, -0.45); trou(s, -0.36, 0.15, 0.22); trou(s, 0.36, 0.15, 0.22); trou(s, 0, -0.24, 0.09); return [s]; },
  fantome: () => { const s = new T.Shape(); s.moveTo(-0.75, -0.9); s.lineTo(-0.75, 0.25); s.absarc(0, 0.25, 0.75, Math.PI, 0, true); s.lineTo(0.75, -0.9); s.lineTo(0.38, -0.6); s.lineTo(0, -0.9); s.lineTo(-0.38, -0.6); trou(s, -0.27, 0.3, 0.14); trou(s, 0.27, 0.3, 0.14); return [s]; },
  boulet: () => { const a = rond(0.62, 0.72, 0.22); trou(a, 0.62, 0.72, 0.1); return [rond(-0.15, -0.2, 0.75), a]; },
  lune: () => { const s = new T.Shape(); s.absarc(0, 0, 0.95, 0.9, Math.PI * 2 - 0.9, false); s.absarc(0.45, 0, 0.76, Math.PI * 2 - 1.6, 1.6, true); return [s]; },
  patte: () => [rond(0, -0.35, 0.52), rond(-0.68, 0.22, 0.24), rond(-0.26, 0.62, 0.25), rond(0.26, 0.62, 0.25), rond(0.68, 0.22, 0.24)],
  goutte: () => { const s = new T.Shape(); s.moveTo(0, 1); s.bezierCurveTo(0.25, 0.45, 0.72, 0.1, 0.72, -0.25); s.absarc(0, -0.25, 0.72, 0, Math.PI, true); s.bezierCurveTo(-0.72, 0.1, -0.25, 0.45, 0, 1); return [s]; },
  tombe: () => { const s = new T.Shape(); s.moveTo(-0.65, -0.9); s.lineTo(-0.65, 0.3); s.absarc(0, 0.3, 0.65, Math.PI, 0, true); s.lineTo(0.65, -0.9); const t = new T.Path(); [[-0.08, -0.35], [-0.08, 0.15], [-0.3, 0.15], [-0.3, 0.32], [-0.08, 0.32], [-0.08, 0.6], [0.08, 0.6], [0.08, 0.32], [0.3, 0.32], [0.3, 0.15], [0.08, 0.15], [0.08, -0.35]].forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y))); s.holes.push(t); return [s]; },
  point: () => { const s = new T.Shape(); s.absarc(0, 0.42, 0.55, Math.PI, -Math.PI / 2, true); s.lineTo(0.14, -0.13); s.lineTo(0.14, -0.4); s.lineTo(-0.14, -0.4); s.lineTo(-0.14, 0.13); s.lineTo(0, 0.15); s.absarc(0, 0.42, 0.27, -Math.PI / 2, Math.PI, false); return [s, rond(0, -0.75, 0.2)]; },
  touche: () => [poly([[-0.8, -0.65], [-0.65, -0.8], [0.65, -0.8], [0.8, -0.65], [0.8, 0.65], [0.65, 0.8], [-0.65, 0.8], [-0.8, 0.65]])],
  balise: () => { const s = poly([[0, 1], [0.62, 0.15], [0.25, -0.35], [0.25, -0.95], [-0.25, -0.95], [-0.25, -0.35], [-0.62, 0.15]]); trou(s, 0, 0.25, 0.2); return [s]; },
};
const etoile = () => [poly(Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }))];
export function forme(signe) { const g = new T.ExtrudeGeometry((FORMES[signe] || etoile)(), { depth: 0.24, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 14 }); g.translate(0, 0, -0.12); g.scale(0.34, 0.34, 0.34); return g; }

const cadre = (c, l, h) => { c.fillStyle = "#1a1016"; c.fillRect(0, 0, l, h); c.strokeStyle = "#e2b062"; c.lineWidth = 8; c.strokeRect(10, 10, l - 20, h - 20); c.textAlign = "center"; c.textBaseline = "middle"; };
const serrer = (c, s, large, t, f, g = "") => { do c.font = `${g}${t}px ${f}`; while (c.measureText(s).width > large && (t -= 3) > 16); };

export function salleTrophees(A) {
  const cloche = A.mat("#fff2dd", { transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }), { mat, pose, laiton, sombre, acajou, selLumineux, anime, obstacles, expos } = A, or = mat("#ffc85e", { roughness: 0.22, metalness: 0.75, emissive: "#6a3c06", emissiveIntensity: 1.1 }), monde = (an, k) => [q.x + Math.cos(an) * q.a * k, q.z + Math.sin(an) * q.b * k];
  const panneau = (parent, l, h, x, y, z, rx, t) => { const p = pose(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ map: t }), x, y, z, parent, false); p.rotation.x = rx; p.receiveShadow = false; return A.vif(p); };

  // ---- Tapis rond et socle de la statue.
  const tapis = toile(768, 768, (c, l) => { c.beginPath(); c.arc(l / 2, l / 2, l / 2, 0, 7); c.fillStyle = "#4a0f22"; c.fill(); c.strokeStyle = "#dba251"; for (const [r, e] of [[368, 12], [340, 4], [190, 4]]) { c.lineWidth = e; c.beginPath(); c.arc(l / 2, l / 2, r, 0, 7); c.stroke(); } c.fillStyle = "#dba251"; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; c.beginPath(); c.arc(l / 2 + Math.cos(a) * 265, l / 2 + Math.sin(a) * 265, i % 2 ? 9 : 17, 0, 7); c.fill(); } });
  const r = pose(new T.CircleGeometry(3.5, 56), mat("#ffffff", { map: tapis, roughness: 0.95 }), STATUE.x, 0.016, STATUE.z, A.ici, false); r.rotation.x = -Math.PI / 2;
  const s = A.groupe(STATUE.x, STATUE.z); pose(new T.CylinderGeometry(1.25, 1.35, 0.22, 8), sombre, 0, 0.11, 0, s); pose(new T.CylinderGeometry(1, 1.1, 0.75, 8), acajou, 0, 0.6, 0, s); pose(new T.CylinderGeometry(1.12, 1.02, 0.14, 8), laiton, 0, 1.03, 0, s); pose(new T.CylinderGeometry(1.0, 1.0, 0.06, 8), sombre, 0, 1.12, 0, s); obstacles.push({ x: STATUE.x, z: STATUE.z, r: 1.35 });
  const plaque = toile(512, 224, (c, l, h) => { cadre(c, l, h); c.fillStyle = "#ffe2b4"; c.font = `54px ${LIMELIGHT}`; c.fillText("Troll du mois", l / 2, 80); c.font = `500 34px ${JOSEFIN}`; c.fillText("Le socle attend son élu.", l / 2, 152); }); panneau(s, 1.2, 0.525, 0, 0.62, 1.06, -0.1, plaque);
  const etat = { titre: "Troll du mois", texte: "Le socle attend son élu.", x: STATUE.x, z: STATUE.z, r: 2.7 }; expos.push(etat);

  // ---- Bougies de sel autour du tapis.
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; pose(new T.CylinderGeometry(0.09, 0.12, 0.28, 7), selLumineux, STATUE.x + Math.cos(a) * 3.1, 0.14, STATUE.z + Math.sin(a) * 3.1); A.lueur(STATUE.x + Math.cos(a) * 3.1, 0.34, STATUE.z + Math.sin(a) * 3.1, 0.9, 0.7); }
  for (const [an, t] of [[0.25, 0.45], [1.1, 0.5], [2.9, 0.45], [3.7, 0.45], [5.75, 0.45]]) A.lampeDeSel(...monde(an, 0.93), t);
  A.lustre(STATUE.x, STATUE.z, 5.1, 1, q.h);

  const socle = (an, k) => { const [x, z] = monde(an, k), ry = Math.atan2(q.x - x, q.z + 1.5 - z), g = A.groupe(x, z, ry); obstacles.push({ x, z, r: 0.5 }); return { x, z, ry, g }; };
  return {
    // Trophées de la semaine : socle, forme dorée qui tourne sous cloche, plaque.
    exposer(sem) {
      const ici = A.ici; A.ici = this.racine; const lot = new T.Group(); this.racine.add(lot);
      const n = Math.min(7, sem.trophees.length), nom = (i) => sem.joueurs[i]?.nom || "?";
      sem.trophees.slice(0, n).forEach((t, i) => {
        const { x, z, g } = socle(Math.PI * 1.5 + (i - (n - 1) / 2) * 0.44, 0.76); lot.add(g); const pl = new T.CylinderGeometry(0.36, 0.44, 0.95, 6), p = pl.attributes.position; for (let j = 0; j < p.count; j++) { const b = 1 + 0.1 * bruit(p.getX(j) * 7 + i, p.getY(j) * 5, p.getZ(j) * 7); p.setX(j, p.getX(j) * b); p.setZ(j, p.getZ(j) * b); } pl.computeVertexNormals();
        pose(pl, selLumineux, 0, 0.5, 0, g); pose(new T.CylinderGeometry(0.5, 0.54, 0.08, 24), sombre, 0, 0.04, 0, g); pose(new T.CylinderGeometry(0.42, 0.38, 0.07, 24), laiton, 0, 1, 0, g);
        const f = A.vif(pose(forme(t.signe), or, 0, 1.46, 0, g)); anime.push((h) => { f.rotation.y = h * 0.55 + i; f.position.y = 1.46 + Math.sin(h * 1.1 + i) * 0.025; }); pose(new T.SphereGeometry(0.42, 24, 14, 0, 7, 0, Math.PI / 2), cloche, 0, 1.48, 0, g, false).scale.y = 1.05; pose(new T.CylinderGeometry(0.42, 0.42, 0.45, 24, 1, true), cloche, 0, 1.26, 0, g, false);
        const pq = pose(new T.BoxGeometry(0.86, 0.36, 0.03), sombre, 0, 0.66, 0.5, g); pq.rotation.x = -0.32; panneau(g, 0.84, 0.34, 0, 0.665, 0.518, -0.32, toile(420, 170, (c, l, h) => { cadre(c, l, h); c.fillStyle = "#ffe2b4"; serrer(c, t.titre, l - 44, 60, LIMELIGHT); c.fillText(t.titre, l / 2, 62); c.fillStyle = "#fff"; serrer(c, nom(t.qui), l - 60, 46, JOSEFIN, "600 "); c.fillText(nom(t.qui), l / 2, 120); }));
        expos.push({ x, z, r: 2.1, titre: `${t.titre} · ${nom(t.qui)}`, texte: `${t.v} ${t.l}. ${t.p || ""}`.replace("..", ".") });
      });
      // Records du groupe : tableaux sur chevalet, de part et d'autre.
      const cotes = [0.02, 0.36, -0.32, 3.12, 3.46, 2.79]; sem.records.slice(0, cotes.length).forEach((e, i) => {
        const { x, z, g } = socle(cotes[i], 0.79); lot.add(g); for (const c of [-1, 1]) { const b = pose(new T.BoxGeometry(0.06, 1.95, 0.06), acajou, c * 0.42, 0.95, -0.05, g); b.rotation.set(-0.1, 0, c * 0.05); } const b = pose(new T.BoxGeometry(0.06, 1.8, 0.06), acajou, 0, 0.86, -0.42, g); b.rotation.x = 0.28; pose(new T.BoxGeometry(1.02, 0.07, 0.16), acajou, 0, 0.72, 0.06, g);
        const c0 = pose(new T.BoxGeometry(1.06, 1.06, 0.05), laiton, 0, 1.29, -0.02, g); c0.rotation.x = -0.1; panneau(g, 0.96, 0.96, 0, 1.293, 0.012, -0.1, toile(448, 448, (c, l, h) => { c.fillStyle = "#f6e7d3"; c.fillRect(0, 0, l, h); c.textAlign = "center"; c.fillStyle = "#6b1328"; c.font = `600 34px ${JOSEFIN}`; paragraphe(c, e.t, l / 2, 60, l - 50, 38, 2); c.fillStyle = "#2a1216"; c.font = `150px ${LIMELIGHT}`; c.fillText(e.v, l / 2, 262); c.font = `500 30px ${JOSEFIN}`; c.fillText(e.u, l / 2, 310); c.fillStyle = "#6b1328"; serrer(c, nom(e.p), l - 60, 44, JOSEFIN, "700 "); c.fillText(nom(e.p), l / 2, 382); }));
        expos.push({ x, z, r: 2, titre: `${e.t} · ${nom(e.p)}`, texte: `${e.v} ${e.u}${e.c ? `, avec ${e.c}` : ""}${e.kda ? ` (${e.kda})` : ""}, le ${e.d}.` });
      });
      lot.children.forEach((g) => fusionner(g)); A.ici = ici;
    },
    couronner(t) {
      if (!t) return; const c = plaque.image.getContext("2d"), l = 512, h = 224; cadre(c, l, h); if (t.portrait) { const k = 176 / t.portrait.height; c.drawImage(t.portrait, 30, 24, t.portrait.width * k, 176); }
      const x = t.portrait ? 330 : 256, w = t.portrait ? 300 : 460; c.fillStyle = "#ffe2b4"; serrer(c, "Troll du mois", w, 42, LIMELIGHT); c.fillText("Troll du mois", x, 62); c.fillStyle = "#fff"; serrer(c, t.nom, w, 50, JOSEFIN, "700 "); c.fillText(t.nom, x, 118); c.fillStyle = "#ffe2b4"; serrer(c, t.mois, w, 32, JOSEFIN, "500 "); c.fillText(t.mois, x, 168); plaque.needsUpdate = true;
      etat.titre = `${t.nom}, Troll du mois`; etat.texte = `${t.mois[0].toUpperCase()}${t.mois.slice(1)}, élu avec ${t.voix} voix.`;
    },
  };
}
