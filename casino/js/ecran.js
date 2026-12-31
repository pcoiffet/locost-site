// Le grand écran : le vrai rapport de la semaine, projeté devant deux rangs de fauteuils.
import * as T from "three";
import { toile, paragraphe, JOSEFIN, LIMELIGHT } from "casino/atelier";
import { PIECES } from "casino/plan";

const q = PIECES[1], L = 1600, H = 900, OR = "#f0c26e", ROUGE = "#ff5d52", CREME = "#fff3e6", GRIS = "#c9b6b2";
export const ECRAN = { x: q.x - 9.1, y: 3.55, z: q.z, large: 10, haut: 5.625 };
export const CINEMA = { hemi: 0.6, soleil: 0.55, lampes: [[ECRAN.x + 2.4, 3.6, q.z, 26, 15, "#ffe3cf"], [q.x + 6.5, 3.2, q.z - 6, 14, 9, "#ff8f58"], [q.x + 6.5, 3.2, q.z + 6, 14, 9, "#ff8f58"], [q.x + 1, 5.4, q.z, 12, 12, "#ffb08a"]] };
const fr = (v) => String(v).replace(".", ","), police = (c, t, f = JOSEFIN, g = 500) => { c.font = `${f === LIMELIGHT ? "" : g + " "}${t}px ${f}`; };
const ajuster = (c, texte, large, t, f) => { police(c, t, f); while (t > 30 && c.measureText(texte).width > large) police(c, (t -= 4), f); return t; };

function fond(c, titre, droite) {
  const g = c.createLinearGradient(0, 0, L, H); g.addColorStop(0, "#1b0f1d"); g.addColorStop(1, "#0d0a14"); c.fillStyle = g; c.fillRect(0, 0, L, H);
  c.textBaseline = "alphabetic"; c.textAlign = "left"; c.fillStyle = OR; police(c, 46, JOSEFIN, 600); c.fillText(titre, 90, 118); c.textAlign = "right"; c.fillStyle = GRIS; police(c, 38); c.fillText(droite, L - 90, 118); c.textAlign = "left"; c.fillStyle = "rgba(240,194,110,.5)"; c.fillRect(90, 146, L - 180, 3);
}
function visage(c, j, x, y, t, grand) {
  c.save(); c.beginPath(); c.arc(x + t / 2, y + t / 2, t / 2, 0, 7); c.fillStyle = j.halo || "#6b4a52"; c.globalAlpha = 0.35; c.fill(); c.globalAlpha = 1; c.clip();
  const i = grand || j.visage; if (i) { const k = t / i.width; c.drawImage(i, x, y, t, i.height * k); } else { c.fillStyle = CREME; police(c, t * 0.5, LIMELIGHT); c.textAlign = "center"; c.fillText(j.nom[0].toUpperCase(), x + t / 2, y + t * 0.68); } c.restore();
}
function vues(s) {
  const dates = `Semaine ${s.n}, du ${s.du} au ${s.au}`, [troll] = s.classes, mvp = s.classes.at(-1), l = [];
  if (!troll) return [(c) => { fond(c, "Qui m'a troll ?", dates); c.fillStyle = CREME; police(c, 90, LIMELIGHT); c.fillText("Personne n'a trollé.", 90, 420); police(c, 46); c.fillText("Personne n'a joué, surtout.", 90, 510); }];
  l.push((c) => {
    fond(c, "Troll de la semaine", dates); if (troll.pleurs) c.drawImage(troll.pleurs, 90, 200, 474, 630); else visage(c, troll, 110, 260, 430);
    c.fillStyle = CREME; const t = ajuster(c, troll.nom, 880, 150, LIMELIGHT); c.fillText(troll.nom, 630, 220 + t); c.fillStyle = ROUGE; police(c, 54, JOSEFIN, 600); c.fillText(`${fr(troll.sem.score)} de score de troll`, 630, 455); c.fillStyle = CREME; police(c, 42); paragraphe(c, troll.sem.avis || `${troll.sem.n} games, ${troll.sem.morts} morts.`, 630, 540, 880, 56, 6);
  });
  l.push((c) => {
    fond(c, "Classement, du pire au moins pire", dates); const j = s.classes.slice(0, 8), pas = Math.min(116, 690 / j.length), min = Math.min(...j.map((e) => e.sem.score)) - 6, max = j[0].sem.score;
    j.forEach((e, i) => { const y = 176 + i * pas, m = y + pas / 2; visage(c, e, 90, y + pas * 0.1, pas * 0.8); c.fillStyle = CREME; ajuster(c, e.nom, 400, 50, JOSEFIN); c.fillText(e.nom, 215, m + 17); c.fillStyle = i ? "rgba(255,233,223,.32)" : ROUGE; c.fillRect(640, m - 16, 640 * (e.sem.score - min) / (max - min), 34); c.fillStyle = i ? CREME : ROUGE; police(c, 52, JOSEFIN, 700); c.textAlign = "right"; c.fillText(fr(e.sem.score), L - 90, m + 19); c.textAlign = "left"; });
  });
  if (mvp !== troll) l.push((c) => {
    fond(c, "Celui qui a le moins trollé", dates); visage(c, mvp, 110, 260, 430); c.fillStyle = CREME; const t = ajuster(c, mvp.nom, 880, 150, LIMELIGHT); c.fillText(mvp.nom, 630, 220 + t); c.fillStyle = OR; police(c, 54, JOSEFIN, 600); c.fillText(`${fr(mvp.sem.score)} de score de troll`, 630, 455); c.fillStyle = CREME; police(c, 42); paragraphe(c, mvp.sem.avis || "", 630, 540, 880, 56, 6);
  });
  if (s.pire) l.push((c) => {
    const p = s.pire; fond(c, "La pire game de la semaine", dates); c.fillStyle = CREME; police(c, 84, LIMELIGHT); const y = paragraphe(c, p.texte.titre, 90, 260, L - 180, 96, 3); c.fillStyle = ROUGE; police(c, 62, JOSEFIN, 700); c.fillText(`${p.nom}, ${p.champion} : ${p.k}/${p.d}/${p.a}`, 90, y + 34); c.fillStyle = CREME; police(c, 44); paragraphe(c, p.texte.verdict || p.texte.paragraphes?.[0] || "", 90, y + 126, L - 180, 58, 5);
  });
  return l;
}

export function salleEcran(A) {
  const { leger, mat, pose, bois, laiton, capiton, sombre, anime, obstacles, sieges } = A;
  // ---- Cadre, scène et rideaux.
  const { x, y, z, large, haut } = ECRAN;
  pose(new T.BoxGeometry(0.3, haut + 0.5, large + 0.5), sombre, x - 0.2, y, z); for (const s of [-1, 1]) { pose(new T.BoxGeometry(0.14, haut + 0.62, 0.14), laiton, x, y, z + s * (large / 2 + 0.2)); pose(new T.BoxGeometry(0.14, 0.14, large + 0.5), laiton, x, y + s * (haut / 2 + 0.2), z); }
  pose(new T.BoxGeometry(1.9, 0.36, large + 2), bois, x + 0.6, 0.18, z); pose(new T.BoxGeometry(0.05, 0.06, large + 2), laiton, x + 1.56, 0.36, z);
  const plis = new T.CylinderGeometry(0.2, 0.24, haut + 1.1, 8), velours = mat("#6b1328", { roughness: 0.95 }); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) pose(plis, velours, x + 0.12 + (i % 2) * 0.14, (haut + 1.1) / 2 + 0.3, z + s * (large / 2 + 0.55 + i * 0.27));
  for (let i = -3; i <= 3; i++) obstacles.push({ x: x + 0.5, z: z + i * 1.8, r: 1.25 });

  // ---- L'image. Une vue toutes les 11 secondes, avec un court fondu.
  const carte = toile(leger ? 1024 : L, leger ? 576 : H, (c) => { c.fillStyle = "#120b14"; c.fillRect(0, 0, L, H); }), c = carte.image.getContext("2d"), image = new T.MeshBasicMaterial({ map: carte, fog: false, toneMapped: false });
  c.scale(carte.image.width / L, 1 * carte.image.height / H); const plan = A.vif(pose(new T.PlaneGeometry(large, haut), image, x + 0.02, y, z, A.ici, false)); plan.rotation.y = Math.PI / 2; plan.receiveShadow = false;
  let liste = [(k) => { fond(k, "Qui m'a troll ?", ""); k.fillStyle = CREME; police(k, 60, LIMELIGHT); k.fillText("La projection va commencer.", 90, 460); }], n = 0, change = 0; const montrer = (i) => { n = i % liste.length; liste[n](c); carte.needsUpdate = true; }; montrer(0);
  anime.push((t) => { if (t > change) { if (change && liste.length > 1) montrer(n + 1); change = t + 11; } const f = Math.min(1, Math.min(change - t, 11 - (change - t)) / 0.35); image.color.setScalar(liste.length > 1 ? 0.15 + 0.85 * f : 1); });

  // ---- Le faisceau, depuis la cabine de projection.
  const px = q.x + 8.6, py = 5.1, g = new T.BufferGeometry(), s = (dy, dz) => [x + 0.05, y + dy * haut / 2, z + dz * large / 2], o = [px, py, z], coins = [s(1, -1), s(1, 1), s(-1, 1), s(-1, -1)]; g.setAttribute("position", new T.Float32BufferAttribute(coins.flatMap((a, i) => [...o, ...a, ...coins[(i + 1) % 4]]), 3)); g.setAttribute("color", new T.Float32BufferAttribute(coins.flatMap(() => [0.5, 0.45, 0.4, 0.012, 0.011, 0.01, 0.012, 0.011, 0.01]), 3));
  const rayon = A.vif(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false, fog: false }))); A.ici.add(rayon); anime.push((t) => { rayon.material.opacity = 0.17 + 0.03 * Math.sin(t * 9) * Math.sin(t * 2.3); });
  pose(new T.BoxGeometry(0.9, 0.55, 0.6), sombre, px + 0.4, py, z); const ob = pose(new T.CylinderGeometry(0.13, 0.16, 0.3, 16), laiton, px - 0.15, py, z); ob.rotation.z = Math.PI / 2; for (const d of [-0.18, 0.28]) { const b = pose(new T.CylinderGeometry(0.33, 0.33, 0.08, 20), laiton, px + 0.35 + d, py + 0.55, z); b.rotation.x = Math.PI / 2; } pose(new T.CylinderGeometry(0.04, 0.04, 3.2, 8), laiton, px + 0.4, py + 1.8, z);

  // ---- Fauteuils de velours, tournés vers l'écran.
  const dossier = new T.BoxGeometry(0.78, 0.85, 0.18), assise = new T.BoxGeometry(0.62, 0.2, 0.6), bras = new T.BoxGeometry(0.13, 0.36, 0.66), pied = new T.BoxGeometry(0.7, 0.22, 0.5);
  for (const [r, nb, pas] of [[7.6, 5, 0.2], [10.6, 6, 0.165]]) for (let i = 0; i < nb; i++) {
    const a = (i - (nb - 1) / 2) * pas, fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r, ry = Math.atan2(x - fx, z - fz), f = A.groupe(fx, fz, ry);
    pose(pied, sombre, 0, 0.13, -0.02, f); pose(assise, capiton, 0, 0.33, 0.02, f); const d = pose(dossier, capiton, 0, 0.72, -0.34, f); d.rotation.x = -0.14; for (const e of [-1, 1]) { pose(bras, capiton, e * 0.38, 0.42, 0, f); pose(new T.BoxGeometry(0.15, 0.04, 0.68), bois, e * 0.38, 0.615, 0, f); }
    sieges.push({ x: fx, z: fz, ry, table: "ecran", h: 0.04, genre: "ecran", avant: true }); obstacles.push({ x: fx - Math.sin(ry) * 0.12, z: fz - Math.cos(ry) * 0.12, r: 0.42 });
  }
  // Tapis de l'allée, lampes de sel discrètes.
  for (const [an, t] of [[0.75, 0.5], [-0.75, 0.5], [1.7, 0.4], [-1.7, 0.4]]) A.lampeDeSel(q.x + Math.cos(an) * q.a * 0.92, q.z + Math.sin(an) * q.b * 0.92, t);

  return { projeter(sem) { liste = vues(sem); change = 0; montrer(0); } };
}
