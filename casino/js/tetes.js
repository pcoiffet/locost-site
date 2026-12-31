// Les têtes sur mesure des employés, les couvre-chefs et ce qu'on tient en main. Tout est modelé ici, une seule matière par objet.
// Repère : y vers le haut, z vers l'avant, en mètres ; l'origine est au centre de la tête.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const c = new T.Color(), S = (r, a = 18, b = 14) => new T.SphereGeometry(r, a, b), C = (r1, r2, h, n = 14) => new T.CylinderGeometry(r1, r2, h, n), B = (x, y, z) => new T.BoxGeometry(x, y, z), K = (r, h, n = 8) => new T.ConeGeometry(r, h, n), O = (r, e, a = Math.PI * 2, n = 18) => new T.TorusGeometry(r, e, 7, n, a);
// pièces : [géométrie, couleur, position, rotation, échelle]
export function modeler(pieces, brillant = 0.55) {
  const l = pieces.map(([g, couleur, p = [0, 0, 0], r = [0, 0, 0], e = [1, 1, 1]]) => {
    const q = g.index ? g.toNonIndexed() : g.clone(); q.deleteAttribute("uv"); q.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...(Array.isArray(e) ? e : [e, e, e])))); c.set(couleur);
    q.setAttribute("color", new T.Float32BufferAttribute(Array.from({ length: q.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3)); return q;
  });
  const m = new T.Mesh(mergeGeometries(l), new T.MeshStandardMaterial({ vertexColors: true, roughness: brillant })); m.castShadow = true; return m;
}
const yeux = (g, couleur, x, y, z, r) => { for (const s of [-1, 1]) { const o = new T.Mesh(S(r, 10, 8), new T.MeshBasicMaterial({ color: couleur, fog: false })); o.position.set(s * x, y, z); g.add(o); } };
const VERT = "#0b6b3a", FONCE = "#074d2a", OS = "#f4ead2";

export const TETES = {
  // Le croco du logo : une tête toute blanche, deux points, un sourire, le reste en écailles.
  croco() {
    const l = [[S(0.235, 24, 18), "#fffdf7", [0, 0, 0.035], [0, 0, 0], [0.98, 1.06, 0.92]], [S(0.262, 24, 18), VERT, [0, 0.005, -0.03], [0, 0, 0], [1.02, 1.09, 0.94]], [O(0.225, 0.04, Math.PI * 2, 30), VERT, [0, 0.0, 0.075], [0, 0, 0], [1.03, 1.12, 1]]];
    for (const s of [-1, 1]) l.push([S(0.032, 12, 10), "#0a3d22", [s * 0.085, 0.055, 0.236], [0, 0, 0], [1, 1.15, 0.5]]); l.push([O(0.085, 0.014, Math.PI * 0.86, 16), "#0a3d22", [0, -0.045, 0.226], [0, 0, Math.PI * 1.07]]);
    for (let i = 0; i < 6; i++) { const a = 0.35 + i * 0.42; l.push([K(0.045, 0.1, 4), FONCE, [0, Math.cos(a) * 0.315, -0.03 - Math.sin(a) * 0.275], [-a, 0.78, 0]]); } for (let i = 0; i < 14; i++) { const a = -1.5 + (i % 7) * 0.5, h = i < 7 ? 0.12 : -0.02; l.push([K(0.022, 0.03, 3), "#fffdf7", [Math.sin(a) * 0.262, h, -0.06 - Math.abs(Math.cos(a)) * 0.235], [-1.5, 0, a]]); }
    return modeler(l, 0.5);
  },
  // Phacomochère : défenses, groin, verrues, crinière, et ce regard bleu d'intelligence artificielle.
  phaco() {
    const p = "#6d4a38", f = "#4a2f25", l = [[S(0.225, 20, 16), p, [0, 0.03, -0.01], [0, 0, 0], [1, 0.98, 0.95]], [C(0.115, 0.165, 0.27, 16), p, [0, -0.055, 0.21], [Math.PI / 2 + 0.12, 0, 0], [1.15, 1, 0.85]], [C(0.13, 0.122, 0.04, 18), "#c98a78", [0, -0.075, 0.35], [Math.PI / 2 + 0.12, 0, 0], [1.12, 1, 0.82]]];
    for (const s of [-1, 1]) {
      l.push([S(0.024, 8, 6), "#2a1713", [s * 0.045, -0.07, 0.37], [0, 0, 0], [0.8, 1.2, 0.6]], [O(0.115, 0.026, Math.PI * 0.8, 14), OS, [s * 0.155, -0.02, 0.24], [0.25, s * 0.5, s > 0 ? -0.95 : Math.PI - 1.55], [1, 1, 1]], [K(0.026, 0.07, 7), OS, [s * 0.258, 0.055, 0.215], [0, 0, s * -0.35]]);
      l.push([S(0.042, 9, 7), f, [s * 0.165, -0.03, 0.12]], [S(0.034, 9, 7), f, [s * 0.18, 0.04, 0.06]], [K(0.075, 0.18, 7), p, [s * 0.2, 0.2, -0.05], [-0.2, 0, s * -0.75], [1, 1, 0.45]], [B(0.1, 0.022, 0.03), f, [s * 0.085, 0.135, 0.185], [0, 0, s * 0.32]], [S(0.036, 10, 8), "#fff", [s * 0.083, 0.085, 0.178]]);
    }
    for (let i = 0; i < 9; i++) { const a = -0.45 + i * 0.32; l.push([K(0.035, 0.17 - Math.abs(i - 3) * 0.008, 5), "#1f1512", [Math.sin(i * 5) * 0.02, 0.03 + Math.cos(a) * 0.255, -0.01 - Math.sin(a) * 0.235], [-a, 0, Math.sin(i * 3) * 0.25]]); }
    const m = modeler(l, 0.75); yeux(m, "#4fc3ff", 0.083, 0.083, 0.203, 0.021); return m;
  },
  // La taupe de Berlin : démasquée depuis longtemps, mais elle garde les lunettes.
  taupe() {
    const p = "#39343d", l = [[S(0.23, 20, 16), p, [0, 0, 0], [0, 0, 0], [1, 1.02, 0.96]], [K(0.12, 0.24, 14), p, [0, -0.04, 0.24], [Math.PI / 2, 0, 0]], [S(0.045, 12, 10), "#ff8fa3", [0, -0.04, 0.365]], [B(0.085, 0.07, 0.02), "#fffaf0", [0, -0.135, 0.2], [0.25, 0, 0]], [B(0.006, 0.07, 0.024), "#cbbfae", [0, -0.135, 0.2], [0.25, 0, 0]]];
    for (const s of [-1, 1]) { l.push([C(0.075, 0.075, 0.03, 18), "#101014", [s * 0.09, 0.055, 0.2], [Math.PI / 2, 0, s * -0.25]], [O(0.075, 0.009), "#d9a04a", [s * 0.09, 0.055, 0.218], [0, s * 0.25, 0]], [B(0.012, 0.012, 0.22), "#d9a04a", [s * 0.19, 0.06, 0.1], [0, s * -0.15, 0]]); for (const k of [-1, 0, 1]) l.push([C(0.003, 0.003, 0.2, 4), "#ddd5cc", [s * 0.13, -0.06 + k * 0.025, 0.28], [0, s * -0.5, Math.PI / 2 + k * 0.16]]); }
    l.push([S(0.262, 22, 10), "#e9b52c", [0, 0.055, -0.015], [0, 0, 0], [1, 0.95, 1.05]].map((v, i) => (i ? v : new T.SphereGeometry(0.262, 22, 10, 0, 7, 0, Math.PI * 0.46))), [C(0.3, 0.31, 0.02, 24), "#cf9a1f", [0, 0.085, 0.02], [0.03, 0, 0], [0.95, 1, 1.1]], [C(0.05, 0.06, 0.06, 14), "#56525c", [0, 0.2, 0.225], [Math.PI / 2 - 0.35, 0, 0]]);
    const m = modeler(l, 0.6), lampe = new T.Mesh(new T.CircleGeometry(0.044, 16), new T.MeshBasicMaterial({ color: "#fff6c8", fog: false })); lampe.position.set(0, 0.211, 0.258); lampe.rotation.x = -0.35; m.add(lampe); return m;
  },
};
export const noeud = (couleur) => modeler([...[-1, 1].map((s) => [K(0.055, 0.1, 4), couleur, [s * 0.05, 0, 0], [0, 0, s * Math.PI / 2], [1, 1, 0.5]]), [S(0.024, 8, 6), couleur]], 0.5);
// Ce qui se pose sur une tête existante.
export const COIFFES = {
  casque: () => modeler([[O(0.335, 0.03, Math.PI, 24), "#f2efe9", [0, 0.03, 0]], ...[-1, 1].flatMap((s) => [[C(0.12, 0.12, 0.08, 20), "#17151b", [s * 0.335, 0, 0], [0, 0, Math.PI / 2]], [C(0.075, 0.075, 0.09, 20), "#ff5fa2", [s * 0.342, 0, 0], [0, 0, Math.PI / 2]]])], 0.35),
  // Récompense des œufs de sel : une couronne taillée dans la mine.
  couronne: () => { const m = modeler([[O(0.19, 0.022, Math.PI * 2, 24), "#e8b64a", [0, 0.2, 0], [Math.PI / 2, 0, 0]], ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return [new T.CylinderGeometry(0.012, 0.036, i % 2 ? 0.12 : 0.18, 5), i % 2 ? "#ffd9cb" : "#fff6ef", [Math.sin(a) * 0.19, 0.27 + (i % 2 ? 0 : 0.03), Math.cos(a) * 0.19], [Math.cos(a) * 0.18, 0, -Math.sin(a) * 0.18]]; })], 0.25); m.material.emissive = new T.Color("#ff9a5c"); m.material.emissiveIntensity = 0.35; return m; },
};
export const OBJETS = {
  verre: (couleur) => modeler([[C(0.045, 0.012, 0.085, 14), couleur, [0, 0.13, 0]], [C(0.05, 0.048, 0.01, 14), "#fffaf2", [0, 0.176, 0]], [C(0.007, 0.007, 0.08, 6), "#ffe9d2", [0, 0.055, 0]], [C(0.035, 0.038, 0.008, 14), "#ffe9d2", [0, 0.012, 0]], [C(0.004, 0.004, 0.13, 5), "#e8b64a", [0.03, 0.2, 0], [0, 0, -0.35]], [S(0.016, 8, 6), "#c01f35", [0.042, 0.215, 0]]], 0.2),
};
