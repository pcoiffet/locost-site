// Le fumoir : une petite grotte basse, un feu, des fauteuils club autour de tables basses. On s'y pose, on fait des ronds de fumée.
import * as T from "three";
import { toile, LIMELIGHT, JOSEFIN } from "casino/atelier";
import { PIECES } from "casino/plan";

const q = PIECES[4], FEU = { x: q.x, z: q.z - q.b * 0.87 };
export const FUMOIR = { hemi: 0.42, soleil: 0.5, lampes: [[FEU.x, 1.1, FEU.z + 1.2, 19, 10, "#ff8a3c"], [q.x - 4.7, 2.2, q.z + 0.9, 11, 7, "#ffc07a"], [q.x + 4.7, 2.2, q.z + 0.3, 11, 7, "#ffc07a"], [q.x - 0.6, 2.6, q.z + 3.8, 9, 7, "#ffb070"]] };
export const AMBIANCE = { x: FEU.x, z: FEU.z };

export function salleFumoir(A) {
  const { leger, alea, mat, pose, bois, laiton, sombre, acajou, verre, selLumineux, anime, obstacles, sieges } = A, monde = (an, k) => [q.x + Math.cos(an) * q.a * k, q.z + Math.sin(an) * q.b * k];
  let attiser, ardeur = 0; const cognac = mat("#8a4522", { roughness: 0.42, side: T.DoubleSide }), sapin = mat("#1d4a3a", { roughness: 0.55, side: T.DoubleSide }), braise = new T.MeshBasicMaterial({ color: "#ff7a2c", fog: false }), cape = mat("#5b3018", { roughness: 0.85 });

  // ---- Tapis persans.
  const persan = (fond, bord, fil) => toile(768, 512, (c, l, h) => {
    c.fillStyle = bord; c.fillRect(0, 0, l, h); c.fillStyle = fond; c.fillRect(66, 66, l - 132, h - 132); c.strokeStyle = fil; c.lineWidth = 5; for (const m of [10, 58, 74]) c.strokeRect(m, m, l - 2 * m, h - 2 * m);
    const los = (x, y, r, s) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * s, y); c.lineTo(x, y + r); c.lineTo(x - r * s, y); c.closePath(); };
    c.fillStyle = fil; for (let x = 34; x < l; x += 35) for (const y of [34, h - 34]) { los(x, y, 13, 0.8); c.fill(); } for (let y = 68; y < h - 40; y += 35) for (const x of [34, l - 34]) { los(x, y, 13, 0.8); c.fill(); }
    for (const [r, f] of [[160, bord], [132, fil], [122, fond], [84, fil], [74, bord], [34, fil]]) { c.fillStyle = f; los(l / 2, h / 2, r, 1.5); c.fill(); }
    for (const [x, y] of [[150, 140], [l - 150, 140], [150, h - 140], [l - 150, h - 140]]) for (const [r, f] of [[52, fil], [44, bord], [18, fil]]) { c.fillStyle = f; los(x, y, r, 1.1); c.fill(); }
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(0,0,0,${alea() * 0.13})`; c.fillRect(alea() * l, alea() * h, 9, 1.5); }
  });
  const tapis = (x, z, l, h, ry, t, y) => { const g = A.groupe(q.x + x, q.z + z, ry), p = pose(new T.PlaneGeometry(l, h), mat("#ffffff", { map: t, roughness: 1 }), 0, y, 0, g, false); p.rotation.x = -Math.PI / 2; };
  tapis(0, -2.6, 6, 4, 0, persan("#5d1322", "#132c3a", "#d9ab63"), 0.016); tapis(-4.9, 0.9, 4.2, 3, 0.35, persan("#123c36", "#4a1420", "#d3a867"), 0.02); tapis(4.9, 0.3, 4.2, 3, -0.3, persan("#3a1a3e", "#1d2c22", "#d9ab63"), 0.024);

  // ---- Fauteuil club : une coque ronde, un coussin, quatre billes de laiton.
  const coque = new T.LatheGeometry([[0.36, 0.14], [0.36, 0.7], [0.385, 0.77], [0.45, 0.8], [0.515, 0.77], [0.54, 0.7], [0.5, 0.14]].map(([r, y]) => new T.Vector2(r, y)), 30, Math.PI * 0.27, Math.PI * 1.46);
  const bout = new T.CapsuleGeometry(0.088, 0.5, 5, 12), coussin = new T.CylinderGeometry(0.37, 0.385, 0.17, 26), base = new T.CylinderGeometry(0.47, 0.45, 0.16, 26), bille = new T.SphereGeometry(0.045, 10, 8);
  const fauteuil = (x, z, cx, cz, m) => {
    const ry = Math.atan2(cx - x, cz - z), g = A.groupe(q.x + x, q.z + z, ry); pose(coque, m, 0, 0, 0, g); pose(base, m, 0, 0.17, 0, g); pose(coussin, m, 0, 0.335, 0.03, g);
    for (const s of [-1, 1]) pose(bout, m, s * 0.337, 0.45, 0.298, g); for (const [a, b] of [[-0.3, -0.26], [0.3, -0.26], [-0.3, 0.3], [0.3, 0.3]]) pose(bille, laiton, a, 0.045, b, g);
    sieges.push({ x: q.x + x, z: q.z + z, ry, table: "fumoir", h: 0.03, genre: "salon", avant: true, cx: q.x + cx, cz: q.z + cz, portee: 1.4 }); obstacles.push({ x: q.x + x, z: q.z + z, r: 0.5 });
  };

  // ---- Fumées : un filet au-dessus de chaque cendrier, une nappe sous la voûte, les ronds soufflés par les joueurs.
  const volute = toile(128, 128, (c) => { for (let i = 0; i < 26; i++) { const x = 64 + (alea() - 0.5) * 56, y = 64 + (alea() - 0.5) * 56, r = 14 + alea() * 24, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(255,240,228,.16)"); g.addColorStop(1, "rgba(255,240,228,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); } });
  const bouffee = (o = 0) => { const s = new T.Sprite(new T.SpriteMaterial({ map: volute, transparent: true, opacity: o, depthWrite: false, rotation: alea() * 6 })); A.ici.add(s); return s; };
  const filet = (x, y, z) => { const l = Array.from({ length: leger ? 2 : 3 }, () => bouffee()), d = alea() * 9; anime.push((t) => l.forEach((s, i) => { const k = ((t + d) / 5 + i / l.length) % 1; s.position.set(x + Math.sin(t * 0.7 + k * 5 + d) * 0.09 * k, y + k * 1.25, z + Math.cos(t * 0.5 + k * 4) * 0.07 * k); s.scale.setScalar(0.09 + k * 0.5); s.material.opacity = 0.75 * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.05)) * (1 - k * 0.5); })); };
  for (let i = 0; i < (leger ? 5 : 10); i++) { const s = bouffee(0.34), a = i * 2.4, r = 1.5 + (i % 4) * 1.5, y = 2.35 + (i % 3) * 0.32; s.scale.set(5.5, 1.5, 1); s.material.rotation = 0; anime.push((t) => { const b = a + t * 0.02; s.position.set(q.x + Math.cos(b) * r * 1.1, y + Math.sin(t * 0.15 + i) * 0.12, q.z + Math.sin(b) * r * 0.85); s.material.opacity = 0.26 + 0.1 * Math.sin(t * 0.2 + i * 1.7); }); }
  const tore = new T.TorusGeometry(0.1, 0.022, 8, 28), ronds = [];
  function souffler(x, y, z, ry) {
    for (let n = 0; n < 3; n++) { const m = new T.Mesh(tore, new T.MeshBasicMaterial({ color: "#fff0e4", transparent: true, opacity: 0, depthWrite: false })); m.rotation.y = ry; A.ici.add(m); ronds.push({ m, x, y, z, dx: Math.sin(ry), dz: Math.cos(ry), ry, age: -0.32 * n, avant: null }); }
  }
  anime.push((t) => { for (let i = ronds.length - 1; i >= 0; i--) { const r = ronds[i]; r.age += Math.min(0.1, r.avant === null ? 0 : t - r.avant); r.avant = t; const k = r.age / 3.4; if (k >= 1) { r.m.removeFromParent(); r.m.material.dispose(); ronds.splice(i, 1); continue; } if (k < 0) continue; const d = 0.28 + 1.5 * (1 - (1 - k) ** 2); r.m.position.set(r.x + r.dx * d, r.y + k * k * 0.55, r.z + r.dz * d); r.m.scale.setScalar(0.45 + 2.6 * Math.sqrt(k)); r.m.scale.z *= 0.6; r.m.rotation.set(Math.sin(t * 2 + i) * 0.12, r.ry, 0); r.m.material.opacity = 0.62 * Math.min(1, k * 9) * (1 - k); } });

  // ---- Cigare posé, cendrier de cristal, verre ambré, bougie de sel.
  const cristal = mat("#e9f4f2", { transparent: true, opacity: 0.6, roughness: 0.05 }), ambre = mat("#c96a1e", { roughness: 0.2, emissive: "#6b2c06" });
  const cendrier = (x, y, z, ry, g, gx, gz) => { pose(new T.CylinderGeometry(0.12, 0.1, 0.045, 8), cristal, x, y + 0.023, z, g, false); pose(new T.CylinderGeometry(0.088, 0.088, 0.01, 16), sombre, x, y + 0.042, z, g, false); const c = A.groupe(x, z, ry, g); c.position.y = y + 0.062; for (const [m, l, d, r] of [[cape, 0.17, 0.075, 0.014], [laiton, 0.016, 0.03, 0.0148], [braise, 0.012, 0.166, 0.0135]]) { const e = pose(new T.CylinderGeometry(r, r, l, 10), m, 0, 0.012, d, c, false); e.rotation.x = Math.PI / 2; } filet(gx + Math.sin(ry) * 0.17 + x, y + 0.1, gz + Math.cos(ry) * 0.17 + z); };
  const dose = (x, y, z, g) => { pose(new T.CylinderGeometry(0.045, 0.04, 0.1, 12), verre, x, y + 0.05, z, g, false); pose(new T.CylinderGeometry(0.039, 0.036, 0.045, 12), ambre, x, y + 0.026, z, g, false); };
  const table = (x, z, r, garnir) => {
    const g = A.groupe(q.x + x, q.z + z), h = 0.46; pose(new T.CylinderGeometry(r, r * 0.96, 0.05, 40), acajou, 0, h, 0, g); const b = pose(new T.TorusGeometry(r, 0.016, 8, 48), laiton, 0, h + 0.012, 0, g); b.rotation.x = Math.PI / 2; pose(new T.CylinderGeometry(0.07, 0.11, h - 0.05, 14), laiton, 0, h / 2, 0, g); pose(new T.CylinderGeometry(r * 0.5, r * 0.56, 0.05, 28), sombre, 0, 0.03, 0, g);
    obstacles.push({ x: q.x + x, z: q.z + z, r: r + 0.02 }); garnir(g, h + 0.027);
  };
  const bougie = (x, y, z, g, gx, gz) => { pose(new T.CylinderGeometry(0.055, 0.07, 0.13, 7), selLumineux, x, y + 0.065, z, g); const l = A.lueur(gx + x, y + 0.16, gz + z, 0.85, 0.8), d = alea() * 9; anime.push((t) => { l.material.opacity = 0.7 + 0.12 * Math.sin(t * 5 + d) * Math.sin(t * 2.1); }); };

  // Devant le feu : quatre fauteuils de cuir cognac.
  table(0, -2.7, 0.62, (g, y) => { const X = q.x, Z = q.z - 2.7; cendrier(0.22, y, 0.1, 0.8, g, X, Z); bougie(-0.05, y, -0.18, g, X, Z); dose(-0.36, y, 0.16, g); dose(0.36, y, -0.24, g); });
  for (const [x, z] of [[-1.95, -3.1], [1.95, -3.1], [-1.05, -1.05], [1.05, -1.05]]) fauteuil(x, z, 0, -2.7, cognac);
  // À l'ouest : trois fauteuils verts. À l'est : trois autres, autour d'un narguilé.
  table(-4.9, 0.9, 0.48, (g, y) => { const X = q.x - 4.9, Z = q.z + 0.9; cendrier(0.12, y, 0.14, -0.6, g, X, Z); bougie(-0.16, y, -0.1, g, X, Z); dose(0.24, y, -0.17, g); });
  for (const a of [2.5, 4.4, 0.35]) fauteuil(-4.9 + Math.cos(a) * 1.42, 0.9 + Math.sin(a) * 1.42, -4.9, 0.9, sapin);
  table(4.9, 0.3, 0.48, (g, y) => {
    const X = q.x + 4.9, Z = q.z + 0.3; pose(new T.SphereGeometry(0.12, 18, 14), mat("#1f6f86", { transparent: true, opacity: 0.8, roughness: 0.08, emissive: "#0c3642" }), 0, y + 0.11, 0, g); pose(new T.CylinderGeometry(0.03, 0.05, 0.12, 12), laiton, 0, y + 0.25, 0, g); pose(new T.CylinderGeometry(0.016, 0.02, 0.4, 10), laiton, 0, y + 0.45, 0, g); for (const [r, h] of [[0.045, 0.38], [0.035, 0.52]]) pose(new T.SphereGeometry(r, 12, 8), laiton, 0, y + h, 0, g); pose(new T.CylinderGeometry(0.1, 0.03, 0.03, 18), laiton, 0, y + 0.63, 0, g); pose(new T.CylinderGeometry(0.055, 0.03, 0.07, 14), cape, 0, y + 0.68, 0, g); pose(new T.CylinderGeometry(0.038, 0.038, 0.02, 10), braise, 0, y + 0.72, 0, g, false);
    for (const s of [0.5, 2.7]) { const p = (r, h) => new T.Vector3(Math.cos(s) * r, y + h, Math.sin(s) * r); pose(new T.TubeGeometry(new T.CatmullRomCurve3([p(0.04, 0.3), p(0.2, 0.36), p(0.32, 0.12), p(0.36, 0.02), new T.Vector3(Math.cos(s + 0.6) * 0.38, y + 0.015, Math.sin(s + 0.6) * 0.38)]), 24, 0.011, 7), mat("#7a1f2b", { roughness: 0.6 }), 0, 0, 0, g); } filet(X, y + 0.74, Z);
  });
  for (const a of [0.6, 2.75, 4.7]) fauteuil(4.9 + Math.cos(a) * 1.42, 0.3 + Math.sin(a) * 1.42, 4.9, 0.3, sapin);
  // Le coin des échecs, partie abandonnée en cours de route.
  table(-1.6, 3.6, 0.46, (g, y) => {
    const cases = toile(256, 256, (c) => { for (let i = 0; i < 64; i++) { c.fillStyle = (i + (i >> 3)) % 2 ? "#4a2316" : "#ecd2ac"; c.fillRect((i % 8) * 32, (i >> 3) * 32, 32, 32); } }); pose(new T.BoxGeometry(0.54, 0.03, 0.54), bois, 0, y + 0.012, 0, g); const p = pose(new T.PlaneGeometry(0.48, 0.48), mat("#ffffff", { map: cases, roughness: 0.4 }), 0, y + 0.029, 0, g, false); p.rotation.x = -Math.PI / 2;
    const pion = new T.LatheGeometry([[0, 0], [0.02, 0], [0.018, 0.012], [0.008, 0.025], [0.008, 0.04], [0.014, 0.048], [0, 0.066]].map(([r, h]) => new T.Vector2(r, h)), 12), roi = pion.clone().scale(1.25, 1.75, 1.25), clair = mat("#ffe6d4", { roughness: 0.3 }), noir = mat("#2a1216", { roughness: 0.3 }), c = (n) => (n - 3.5) * 0.06;
    for (const [m, l] of [[clair, "a0 b0 e0 h0 a1 b1 c1 f1 g1 h1 d3 e3 c2"], [noir, "a7 d7 e7 h7 a6 b6 c6 f6 g6 h6 d4 e5 f5"]]) for (const e of l.split(" ")) { const v = +e[1]; pose(v === 0 || v === 7 ? roi : pion, m, c("abcdefgh".indexOf(e[0])), y + 0.03, c(v), g); }
  });
  for (const s of [-1, 1]) fauteuil(-1.6, 3.6 + s * 1.2, -1.6, 3.6, cognac);

  // ---- La cheminée : manteau taillé dans le sel, feu, et le portrait de la maison.
  {
    const g = A.groupe(FEU.x, FEU.z), sel = A.bloc, pierre = mat("#c99a86", { roughness: 0.6 }); for (const s of [-1, 1]) { pose(new T.BoxGeometry(0.42, 1.28, 0.62), pierre, s * 1.02, 0.64, 0, g); pose(new T.BoxGeometry(0.5, 0.1, 0.7), laiton, s * 1.02, 0.05, 0, g); pose(new T.BoxGeometry(0.48, 0.07, 0.68), laiton, s * 1.02, 1.26, 0, g); }
    pose(new T.BoxGeometry(2.46, 0.36, 0.62), pierre, 0, 1.46, 0, g); pose(new T.BoxGeometry(2.76, 0.09, 0.8), bois, 0, 1.68, 0.02, g); pose(new T.BoxGeometry(1.66, 1.3, 0.08), sombre, 0, 0.65, -0.28, g); pose(new T.BoxGeometry(2.7, 0.07, 0.6), sombre, 0, 0.035, 0.52, g); pose(new T.BoxGeometry(2.1, 3.4, 0.45), pierre, 0, 3.4, -0.16, g); for (const y of [1.95, 3.3]) pose(new T.BoxGeometry(2.16, 0.05, 0.49), laiton, 0, y, -0.16, g);
    for (const [x, r, l] of [[-0.05, 0.35, 0.95], [0.08, -0.4, 0.85], [0, 0.06, 0.7]]) { const b = pose(new T.CylinderGeometry(0.075, 0.085, l, 9), cape, x, 0.15 + (l < 0.8 ? 0.13 : 0), 0.02, g); b.rotation.set(0, r, Math.PI / 2); } for (let i = 0; i < 9; i++) pose(new T.DodecahedronGeometry(0.05 + alea() * 0.04, 0), i % 3 ? braise : sel, (alea() - 0.5) * 0.9, 0.09, 0.02 + (alea() - 0.5) * 0.3, g, false);
    const flamme = toile(64, 128, (c) => { const d = c.createLinearGradient(0, 128, 0, 0); d.addColorStop(0, "rgba(255,240,170,1)"); d.addColorStop(0.35, "rgba(255,160,50,.95)"); d.addColorStop(0.75, "rgba(255,80,20,.5)"); d.addColorStop(1, "rgba(200,30,0,0)"); c.fillStyle = d; c.beginPath(); c.moveTo(32, 0); c.bezierCurveTo(40, 44, 62, 66, 58, 98); c.bezierCurveTo(55, 122, 44, 127, 32, 127); c.bezierCurveTo(20, 127, 9, 122, 6, 98); c.bezierCurveTo(2, 66, 26, 48, 32, 0); c.filter = "blur(3px)"; c.fill(); });
    [[-0.32, 0.6, 0], [-0.12, 0.85, 1], [0.12, 0.95, 2], [0.32, 0.65, 3], [0, 0.7, 4]].forEach(([x, h, i]) => { const f = new T.Sprite(new T.SpriteMaterial({ map: flamme, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); f.center.set(0.5, 0); f.position.set(FEU.x + x, 0.14, FEU.z + 0.08 + i * 0.012); A.ici.add(f); anime.push((t) => { const v = 0.82 + 0.16 * Math.sin(t * 9.1 + i * 2.1) + 0.1 * Math.sin(t * 14.7 + i); const b = 1 + ardeur * 0.85; f.scale.set(h * 0.52 * (1.1 - v * 0.15) * (1 + ardeur * 0.3), h * v * b, 1); if (!i) ardeur = Math.max(0, ardeur - 0.0028); f.material.rotation = Math.sin(t * 5.3 + i * 1.7) * 0.09; }); });
    attiser = () => { ardeur = 1; }; const foyer = A.lueur(FEU.x, 0.6, FEU.z + 0.35, 3.4, 0.6); anime.push((t) => { foyer.material.opacity = 0.55 + 0.1 * Math.sin(t * 8) * Math.sin(t * 3.1); });
    // Le croco, en ancêtre.
    const portrait = toile(720, 540, (c, l, h) => { const d = c.createRadialGradient(l / 2, h / 2, 40, l / 2, h / 2, 430); d.addColorStop(0, "#f4e2c4"); d.addColorStop(1, "#b98f5e"); c.fillStyle = d; c.fillRect(0, 0, l, h); }), im = new Image(); im.onload = () => { const c = portrait.image.getContext("2d"); c.drawImage(im, 90, 82, 540, 360); portrait.needsUpdate = true; }; im.src = "/assets/images/locost.png";
    pose(new T.BoxGeometry(1.66, 1.28, 0.08), laiton, 0, 2.52, 0.1, g); const p = pose(new T.PlaneGeometry(1.46, 1.095), new T.MeshBasicMaterial({ map: portrait, color: "#d8c4ae" }), 0, 2.52, 0.145, g, false); p.receiveShadow = false;
    for (const s of [-1, 1]) bougie(s * 1.12, 1.725, 0.1, g, FEU.x, FEU.z); pose(new T.CylinderGeometry(0.06, 0.09, 0.2, 8), verre, 0.62, 1.82, 0.12, g, false); for (const x of [-0.7, -0.5]) pose(new T.BoxGeometry(0.16, 0.11, 0.22), cape, x, 1.78, 0.1, g);
    for (const x of [-0.95, 0, 0.95]) obstacles.push({ x: FEU.x + x, z: FEU.z, r: 0.78 });
  }

  // ---- Cave à cigares contre la paroi ouest, gramophone à l'est, et le règlement.
  {
    const [x, z] = monde(Math.PI + 0.42, 0.86), g = A.groupe(x, z, Math.atan2(q.x - x, q.z - z)); pose(new T.BoxGeometry(1.5, 1.95, 0.42), acajou, 0, 0.975, 0, g); pose(new T.BoxGeometry(1.6, 0.08, 0.5), bois, 0, 1.98, 0, g); pose(new T.PlaneGeometry(1.32, 1.68), new T.MeshBasicMaterial({ color: "#a35a26", fog: false }), 0, 1, 0.216, g, false);
    for (let r = 0; r < 4; r++) { pose(new T.BoxGeometry(1.34, 0.035, 0.1), bois, 0, 0.3 + r * 0.42, 0.25, g); for (let i = 0; i < 3; i++) { pose(new T.BoxGeometry(0.34, 0.17, 0.09), [cape, sombre, sapin][(i + r) % 3], (i - 1) * 0.42, 0.405 + r * 0.42, 0.25, g); pose(new T.BoxGeometry(0.2, 0.06, 0.092), laiton, (i - 1) * 0.42, 0.405 + r * 0.42, 0.252, g); } }
    pose(new T.BoxGeometry(0.03, 1.72, 0.05), laiton, 0, 1, 0.32, g); for (const s of [-0.68, 0.68]) pose(new T.BoxGeometry(0.05, 1.75, 0.12), bois, s, 1, 0.26, g); obstacles.push({ x, z, r: 0.75 });
  }
  {
    const [x, z] = monde(-0.42, 0.86), g = A.groupe(x, z, Math.atan2(q.x - x, q.z - z)); pose(new T.BoxGeometry(0.95, 0.75, 0.55), acajou, 0, 0.375, 0, g); pose(new T.BoxGeometry(1.02, 0.05, 0.62), laiton, 0, 0.77, 0, g); pose(new T.BoxGeometry(0.44, 0.16, 0.44), bois, 0, 0.87, 0, g);
    const d = A.vif(A.groupe(0, 0, 0, g)); d.position.y = 0.965; pose(new T.CylinderGeometry(0.19, 0.19, 0.015, 30), sombre, 0, 0, 0, d); pose(new T.CylinderGeometry(0.06, 0.06, 0.018, 20), mat("#a81f35"), 0.004, 0.001, 0, d); anime.push((t) => { d.rotation.y = -t * 3.4; });
    const pav = new T.LatheGeometry([[0.02, 0], [0.03, 0.18], [0.07, 0.34], [0.17, 0.48], [0.34, 0.56]].map(([r, h]) => new T.Vector2(r, h)), 12), p = pose(pav, mat("#d9a04a", { roughness: 0.25, metalness: 0.6, emissive: "#4a2a08", side: T.DoubleSide }), -0.12, 1.06, -0.16, g); p.rotation.set(0.75, 0, 0.2); const c = pose(new T.CylinderGeometry(0.02, 0.02, 0.28, 8), laiton, -0.13, 0.98, -0.18, g); c.rotation.x = 0.1; obstacles.push({ x, z, r: 0.6 });
  }
  {
    const an = 2.55, [x, z] = monde(an, 0.92), g = A.groupe(x, z, Math.atan2(q.x - x, q.z - z)), t = toile(640, 400, (c, l, h) => { c.fillStyle = "#1a1016"; c.fillRect(0, 0, l, h); c.strokeStyle = "#e2b062"; c.lineWidth = 9; c.strokeRect(12, 12, l - 24, h - 24); c.textAlign = "center"; c.fillStyle = "#ffe2b4"; c.font = `62px ${LIMELIGHT}`; c.fillText("Prière de fumer", l / 2, 112); c.font = `500 35px ${JOSEFIN}`; ["Fumer tue. Ici, le sel aussi.", "Les tilts se font assis.", "Le cendrier n'est pas un trophée."].forEach((s, i) => c.fillText(s, l / 2, 192 + i * 58)); });
    for (const s of [-0.55, 0.55]) pose(new T.CylinderGeometry(0.03, 0.03, 2, 8), laiton, s, 1, 0, g); pose(new T.BoxGeometry(1.36, 0.86, 0.05), laiton, 0, 1.6, 0, g); const p = pose(new T.PlaneGeometry(1.28, 0.8), new T.MeshBasicMaterial({ map: t }), 0, 1.6, 0.03, g, false); p.receiveShadow = false; obstacles.push({ x, z, r: 0.55 });
  }
  for (const [an, t] of [[0.35, 0.42], [2.95, 0.4], [-1.05, 0.42], [-2.1, 0.42], [1.75, 0.38]]) A.lampeDeSel(...monde(an, 0.93), t);

  return { souffler, attiser: () => attiser() };
}
