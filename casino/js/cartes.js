// Les cartes à jouer : une seule planche pour les 52 faces et le dos. Les figures sont les têtes de « Qui m'a troll ? ».
import * as T from "three";
import { FIGURES, COULEURS } from "casino/regles";

const L = 128, H = 186, COLS = 14, OR = "#c98a34", ROUGE = "#b81f34", NOIR = "#1d1a22";
const TETES = ["trohlouleloup", "benteprod", "yeyo671", "bouffeur2pieds92", "masteryiffic", "pike", "elzozo99", "mangeurrdecaca", "betifyblackjack", "galipan", "tapetoncrack93", "shoshh"];      // valets, dames, puis rois : un pote par figure
const texte = (c, s, x, y, t, g = 700) => { c.font = `${g} ${t}px "Josefin Sans", sans-serif`; c.fillText(s, x, y); };

function pique(c, x, y, r, s) {      // les quatre couleurs dessinées, pour ne pas dépendre des polices de l'appareil
  c.save(); c.translate(x, y); c.scale(r, r); c.beginPath();
  if (s === 3) { c.moveTo(0, -1); c.lineTo(0.72, 0); c.lineTo(0, 1); c.lineTo(-0.72, 0); }
  else if (s === 1) { c.moveTo(0, 0.95); c.bezierCurveTo(-1.5, -0.15, -0.8, -1.15, 0, -0.42); c.bezierCurveTo(0.8, -1.15, 1.5, -0.15, 0, 0.95); }
  else { if (s === 0) { c.moveTo(0, -1); c.bezierCurveTo(1.5, 0.15, 0.75, 1, 0.08, 0.42); c.lineTo(-0.08, 0.42); c.bezierCurveTo(-0.75, 1, -1.5, 0.15, 0, -1); } else for (const [a, b] of [[0, -0.5], [-0.5, 0.22], [0.5, 0.22]]) { c.moveTo(a + 0.45, b); c.arc(a, b, 0.45, 0, 7); } c.moveTo(-0.08, 0.1); c.lineTo(0.08, 0.1); c.lineTo(0.3, 0.98); c.lineTo(-0.3, 0.98); }
  c.fill(); c.restore();
}
function face(c, v, tete) {
  const f = v % 13, s = Math.floor(v / 13), encre = s % 2 ? ROUGE : NOIR; c.fillStyle = "#fffaf0"; c.fillRect(0, 0, L, H); c.textAlign = "center"; c.textBaseline = "alphabetic";
  const coin = () => { c.fillStyle = encre; texte(c, FIGURES[f], f === 9 ? 25 : 21, 38, f === 9 ? 35 : 40); pique(c, 21, 56, 12, s); };
  if (f >= 10) {
    c.fillStyle = ["#e9dcc0", "#f3d9cf", "#d8e2d2"][f - 10]; c.fillRect(38, 14, 78, H - 28); c.strokeStyle = OR; c.lineWidth = 3; c.strokeRect(38, 14, 78, H - 28);
    if (tete) { c.save(); c.beginPath(); c.rect(39.5, 15.5, 75, H - 31); c.clip(); const k = 92 / tete.width; c.drawImage(tete, 31, 62, 92, tete.height * k); c.restore(); } else { c.fillStyle = encre; pique(c, 77, 106, 30, s); }
    c.fillStyle = OR; c.beginPath(); if (f === 12) for (const [x, y] of [[52, 60], [52, 34], [64, 47], [77, 27], [90, 47], [102, 34], [102, 60]]) c.lineTo(x, y); else if (f === 11) { c.moveTo(56, 60); c.quadraticCurveTo(77, 22, 98, 60); c.quadraticCurveTo(77, 46, 56, 60); } else { c.moveTo(50, 60); c.lineTo(58, 36); c.lineTo(98, 32); c.lineTo(104, 58); } c.closePath(); c.fill();
    c.fillStyle = encre; pique(c, 100, 154, 12, s);
  } else { c.fillStyle = encre; if (f === 0) { pique(c, 74, 108, 40, s); if (s === 0) { c.fillStyle = "#fffaf0"; texte(c, "SEL", 74, 116, 22); } } else { pique(c, 80, 124, 27, s); texte(c, FIGURES[f], f === 9 ? 76 : 80, 78, 54); } }
  coin();
}
function dos(c) {
  c.fillStyle = "#fffaf0"; c.fillRect(0, 0, L, H); c.fillStyle = "#6d1530"; c.fillRect(8, 8, L - 16, H - 16); c.strokeStyle = "#e2b062"; c.lineWidth = 2; c.save(); c.beginPath(); c.rect(12, 12, L - 24, H - 24); c.clip();
  for (let y = 0; y < H + 16; y += 14) for (let x = (y / 14) % 2 ? 0 : 14; x < L + 16; x += 28) for (const r of [14, 8]) { c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.stroke(); }
  c.restore(); c.fillStyle = "#6d1530"; c.beginPath(); c.arc(L / 2, H / 2, 27, 0, 7); c.fill(); c.lineWidth = 3; c.stroke(); c.fillStyle = "#ffe2b4"; c.textAlign = "center"; c.font = "30px Limelight, serif"; c.fillText("S", L / 2, H / 2 + 11);
}

export function creerCartes(A) {
  const planche = document.createElement("canvas"); planche.width = COLS * L; planche.height = 4 * H; const x = planche.getContext("2d");
  const case_ = (v) => (v < 0 ? [13, 0] : [v % 13, Math.floor(v / 13)]), peindre = (v, tete) => { const [i, j] = case_(v); x.save(); x.translate(i * L, j * H); x.beginPath(); x.rect(0, 0, L, H); x.clip(); v < 0 ? dos(x) : face(x, v, tete); x.restore(); };
  for (let v = -1; v < 52; v++) peindre(v); x.fillStyle = "#f4ead9"; x.fillRect(13 * L, H, L, H);
  const carte = new T.CanvasTexture(planche); carte.colorSpace = T.SRGBColorSpace; carte.anisotropy = 8; const matiere = A.mat("#ffffff", { map: carte, roughness: 0.55 });
  let versions = 0; const mini = {};
  TETES.forEach((cle, i) => { const im = new Image(); im.onload = () => { const v = (i % 4) * 13 + 10 + Math.floor(i / 4); peindre(v, im); carte.needsUpdate = true; delete mini[v]; versions++; }; im.src = `/qui-ma-troll/visages/${cle}.webp`; });
  // Géométrie d'une carte : face dessus, dos dessous. Une par valeur, faite à la demande.
  const geos = {}, geo = (v) => geos[v] ??= (() => { const g = new T.BoxGeometry(0.235, 0.004, 0.34), uv = g.attributes.uv, poser = (debut, [i, j]) => { for (let k = 0; k < 4; k++) uv.setXY(debut + k, (i + uv.getX(debut + k)) / COLS, 1 - (j + 1 - uv.getY(debut + k)) / 4); }; for (let f = 0; f < 6; f++) poser(f * 4, f === 2 ? case_(v) : f === 3 ? case_(-1) : [13, 1]); return g; })();
  return {
    matiere, geo, get versions() { return versions; },
    // La même carte en petite image, pour le panneau.
    image(v) { return mini[v] ??= (() => { const c = document.createElement("canvas"); c.width = L; c.height = H; const [i, j] = case_(v); c.getContext("2d").drawImage(planche, i * L, j * H, L, H, 0, 0, L, H); return c.toDataURL("image/webp", 0.9); })(); },
  };
}
