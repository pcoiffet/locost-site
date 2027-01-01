// Les toilettes : trois cabines, un miroir, des urinoirs, des graffitis. Aucun intérêt stratégique.
import * as T from "three";
import { toile, JOSEFIN } from "casino/atelier";
import { PIECES } from "casino/plan";

const q = PIECES[3], FACE = 34.7, FOND = 37.15, PAS = 1.55;      // x de la façade et du mur du fond, largeur d'une cabine
export const TOILETTES = { hemi: 1.05, soleil: 1, lampes: [[31.4, 3.2, 3, 26, 9, "#eaf4ff"], [36, 2.7, 3, 9, 5, "#eaf4ff"], [31.4, 2.4, -0.6, 8, 5, "#fff2dc"], [28, 2.6, 3, 8, 7, "#ffb27a"]] };

export function salleToilettes(A) {
  const { mat, pose, laiton, sombre, verre, bois, anime, obstacles, sieges, alea } = A;
  const email = mat("#ffffff", { roughness: 0.12 }), inox = mat("#c9d1d8", { roughness: 0.25, metalness: 0.7, emissive: "#2a3036" }), porteMat = mat("#1f5f5b", { roughness: 0.45 }), cloison = mat("#e9e4da", { roughness: 0.5 });
  const carreaux = toile(256, 256, (c) => { c.fillStyle = "#b9c4c6"; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 232 + alea() * 16; c.fillStyle = `rgb(${v},${v},${v - 3})`; c.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } }); carreaux.wrapS = carreaux.wrapT = T.RepeatWrapping;
  // Mur carrelé d'une largeur donnée, avec sa frise.
  const mur = (l, h, x, z, ry, frise = "#1f5f5b") => { const g = A.groupe(x, z, ry), geo = new T.BoxGeometry(l, h, 0.12), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * l / 0.8, uv.getY(i) * h / 0.8); pose(geo, A.carrelage ??= mat("#ffffff", { map: carreaux, roughness: 0.2 }), 0, h / 2, 0, g); pose(new T.BoxGeometry(l, 0.1, 0.14), mat(frise, { roughness: 0.3 }), 0, h * 0.62, 0, g); pose(new T.BoxGeometry(l + 0.04, 0.06, 0.18), sombre, 0, h + 0.02, 0, g); return g; };

  let refleter, taguer;
  // ---- Cabines.
  mur(PAS * 3 + 0.3, 2.45, FOND, q.z, -Math.PI / 2); const cabines = [], haut = 2.05;
  for (let i = 0; i <= 3; i++) { const z = q.z + (i - 1.5) * PAS; pose(new T.BoxGeometry(FOND - FACE, haut - 0.2, 0.06), cloison, (FACE + FOND) / 2, haut / 2 + 0.1, z); pose(new T.CylinderGeometry(0.03, 0.03, haut, 8), inox, FACE, haut / 2, z); obstacles.push({ x: FACE, z, x2: FOND, z2: z, r: 0.05 }); }
  pose(new T.BoxGeometry(0.07, 0.08, PAS * 3), inox, FACE, haut + 0.03, q.z);
  const etiquette = (occupe) => toile(256, 96, (c, l, h) => { c.fillStyle = occupe ? "#b3202f" : "#17724a"; c.fillRect(0, 0, l, h); c.fillStyle = "#fff"; c.font = `700 46px ${JOSEFIN}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(occupe ? "OCCUPÉ" : "LIBRE", l / 2, h / 2 + 4); }), LIBRE = etiquette(false), OCCUPE = etiquette(true);
  const chasse = new T.CylinderGeometry(0.13, 0.13, 0.06, 20), profil = [[0.1, 0], [0.13, 0.05], [0.11, 0.16], [0.17, 0.26], [0.24, 0.36], [0.255, 0.4], [0.22, 0.405], [0.19, 0.38], [0.12, 0.26], [0, 0.22]].map(([x, y]) => new T.Vector2(x, y)), cuvette = new T.LatheGeometry(profil, 28); cuvette.scale(1.18, 1, 1);
  for (let i = 0; i < 3; i++) {
    const z = q.z + (i - 1) * PAS, x = FOND - 0.62;
    for (const s of [-1, 1]) { pose(new T.BoxGeometry(0.05, haut - 0.2, 0.26), cloison, FACE, haut / 2 + 0.1, z + s * (PAS / 2 - 0.15)); obstacles.push({ x: FACE, z: z + s * (PAS / 2 - 0.28), x2: FACE, z2: z + s * PAS / 2, r: 0.04 }); }
    pose(cuvette, email, x, 0, z).material.side = T.DoubleSide; const lun = pose(new T.TorusGeometry(0.215, 0.032, 8, 28), mat("#3a1d14", { roughness: 0.3 }), x, 0.42, z); lun.rotation.x = Math.PI / 2; lun.scale.set(1.18, 1, 1); pose(new T.BoxGeometry(0.2, 0.42, 0.46), email, FOND - 0.2, 0.68, z); pose(new T.BoxGeometry(0.23, 0.04, 0.5), email, FOND - 0.2, 0.9, z); pose(new T.SphereGeometry(0.035, 12, 8), laiton, FOND - 0.2, 0.94, z);
    const r = pose(new T.CylinderGeometry(0.075, 0.075, 0.12, 16), mat("#fffdf8", { roughness: 0.95 }), x - 0.15, 0.75, z + PAS / 2 - 0.12); r.rotation.x = Math.PI / 2; pose(new T.BoxGeometry(0.004, 0.24, 0.1), r.material, x - 0.225, 0.63, z + PAS / 2 - 0.12);
    const eau = A.vif(pose(new T.CircleGeometry(0.17, 24), mat("#7fc4d8", { transparent: true, opacity: 0.85, roughness: 0.05 }), x, 0.3, z, A.ici, false)); eau.rotation.x = -Math.PI / 2;
    // La porte pivote sur son gond ; elle se ferme quand quelqu'un s'assoit.
    const porte = A.vif(new T.Group()); porte.position.set(FACE, 0, z - PAS / 2 + 0.28); A.ici.add(porte); const large = PAS - 0.56; pose(new T.BoxGeometry(0.045, haut - 0.3, large), porteMat, 0, haut / 2 + 0.05, large / 2, porte); pose(new T.SphereGeometry(0.04, 12, 8), laiton, -0.05, 1, large - 0.1, porte);
    const signe = new T.MeshBasicMaterial({ map: LIBRE }), pl = pose(new T.PlaneGeometry(0.42, 0.16), signe, -0.03, 1.55, large / 2, porte, false); pl.rotation.y = -Math.PI / 2; const num = cabines.length;
    cabines.push({ siege: sieges.length, porte, signe, eau, ouvert: 1, but: 1, tourbillon: 0 }); sieges.push({ x: x - 0.1, z, ry: -Math.PI / 2, table: "toilettes", h: 0.1, genre: "trone", avant: true, portee: 2.3, num }); obstacles.push({ x: x + 0.15, z, r: 0.32 });
  }
  let avant = 0; anime.push((t) => { const dt = Math.min(0.1, t - avant); avant = t; for (const c of cabines) { c.ouvert += (c.but - c.ouvert) * (1 - Math.exp(-7 * dt)); c.porte.rotation.y = -c.ouvert * 1.75; if (c.tourbillon > 0) { c.tourbillon -= dt; const k = Math.max(0, c.tourbillon / 3.2), v = Math.sin(k * Math.PI); c.eau.rotation.z += dt * 14 * v; c.eau.position.y = 0.3 + 0.045 * v; c.eau.scale.set(1 - 0.35 * v, 1 + 0.1 * Math.sin(t * 25) * v, 1); } } });

  // ---- Lavabos et miroir, au nord. Le miroir est un reflet peint : un vrai doublerait le travail du téléphone.
  { const z = q.z - 4.15; mur(4, 2.7, 31.4, z - 0.42, 0); pose(new T.BoxGeometry(3.3, 0.12, 0.62), mat("#2b2024", { roughness: 0.2 }), 31.4, 0.84, z); pose(new T.BoxGeometry(3.1, 0.5, 0.5), bois, 31.4, 0.52, z - 0.03);
    const peindre = (c, l, h, mot) => { const g = c.createLinearGradient(0, 0, l, h); g.addColorStop(0, "#dfe9ee"); g.addColorStop(0.45, "#9fb1bb"); g.addColorStop(0.55, "#c8d6dc"); g.addColorStop(1, "#7f919b"); c.fillStyle = g; c.fillRect(0, 0, l, h); c.fillStyle = "rgba(255,255,255,.25)"; for (const x of [60, 210, 380]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 46, 0); c.lineTo(x - 60, h); c.lineTo(x - 106, h); c.fill(); } c.fillStyle = "rgba(170,20,45,.86)"; c.font = `700 46px ${JOSEFIN}`; c.save(); c.translate(256, 120); c.rotate(-0.06); c.textAlign = "center"; let t = 46; while (c.measureText(mot).width > 440 && t > 20) c.font = `700 ${--t}px ${JOSEFIN}`; c.fillText(mot, 0, 0); c.restore(); }, reflet = toile(1024, 512, (c) => { c.scale(2, 2); peindre(c, 512, 256, "C'est toi, le troll."); }); refleter = (mot) => { peindre(reflet.image.getContext("2d"), 512, 256, mot); reflet.needsUpdate = true; };
    pose(new T.BoxGeometry(3.1, 1.2, 0.05), laiton, 31.4, 1.8, z - 0.34); pose(new T.PlaneGeometry(2.98, 1.08), mat("#ffffff", { map: reflet, roughness: 0.08, metalness: 0.2 }), 31.4, 1.8, z - 0.31, A.ici, false);
    for (const x of [30.4, 31.4, 32.4]) { const v = pose(new T.SphereGeometry(0.21, 20, 10, 0, 7, Math.PI / 2, Math.PI / 2), email, x, 0.925, z + 0.02); v.scale.set(1.2, 0.6, 1); const b = pose(new T.TorusGeometry(0.21, 0.02, 8, 24), email, x, 0.91, z + 0.02); b.rotation.x = Math.PI / 2; b.scale.x = 1.2; pose(new T.CylinderGeometry(0.018, 0.022, 0.22, 10), laiton, x, 1, z - 0.22); const c = pose(new T.CylinderGeometry(0.015, 0.015, 0.16, 8), laiton, x, 1.1, z - 0.15); c.rotation.x = Math.PI / 2; }
    pose(new T.BoxGeometry(1.7, 0.1, 0.12), new T.MeshBasicMaterial({ color: "#f3fbff", fog: false }), 31.4, 2.52, z - 0.28); obstacles.push({ x: 29.9, z: z - 0.05, x2: 32.9, z2: z - 0.05, r: 0.42 }); }

  // ---- Urinoirs, au sud.
  { const z = q.z + 4.45; mur(3.6, 2.4, 31.4, z + 0.3, Math.PI); for (const x of [30.4, 31.4, 32.4]) { const u = pose(new T.SphereGeometry(0.24, 18, 12), email, x, 0.72, z + 0.16); u.scale.set(0.85, 1.35, 0.8); const c = pose(new T.SphereGeometry(0.19, 16, 10), mat("#cfd8dc", { roughness: 0.3 }), x, 0.75, z + 0.06); c.scale.set(0.8, 1.3, 0.62); pose(new T.CylinderGeometry(0.02, 0.02, 0.45, 8), inox, x, 1.28, z + 0.16); } for (const x of [30.9, 31.9]) pose(new T.BoxGeometry(0.05, 0.95, 0.42), cloison, x, 0.98, z + 0.08); obstacles.push({ x: 29.9, z: z + 0.2, x2: 32.9, z2: z + 0.2, r: 0.36 });
    // Le journal du mur : graffitis au-dessus des urinoirs.
    const tag = toile(1024, 256, (c) => { const l = [["Ici repose mon sel.", 30, 70, "#8b1a2b", -0.03], ["La banque gagne toujours", 420, 60, "#1c3f6e", 0.02], ["report le jungler", 760, 150, "#2f6b2c", -0.05], ["J'ai tout mis sur le 17. Mauvaise idée.", 60, 170, "#3b2a55", 0.015], ["ff 15", 890, 215, "#8b1a2b", 0.08]]; for (const [s, x, y, k, a] of l) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = k; c.font = `600 ${s.length > 30 ? 38 : 44}px ${JOSEFIN}`; c.fillText(s, 0, 0); c.restore(); } });
    taguer = (mot, k) => { const c = tag.image.getContext("2d"); c.save(); c.translate(30 + (k * 137) % 700, 40 + (k * 71) % 200); c.rotate(((k * 13) % 9 - 4) * 0.035); c.fillStyle = ["#0b6b3a", "#c01f35", "#1c3f6e", "#8a2be2", "#d9730d"][k % 5]; c.font = `700 ${40 + (k % 3) * 8}px ${JOSEFIN}`; c.fillText(mot, 0, 0); c.restore(); tag.needsUpdate = true; };
    const g = A.vif(pose(new T.PlaneGeometry(3.4, 0.85), new T.MeshBasicMaterial({ map: tag, transparent: true, depthWrite: false }), 31.4, 1.95, z + 0.235, A.ici, false)); g.rotation.y = Math.PI; }

  // ---- Panneau « sol glissant », au milieu du passage évidemment.
  { const jaune = mat("#f2c21a", { roughness: 0.5 }), g = A.groupe(33.2, 4.9, -0.9); for (const s of [-1, 1]) { const p = pose(new T.BoxGeometry(0.36, 0.72, 0.025), jaune, 0, 0.35, s * 0.13, g); p.rotation.x = s * -0.36; } const t = toile(180, 300, (c, l, h) => { c.fillStyle = "#f2c21a"; c.fillRect(0, 0, l, h); c.fillStyle = "#1b1410"; c.textAlign = "center"; c.font = `700 40px ${JOSEFIN}`; c.fillText("SOL", l / 2, 70); c.fillText("SALÉ", l / 2, 120); c.font = "110px serif"; c.fillText("!", l / 2, 240); }); const f = pose(new T.PlaneGeometry(0.32, 0.54), mat("#ffffff", { map: t }), 0, 0.37, 0.148, g, false); f.rotation.x = -0.36; obstacles.push({ x: 33.2, z: 4.9, r: 0.22 }); }
  return {
    refleter: (m) => refleter(m), taguer: (m, k) => taguer(m, k),
    occuper(siege, oui) { for (const c of cabines) if (c.siege === siege && c.but !== +!oui) { c.but = +!oui; c.signe.map = oui ? OCCUPE : LIBRE; } },
    tirer(siege) { for (const c of cabines) if (c.siege === siege) c.tourbillon = 3.2; },
  };
}
