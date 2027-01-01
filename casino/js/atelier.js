// L'atelier : matières communes, petites fabriques et fusion des pièces fixes. Partagé par tous les décors.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export const bruit = (x, y, z) => Math.sin(x * 1.7 + z * 0.6) * Math.cos(y * 1.3 - x * 0.4) * 0.5 + Math.sin(z * 2.3 + y * 1.9) * 0.3 + Math.sin((x + y + z) * 3.7) * 0.2;
export function hasard(graine) { let g = graine; return () => (g = (g * 16807) % 2147483647) / 2147483647; }
export const JOSEFIN = '"Josefin Sans", sans-serif', LIMELIGHT = "Limelight, serif";

export function toile(l, h, dessin) {
  const c = document.createElement("canvas"); c.width = l; c.height = h; dessin(c.getContext("2d"), l, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Écrit un texte coupé en lignes ; renvoie la hauteur de la ligne suivante.
export function paragraphe(c, texte, x, y, large, pas, max = 9) {
  let ligne = "", n = 0; const mots = String(texte).split(/\s+/);
  for (let i = 0; i < mots.length; i++) { const essai = ligne ? `${ligne} ${mots[i]}` : mots[i]; if (c.measureText(essai).width <= large) { ligne = essai; continue; } if (++n >= max) { c.fillText(`${ligne}…`, x, y); return y + pas; } c.fillText(ligne, x, y); y += pas; ligne = mots[i]; }
  if (ligne) { c.fillText(ligne, x, y); y += pas; } return y;
}

export function creerAtelier(scene, leger) {
  const alea = hasard(20261231), Mat = leger ? T.MeshLambertMaterial : T.MeshStandardMaterial;
  const mat = (color, o = {}) => { const { roughness, metalness, ...r } = o; return new Mat(leger ? { color, ...r } : { color, roughness: roughness ?? 0.7, metalness: metalness ?? 0, ...r }); };
  const A = {
    leger, alea, mat, ici: scene, obstacles: [], sieges: [], anime: [], croupiers: [], expos: [],
    bois: mat("#4a2217", { roughness: 0.45 }), laiton: mat("#d9a04a", { roughness: 0.3, metalness: 0.65, emissive: "#4a2a08" }), cuir: mat("#8e1f33", { roughness: 0.5 }),
    acajou: mat("#5a2718", { roughness: 0.32, side: T.DoubleSide }), capiton: mat("#6d1728", { roughness: 0.42, side: T.DoubleSide }), sombre: mat("#17151b", { roughness: 0.35 }),
    verre: mat("#ffe9d2", { transparent: true, opacity: 0.42, roughness: 0.05 }), selLumineux: mat("#ffd2bd", { flatShading: true, roughness: 0.25, emissive: "#ff8148", emissiveIntensity: 0.62 }),
    // Ce qui bouge porte `vif` : la fusion n'y touche pas.
    vif(o) { o.userData.vif = true; return o; },
    pose(geo, m, x = 0, y = 0, z = 0, parent = A.ici, ombre = true) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = ombre; o.receiveShadow = true; parent.add(o); return o; },
    groupe(x, z, ry = 0, parent = A.ici) { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g); return g; },
  };
  const halo = toile(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,196,130,.85)"); g.addColorStop(0.35, "rgba(255,140,80,.28)"); g.addColorStop(1, "rgba(255,110,60,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  A.lueur = (x, y, z, taille, force = 0.8, couleur = "#ffffff") => { const s = new T.Sprite(new T.SpriteMaterial({ map: halo, color: couleur, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: force, fog: false })); s.position.set(x, y, z); s.scale.setScalar(taille); A.ici.add(s); return s; };

  // Enseigne lumineuse : du texte qui brille, sans fond.
  A.enseigne = (texte, x, y, z, ry, haut, couleur = "#ffd9a8", feu = "#ff7a3c", planche = false) => {
    const mesure = document.createElement("canvas").getContext("2d"); mesure.font = `120px ${LIMELIGHT}`; const l = Math.ceil(mesure.measureText(texte).width) + 90;
    const t = toile(l, 200, (c) => { c.font = `120px ${LIMELIGHT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.shadowColor = feu; c.shadowBlur = 30; c.fillStyle = couleur; c.fillText(texte, l / 2, 100); c.fillText(texte, l / 2, 100); });
    const e = new T.Mesh(new T.PlaneGeometry(haut * l / 200, haut), new T.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false })); e.position.set(x, y, z); e.rotation.y = ry; A.ici.add(A.vif(e));
    // Sur la roche claire, il faut une planche sombre derrière pour que le néon se lise.
    if (planche) { const w = haut * l / 200 + 0.05, g = A.groupe(x - Math.sin(ry) * 0.07, z - Math.cos(ry) * 0.07, ry); A.pose(new T.BoxGeometry(w, haut * 0.8, 0.07), A.encre ??= new T.MeshStandardMaterial({ color: "#1c0d12", roughness: 0.55 }), 0, y, 0, g); for (const s of [-1, 1]) { A.pose(new T.BoxGeometry(w + 0.08, 0.035, 0.1), A.laiton, 0, y + s * haut * 0.4, 0, g, false); A.pose(new T.BoxGeometry(0.035, haut * 0.8, 0.1), A.laiton, s * (w / 2 + 0.02), y, 0, g, false); } }
    return e;
  };
  // Lampe de sel : un gros bloc éclairé de l'intérieur.
  const matLampe = new T.MeshBasicMaterial({ color: "#ff9a5c", fog: false });
  A.lampeDeSel = (x, z, s, y = 0) => {
    const m = new T.Mesh(new T.IcosahedronGeometry(s, 1), matLampe), p = m.geometry.attributes.position, k = x + z;
    for (let i = 0; i < p.count; i++) { const q = 1 + 0.16 * bruit(p.getX(i) * 5, p.getY(i) * 5 + k, p.getZ(i) * 5); p.setXYZ(i, p.getX(i) * q * 0.8, p.getY(i) * q * 1.25, p.getZ(i) * q * 0.8); }
    m.position.set(x, y + s * 1.35, z); A.ici.add(m); A.pose(new T.CylinderGeometry(s * 0.75, s * 0.85, 0.16, 20), A.bois, x, y + 0.08, z);
    const l = A.lueur(x, y + s * 1.35, z, s * 7.6, 0.75), ph = alea() * 9; A.anime.push((t) => { l.material.opacity = 0.7 + 0.07 * Math.sin(t * 1.3 + ph) + 0.04 * Math.sin(t * 4.1 + ph); });
  };
  // Lustre : couronnes de laiton et pendeloques de sel. `plafond` : hauteur de la voûte au-dessus.
  A.lustre = (x, z, y, r, plafond) => {
    const g = A.vif(A.groupe(x, z)); g.position.y = y; const pend = new T.ConeGeometry(0.055, 0.42, 5); pend.rotateX(Math.PI);
    const mp = new T.MeshBasicMaterial({ color: "#ffd2a6", fog: false }), pos = [];
    for (const [rr, yy] of [[r, 0], [r * 0.62, -0.42], [r * 0.26, -0.8]]) { const t = A.pose(new T.TorusGeometry(rr, 0.035, 8, 48), A.laiton, 0, yy, 0, g, false); t.rotation.x = Math.PI / 2; const n = Math.round(rr * 22); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pos.push([Math.cos(a) * rr, yy - 0.24, Math.sin(a) * rr]); } }
    const im = new T.InstancedMesh(pend, mp, pos.length), o = new T.Object3D(); pos.forEach(([a, b, c], i) => { o.position.set(a, b, c); o.scale.setScalar(0.8 + alea() * 0.5); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); g.add(im);
    const h = plafond - y + 0.6; A.pose(new T.CylinderGeometry(0.025, 0.025, h, 6), A.laiton, 0, h / 2, 0, g, false); fusionner(g);
    A.lueur(x, y - 0.3, z, r * 5.2, 0.55); A.anime.push((t) => { g.rotation.y = Math.sin(t * 0.13 + x) * 0.12; });
  };
  // Tabouret. h : hauteur ajoutée au personnage assis.
  const assise = new T.CylinderGeometry(0.27, 0.25, 0.1, 24), bague = new T.CylinderGeometry(0.28, 0.28, 0.03, 24), pied = new T.CylinderGeometry(0.045, 0.06, 0.52, 12), socle = new T.CylinderGeometry(0.2, 0.24, 0.04, 20);
  A.tabouret = (x, z, ry, table) => { A.pose(assise, A.cuir, x, 0.6, z); A.pose(bague, A.laiton, x, 0.545, z); A.pose(pied, A.laiton, x, 0.28, z); A.pose(socle, A.laiton, x, 0.02, z); A.sieges.push({ x, z, ry, table, h: 0.245, genre: "table" }); };
  return A;
}

// Regroupe les maillages fixes d'un groupe par matière : une seule commande de dessin par matière au lieu d'une par objet.
export function fusionner(racine) {
  racine.updateMatrixWorld(true); const inverse = racine.matrixWorld.clone().invert(), lots = new Map(), vus = [];
  (function visiter(o) {
    for (const e of o.children) {
      if (e.userData.vif || e.isInstancedMesh || e.isSprite || e.isPoints || e.isLight) continue;
      if (e.isMesh) vus.push(e); visiter(e);
    }
  })(racine);
  for (const m of vus) {
    if (m.children.length) continue; const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); src.applyMatrix4(m.matrixWorld.clone().premultiply(inverse));
    const morceaux = Array.isArray(m.material) ? m.geometry.groups.map((g) => [m.material[g.materialIndex], g.start, g.count]) : [[m.material, 0, src.attributes.position.count]];
    for (const [mt, debut, n] of morceaux) {
      const g = new T.BufferGeometry(); for (const nom of ["position", "normal", ...(mt.map ? ["uv"] : []), ...(mt.vertexColors ? ["color"] : [])]) { const a = src.attributes[nom]; g.setAttribute(nom, new T.BufferAttribute(new Float32Array(a.array.slice(debut * a.itemSize, (debut + n) * a.itemSize)), a.itemSize)); }
      const cle = `${mt.uuid}${m.castShadow}${m.receiveShadow}`; if (!lots.has(cle)) lots.set(cle, { mt, o: m.castShadow, r: m.receiveShadow, l: [] }); lots.get(cle).l.push(g);
    }
    m.removeFromParent();
  }
  for (const { mt, o, r, l } of lots.values()) { const x = new T.Mesh(mergeGeometries(l), mt); x.castShadow = o; x.receiveShadow = r; racine.add(x); }
}
