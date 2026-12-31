// Les machines à sel : quatre bandits manchots taillés dans la mine. Les symboles tirés viennent de la base ; ici on ne fait que tourner les rouleaux.
import * as T from "three";
import { toile, LIMELIGHT, JOSEFIN } from "casino/atelier";
import { SYMBOLES, GAINS, MISES_MACHINE, grains } from "casino/regles";

const $ = (s) => document.querySelector(s), TAU = Math.PI * 2, BANDE = [6, 5, 4, 6, 3, 5, 2, 6, 1, 4, 5, 0], CRAN = TAU / BANDE.length, R = 0.27;

// Les sept symboles, dessinés dans un carré de rayon r autour de (x, y).
export function symbole(c, n, x, y, r) {
  c.save(); c.translate(x, y); c.scale(r / 50, r / 50); c.lineJoin = c.lineCap = "round"; const rond = (a, b, k, f) => { c.fillStyle = f; c.beginPath(); c.arc(a, b, k, 0, 7); c.fill(); };
  if (n === 0) { rond(0, 0, 44, "#0b6b3a"); rond(2, 1, 33, "#fffdf7"); rond(-8, -8, 5, "#0a3d22"); rond(15, -8, 5, "#0a3d22"); c.strokeStyle = "#0a3d22"; c.lineWidth = 5; c.beginPath(); c.arc(4, 4, 15, 0.35, 2.7); c.stroke(); c.fillStyle = "#0b6b3a"; for (let i = 0; i < 5; i++) { const a = Math.PI + i * 0.5; c.save(); c.rotate(a + 0.55); c.beginPath(); c.moveTo(40, -8); c.lineTo(54, 0); c.lineTo(40, 8); c.fill(); c.restore(); } }
  if (n === 1) { c.fillStyle = "#6d4a38"; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 14, -30); c.lineTo(s * 40, -46); c.lineTo(s * 36, -14); c.fill(); } rond(0, -4, 36, "#7b5440"); c.fillStyle = "#c98a78"; c.beginPath(); c.ellipse(0, 16, 22, 16, 0, 0, 7); c.fill(); rond(-8, 16, 4, "#2a1713"); rond(8, 16, 4, "#2a1713"); for (const s of [-1, 1]) { rond(s * 14, -12, 8, "#fff"); rond(s * 14, -12, 4.5, "#1f8fe0"); c.strokeStyle = "#f4ead2"; c.lineWidth = 9; c.beginPath(); c.arc(s * 24, 12, 16, s > 0 ? -0.5 : Math.PI - 1, s > 0 ? 1 : Math.PI + 0.5); c.stroke(); } c.strokeStyle = "#2a1713"; c.lineWidth = 6; c.beginPath(); c.moveTo(-26, -28); c.lineTo(-7, -21); c.moveTo(26, -28); c.lineTo(7, -21); c.stroke(); }
  if (n === 2) { const f = (l, p) => { c.fillStyle = l; c.beginPath(); p.forEach(([a, b]) => c.lineTo(a, b)); c.fill(); }; f("#58c7e8", [[-42, -12], [-24, -36], [24, -36], [42, -12], [0, 42]]); f("#a8ecff", [[-42, -12], [-24, -36], [-14, -12]]); f("#d9f8ff", [[-24, -36], [24, -36], [14, -12], [-14, -12]]); f("#8adcf5", [[24, -36], [42, -12], [14, -12]]); f("#7bd3ee", [[-14, -12], [14, -12], [0, 42]]); f("#3aa6cc", [[14, -12], [42, -12], [0, 42]]); }
  if (n === 3) { c.fillStyle = "#fff3dc"; c.beginPath(); c.moveTo(0, -44); c.bezierCurveTo(26, -44, 36, -4, 34, 12); c.bezierCurveTo(32, 34, 16, 43, 0, 43); c.bezierCurveTo(-16, 43, -32, 34, -34, 12); c.bezierCurveTo(-36, -4, -26, -44, 0, -44); c.fill(); for (const [a, b, k] of [[-14, -14, 5], [12, -22, 4], [18, 8, 6], [-8, 16, 4], [4, 30, 5], [-22, 8, 3]]) rond(a, b, k, "#e0a85a"); c.strokeStyle = "#8a4a22"; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-34, -2); for (const [a, b] of [[-22, -9], [-12, 3], [0, -8], [10, 4], [22, -7], [34, 2]]) c.lineTo(a, b); c.stroke(); }
  if (n === 4) { c.fillStyle = "#ff5fa2"; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 20, 0); c.lineTo(s * 46, -20); c.lineTo(s * 39, 0); c.lineTo(s * 46, 20); c.fill(); } rond(0, 0, 27, "#ffd23f"); c.save(); c.beginPath(); c.arc(0, 0, 27, 0, 7); c.clip(); c.strokeStyle = "#7a4fd0"; c.lineWidth = 9; for (const k of [-24, 0, 24]) { c.beginPath(); c.moveTo(k - 20, -30); c.quadraticCurveTo(k + 10, 0, k - 6, 30); c.stroke(); } c.restore(); rond(-9, -11, 5, "rgba(255,255,255,.75)"); }
  if (n === 5) { c.fillStyle = "#e9d7c9"; c.beginPath(); c.moveTo(-20, -16); c.lineTo(20, -16); c.lineTo(28, 40); c.lineTo(-28, 40); c.fill(); c.fillStyle = "#fffdfa"; c.beginPath(); c.moveTo(-23, 4); c.lineTo(23, 4); c.lineTo(28, 40); c.lineTo(-28, 40); c.fill(); c.fillStyle = "#9aa3ad"; c.beginPath(); c.moveTo(-22, -16); c.bezierCurveTo(-22, -46, 22, -46, 22, -16); c.fill(); for (const a of [-9, 0, 9]) rond(a, -30 + Math.abs(a) * 0.3, 2.6, "#2c2f36"); c.fillStyle = "#b81f34"; c.font = `30px ${LIMELIGHT}`; c.textAlign = "center"; c.fillText("S", 0, 33); }
  if (n === 6) { c.fillStyle = "#e9b52c"; c.font = `700 104px ${JOSEFIN}`; c.textAlign = "center"; c.strokeStyle = "#35130c"; c.lineWidth = 9; c.strokeText("?", 0, 42); c.fillText("?", 0, 42); }
  c.restore();
}

// ---- Les meubles, posés par la salle de jeu.
export function poserMachines(A, places) {
  const { mat, pose, laiton, bois, sombre, acajou, obstacles, sieges } = A, bande = toile(BANDE.length * 128, 128, (c) => { BANDE.forEach((n, i) => { c.fillStyle = i % 2 ? "#fff6e6" : "#fbead0"; c.fillRect(i * 128, 0, 128, 128); c.save(); c.translate(i * 128 + 64, 64); c.rotate(Math.PI / 2); symbole(c, n, 0, 0, 50); c.restore(); }); });
  const geoRouleau = new T.CylinderGeometry(R, R, 0.17, 36, 1, true); geoRouleau.rotateZ(Math.PI / 2); const matRouleau = new T.MeshBasicMaterial({ map: bande, color: "#e9dccd" }), corps = mat("#7a1a30", { roughness: 0.28 }), vert = mat("#0f5d4a", { roughness: 0.28 });
  const fronton = toile(512, 176, (c, l, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#ffe8b8"); g.addColorStop(1, "#ffb65c"); c.fillStyle = g; c.fillRect(0, 0, l, h); c.fillStyle = "#6d1530"; c.textAlign = "center"; c.font = `55px ${LIMELIGHT}`; c.fillText("Machine à sel", l / 2, 84); symbole(c, 0, 60, 128, 32); symbole(c, 5, 186, 128, 32); symbole(c, 2, 326, 128, 32); symbole(c, 1, 452, 128, 32); }), plaque = toile(256, 96, (c, l, h) => { c.fillStyle = "#1a1016"; c.fillRect(0, 0, l, h); c.fillStyle = "#ffe2b4"; c.textAlign = "center"; c.font = `600 34px ${JOSEFIN}`; c.fillText("5 ou 10 grains", l / 2, 58); });
  const repere = mat("#ffd36b", { emissive: "#c98a20", roughness: 0.3 });
  return places.map(([x, z, ry], i) => {
    const g = A.groupe(x, z, ry), m = i % 2 ? vert : corps, vif = A.vif(new T.Group()); g.add(vif);
    // Caisse : pied, tablette, façade arrondie, fronton lumineux.
    pose(new T.BoxGeometry(0.98, 0.1, 0.7), sombre, 0, 0.05, 0, g); pose(new T.BoxGeometry(0.9, 0.72, 0.6), m, 0, 0.46, 0, g); pose(new T.BoxGeometry(0.98, 0.07, 0.84), laiton, 0, 0.85, 0.06, g); pose(new T.BoxGeometry(0.9, 0.86, 0.3), m, 0, 1.3, -0.16, g);
    for (const s of [-1, 1]) { pose(new T.BoxGeometry(0.09, 0.86, 0.52), m, s * 0.405, 1.3, -0.02, g); const c = pose(new T.CylinderGeometry(0.035, 0.035, 1.66, 10), laiton, s * 0.46, 0.9, 0.25, g); c.position.y = 0.88; pose(new T.SphereGeometry(0.05, 12, 8), laiton, s * 0.46, 1.74, 0.25, g); }
    pose(new T.BoxGeometry(0.8, 0.12, 0.4), m, 0, 1.67, 0.02, g); pose(new T.BoxGeometry(0.8, 0.17, 0.4), m, 0, 0.96, 0.02, g); for (const u of [-0.128, 0.128]) pose(new T.BoxGeometry(0.03, 0.62, 0.05), laiton, u, 1.32, 0.215, g); for (const h of [1.05, 1.6]) pose(new T.BoxGeometry(0.76, 0.025, 0.05), laiton, 0, h, 0.215, g);
    const arc = pose(new T.CylinderGeometry(0.49, 0.49, 0.34, 32, 1, false, -Math.PI / 2, Math.PI), m, 0, 1.73, -0.02, g); arc.rotation.set(Math.PI / 2, 0, 0); arc.scale.z = 0.72; const f = A.vif(pose(new T.PlaneGeometry(0.84, 0.29), new T.MeshBasicMaterial({ map: fronton }), 0, 1.9, 0.157, g, false)); f.scale.set(0.95, 0.95, 1);
    const pl = pose(new T.PlaneGeometry(0.36, 0.13), new T.MeshBasicMaterial({ map: plaque }), 0, 0.955, 0.225, g, false); pl.receiveShadow = false; const bac = pose(new T.BoxGeometry(0.62, 0.05, 0.22), sombre, 0, 0.905, 0.34, g); bac.position.y = 0.9; for (const [bx, bz, l, p] of [[0, 0.45, 0.66, 0.03], [-0.32, 0.34, 0.03, 0.24], [0.32, 0.34, 0.03, 0.24]]) pose(new T.BoxGeometry(l, 0.09, p), laiton, bx, 0.92, bz, g);
    // Rouleaux, levier, ampoules.
    const rouleaux = [-1, 0, 1].map((k) => { const r = pose(geoRouleau, matRouleau, k * 0.256, 1.325, -0.075, vif, false); r.receiveShadow = false; r.scale.x = 1.32; r.rotation.x = (Math.floor(A.alea() * 12) + 0.5) * CRAN; return r; }), levier = new T.Group(); levier.position.set(0.52, 1.1, 0.02); vif.add(levier);
    pose(new T.CylinderGeometry(0.07, 0.07, 0.09, 16), laiton, 0.5, 1.1, 0.02, g).rotation.z = Math.PI / 2; pose(new T.CylinderGeometry(0.016, 0.02, 0.5, 8), laiton, 0.03, 0.25, 0, levier); pose(new T.SphereGeometry(0.062, 16, 12), mat("#e0243f", { roughness: 0.15 }), 0.03, 0.52, 0, levier);
    for (const s of [-1, 1]) { const f = pose(new T.ConeGeometry(0.036, 0.075, 3), repere, s * 0.352, 1.325, 0.235, g, false); f.rotation.z = s * Math.PI / 2; }      // la ligne qui compte
    const amp = new T.InstancedMesh(new T.SphereGeometry(0.022, 8, 6), new T.MeshBasicMaterial({ fog: false }), 17), o = new T.Object3D(), t = new T.Color(); for (let k = 0; k < 17; k++) { const a = Math.PI * k / 16; o.position.set(Math.cos(a) * 0.465, 1.74 + Math.sin(a) * 0.335, 0.16); o.updateMatrix(); amp.setMatrixAt(k, o.matrix); amp.setColorAt(k, t.set("#ffd08a")); } vif.add(amp);
    const halo = A.lueur(x + Math.sin(ry) * 0.3, 1.9, z + Math.cos(ry) * 0.3, 1.9, 0.35); obstacles.push({ x: x - Math.cos(ry) * 0.25, z: z + Math.sin(ry) * 0.25, x2: x + Math.cos(ry) * 0.25, z2: z - Math.sin(ry) * 0.25, r: 0.42 });
    A.tabouret(x + Math.sin(ry) * 1.02, z + Math.cos(ry) * 1.02, ry + Math.PI, "machine"); Object.assign(sieges.at(-1), { machine: i + 1, mx: x, mz: z, mr: ry });
    return { x, z, ry, rouleaux, levier, amp, halo, tirage: null, debut: -9, fete: 0, tombe: [0, 0, 0] };
  });
}

// ---- Le jeu.
export function creerMachines({ decor, banque, sons, evenement, envoyer }) {
  const panneau = $("#machine"), l = decor.machines, dit = $("#ma-dit"), t0 = new T.Color(); let assis = 0, mise = 5, occupe = false, souci = "", finSouci = 0, peint = 0, bilan = null;
  $("#ma-gains").replaceChildren(...SYMBOLES.map((nom, i) => { const li = document.createElement("li"), c = document.createElement("canvas"), b = document.createElement("b"); c.width = c.height = 72; c.getContext("2d").fillStyle = "#fff6e6"; symbole(c.getContext("2d"), i, 36, 36, 32); c.setAttribute("aria-label", nom); c.setAttribute("role", "img"); b.textContent = `× ${GAINS[i]}`; li.append(c, b); return li; }));
  const choix = MISES_MACHINE.map((v) => { const b = document.createElement("button"); b.type = "button"; b.textContent = `Mise ${v}`; b.onclick = () => { mise = v; peindre(); }; return b; }); $("#ma-mises").replaceChildren(...choix);
  const tourne = (m) => m.debut > 0 && !m.fini, dire = (s) => { souci = s; finSouci = performance.now() + 3200; peindre(); };
  // Lance les rouleaux. `tirage` peut arriver plus tard : ils tournent en l'attendant.
  function partir(m, h) { Object.assign(m, { debut: h, tirage: null, fini: false, arrets: null, tombe: [0, 0, 0], base: m.rouleaux.map((r) => r.rotation.x) }); sons.ici("levier", m.x, m.z, 0.5); }
  function poser(m, tirage, h) { m.tirage = tirage; const [a, b] = tirage.rouleaux, p = Math.max(h + 0.15, m.debut + 0.85); m.arrets = [p, p + 0.42, p + (a === b ? 1.75 : 0.84)]; }
  $("#ma-tirer").onclick = async () => {
    const m = l[assis - 1], h = temps; if (!m || occupe || tourne(m)) return; if ((banque.solde() ?? 0) < mise) return dire("Il ne te reste pas assez de sel."); occupe = true; bilan = null; banque.retenir("machine", mise); partir(m, h); peindre(); const n = assis;
    try { const { tirage } = await banque.machine(n, mise); banque.retenir("machine", tirage.gain); poser(m, { ...tirage, moi: true }, temps); const [a, b, c] = tirage.rouleaux; envoyer(((n - 1) * 343 + a * 49 + b * 7 + c) * 2 + (mise === 10 ? 1 : 0)); }
    catch (e) { banque.retenir("machine", 0); m.fini = true; m.rouleaux.forEach((r) => { r.rotation.x = (Math.floor(r.rotation.x / CRAN) + 0.5) * CRAN; }); dire(e.hint ? e.message : "La machine ne répond pas. Rien n'est parti."); banque.lire().catch(() => {}); }
    occupe = false; peindre();
  };
  $("#ma-recharger").onclick = async () => { try { await banque.recharger(); } catch (e) { dire(e.hint ? e.message : "La banque ne répond pas."); } peindre(); };
  let temps = 0;
  function image(t, dt) {
    temps = t;
    for (const m of l) {
      const bouge = tourne(m), e = t - m.debut; m.levier.rotation.x = e < 0.9 ? 1.25 * Math.sin(Math.min(1, e / 0.25) * Math.PI / 2) * (e < 0.3 ? 1 : Math.max(0, 1 - (e - 0.3) / 0.45)) : 0;
      if (bouge) m.rouleaux.forEach((r, i) => {
        const fin = m.arrets?.[i]; if (m.tombe[i] === 2) return;
        if (fin === undefined || t < fin) { r.rotation.x += dt * Math.min(17, e * 40); if (Math.floor(r.rotation.x / CRAN) !== m.cran?.[i]) { (m.cran ??= [])[i] = Math.floor(r.rotation.x / CRAN); if (i === (m.tombe[1] ? 2 : m.tombe[0] ? 1 : 0) && m.cran[i] % 2) sons.ici("cran", m.x, m.z, 0.1); } return; }
        // Freinage : le rouleau dépasse d'un cheveu et revient se caler sur son symbole.
        if (!m.tombe[i]) { m.tombe[i] = 1; const s = m.tirage.rouleaux[i], c = (BANDE.map((v, k) => (v === s ? k : -1)).filter((k) => k >= 0)[i % BANDE.filter((v) => v === s).length] + 0.5) * CRAN; let but = Math.ceil((r.rotation.x + 1.1 - c) / TAU) * TAU + c; if (but - r.rotation.x > TAU + 1.1) but -= TAU; (m.de ??= [])[i] = r.rotation.x; (m.but ??= [])[i] = but; }
        const duree = Math.max(0.3, (m.but[i] - m.de[i]) / 15), k = Math.min(1, (t - fin) / duree), z = 1 - (1 - k) ** 2, over = k > 0.7 ? Math.sin((k - 0.7) / 0.3 * Math.PI) * 0.055 : 0; r.rotation.x = m.de[i] + (m.but[i] - m.de[i]) * z + over;
        if (k >= 1) { m.tombe[i] = 2; r.rotation.x = m.but[i] % TAU; sons.ici("rouleau", m.x, m.z, 0.5); if (i === 2) finir(m); }
      });
      m.fete = Math.max(0, m.fete - dt); const vite = m.fete > 0 ? 14 : bouge ? 9 : 2.2; for (let k = 0; k < 17; k++) { const v = m.fete > 0 ? (Math.floor(t * 9) + k) % 2 : (k - Math.floor(t * vite)) % 4 === 0 || (Math.floor(t * vite) - k) % 4 === 0; m.amp.setColorAt(k, t0.set(v ? "#fff3cf" : "#a8542a")); } m.amp.instanceColor.needsUpdate = true; m.halo.material.opacity = m.fete > 0 ? 0.75 + 0.25 * Math.sin(t * 20) : 0.32;
    }
    if (assis && performance.now() - peint > 200) { peint = performance.now(); peindre(); }
  }
  function finir(m) {
    m.fini = true; const { gain, mise: v, rouleaux: [a, b, c], moi } = m.tirage, trio = a === b && b === c, gros = gain >= v * 20; if (moi) { banque.retenir("machine", 0); bilan = { gain, mise: v, trio, a }; }
    if (gain > v || trio) { m.fete = gros ? 5 : 1.6; const q = Math.min(gros ? 90 : 26, 6 + gain / 4); for (let i = 0; i < q; i++) decor.jet({ x: m.x + Math.sin(m.ry) * 0.36, y: 0.98, z: m.z + Math.cos(m.ry) * 0.36, vx: (Math.random() - 0.5) * 1.3 + Math.sin(m.ry) * 0.8, vy: 1.2 + Math.random() * (gros ? 3.4 : 1.6), vz: (Math.random() - 0.5) * 1.3 + Math.cos(m.ry) * 0.8, retard: i * 0.03, vie: 1.8, taille: 0.03, couleur: i % 3 ? "#fff3ea" : "#ffc85e" }); }
    sons.ici(gros ? "jackpot" : gain > v ? (trio ? "gain" : "petitgain") : gain ? "jetons" : "tampon", m.x, m.z, gros ? 0.8 : gain > v ? 0.6 : 0.16); evenement("machine", { machine: l.indexOf(m) + 1, symbole: trio ? a : -1, gain, mise: v, moi, id: m.tirage.id || 0, gros }); peindre();
  }
  const voir = (s, oui) => { const e = $(s); if (e.hidden === oui) e.hidden = !oui; };
  function peindre() {
    if (!assis) return; const e = banque.etat, m = l[assis - 1], so = banque.solde(), roule = tourne(m); voir("#ma-sans-compte", !!e && !e.connecte); voir("#ma-sans-bourse", !!e?.connecte && !e.moi); voir("#ma-commandes", !!e?.moi);
    let texte = !e ? "La machine chauffe…" : "Tire le levier", net = 0; if (roule) texte = "Ça tourne…"; else if (bilan) { net = Math.sign(bilan.gain - bilan.mise); texte = bilan.trio ? `Trois ${bilan.a === 6 ? "« ? »" : `${SYMBOLES[bilan.a]}s`} : ${grains(bilan.gain)}` : bilan.gain > bilan.mise ? `Deux salières : ${grains(bilan.gain)}` : bilan.gain ? "Une salière, tu es remboursé" : `Tu perds ${grains(bilan.mise)}`; }
    if (souci && performance.now() < finSouci) { texte = souci; net = 0; } else souci = ""; if (dit.textContent !== texte) dit.textContent = texte; dit.dataset.net = net;
    choix.forEach((b, i) => { b.setAttribute("aria-pressed", MISES_MACHINE[i] === mise); b.disabled = roule; }); const b = $("#ma-tirer"); b.disabled = roule || occupe || (so ?? 0) < mise; const x = `Tirer (${mise})`; if (b.textContent !== x) b.textContent = x; voir("#ma-recharger", !!e?.moi && !e.vrai && !roule && so < 10);
    [...$("#ma-gains").children].forEach((li, i) => li.classList.toggle("sorti", !!bilan?.trio && !roule && bilan.a === i));
  }
  return {
    image, get assis() { return assis; }, machine: (n) => l[n - 1],
    asseoir(n) { assis = n; bilan = null; panneau.hidden = !n; if (n) peindre(); },
    // Quelqu'un d'autre vient de jouer : mêmes rouleaux, même résultat.
    autre(d) { const v = Math.floor(d / 2), m = l[Math.floor(v / 343)]; if (!m || tourne(m)) return; const a = Math.floor(v / 49) % 7, b = Math.floor(v / 7) % 7, c = v % 7, mi = d % 2 ? 10 : 5, sel = (a === 5) + (b === 5) + (c === 5); partir(m, temps); poser(m, { rouleaux: [a, b, c], mise: mi, gain: mi * (a === b && b === c ? GAINS[a] : sel), moi: false }, temps); },
  };
}
