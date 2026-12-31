// Les deux tables de blackjack : panneau de boutons, cartes et jetons en 3D. La base tire les cartes et tient les comptes.
import * as T from "three";
import { JETONS_BJ, film, grains, partageable, total } from "casino/regles";

const $ = (s) => document.querySelector(s), TEINTES = { 10: "#2f6f9f", 20: "#2e8b57", 50: "#e8b64a", 100: "#23232b" }, VOL = 340;
const el = (balise, attrs = {}, ...dedans) => { const e = Object.assign(document.createElement(balise), attrs); e.append(...dedans); return e; };
const doux = (k) => k * k * (3 - 2 * k), dit = (s, t) => { const e = $(s); if (e.textContent !== t) e.textContent = t; }, voir = (s, oui) => { const e = $(s); if (e.hidden === oui) e.hidden = !oui; };

export function creerBlackjack({ decor, banque, jouer, evenement }) {
  const cartes = decor.cartes, panneau = $("#blackjack"), geoJeton = new T.CylinderGeometry(0.052, 0.052, 0.018, 20), teint = new T.Color(), o = new T.Object3D();
  let assis = 0, place = 0, mise = 0, tourMien = null, derniere = 0, minuteur = 0, enCours = false, aRenvoyer = false, souci = "", finSouci = 0, peint = 0, prochaine = 0, dessinMains = "", clic = "";
  const tables = decor.blackjack.map((d, i) => {
    const piles = new T.InstancedMesh(geoJeton, new T.MeshStandardMaterial({ roughness: 0.45 }), 240); piles.castShadow = true; piles.frustumCulled = false; piles.count = 0; for (let k = 0; k < 240; k++) piles.setColorAt(k, teint.set("#fff")); d.g.add(piles);
    return { n: i + 1, d, piles, objets: new Map(), sortants: [], vuTour: 0, pose: "", fait: "" };
  });

  // ---- Où en est la table ? attente, mises, donne (les cartes volent), joue, croupier (il joue), verdict.
  const tour = (n) => banque.bj(n)?.tour || null, films = {};
  const leFilm = (t) => { const cle = `${t.id}-${t.fini_le}-${t.croupier.length}`; return films.cle === cle ? films.f : ((films.cle = cle), (films.f = film(t))); };
  function phase(n) { const t = tour(n), h = banque.heure(); if (!t) return "attente"; if (t.etat === "mises") return "mises"; const f = leFilm(t); return h < f.servi ? "donne" : !t.fini_le ? "joue" : h < f.verdict ? "croupier" : h < f.fin ? "verdict" : "attente"; }
  const mesMains = (n) => (tour(n)?.mains || []).filter((m) => m.moi), engage = () => mesMains(assis).reduce((a, m) => a + m.mise, 0);
  const retenue = () => {      // ce que la base a déjà versé et qu'on ne montre pas encore, plus la mise pas encore partie
    let r = 0; for (const { n } of tables) if (tour(n)?.fini_le && banque.heure() < leFilm(tour(n)).verdict) r += mesMains(n).reduce((a, m) => a + (m.gain || 0), 0);
    if (assis && (enCours || minuteur || aRenvoyer) && ["attente", "mises"].includes(phase(assis))) r += mise - (phase(assis) === "mises" ? engage() : 0); banque.retenir("blackjack", r);
  };
  const solde = () => { retenue(); return banque.solde(); }, occupe = () => tour(assis)?.mains.some((m) => !m.moi && m.place === place) && phase(assis) !== "attente";
  const peutMiser = () => !!assis && !!banque.bj(assis)?.moi && banque.bj(assis).ouvert && ["attente", "mises"].includes(phase(assis)) && !occupe();
  const dire = (t) => { souci = t; finSouci = performance.now() + 3200; peindre(); };

  // ---- Miser.
  const choix = $("#bj-jetons"); for (const v of JETONS_BJ) { const b = el("button", { type: "button", className: "jeton", textContent: v }); b.style.setProperty("--j", TEINTES[v]); b.setAttribute("aria-label", `Ajouter ${v} grains`); b.onclick = () => ajouter(v); choix.append(b); }
  function ajouter(v) {
    if (!peutMiser()) return; const k = Math.min(v, 100 - mise, Math.floor(solde() / 10) * 10); if (k <= 0) return dire(mise >= 100 ? "100 grains par main, pas un de plus." : "Il ne te reste pas assez de sel.");
    changer(mise + k); if (k < v) dire(mise === 100 ? "100 grains, le maximum." : "Tu poses ce que tu peux.");
  }
  const changer = (v) => { mise = v; jouer("jetons", 0.4); clearTimeout(minuteur); minuteur = setTimeout(vider, 220); peindre(); };
  $("#bj-effacer").onclick = () => { if (peutMiser() && mise) changer(0); };
  $("#bj-remiser").onclick = () => { if (!peutMiser() || !derniere) return; if (derniere > solde() + mise) return dire("Il ne te reste pas assez de sel."); changer(derniere); };
  let envoi = Promise.resolve();
  function vider() {
    clearTimeout(minuteur); const attendu = minuteur; minuteur = 0; if (!attendu) return envoi; if (enCours) { aRenvoyer = true; return envoi; } const n = assis, p = place;
    enCours = true; envoi = (async () => {
      do { aRenvoyer = false; const t = tour(n); try { const e = await banque.bjMiser(n, t?.etat === "mises" ? t.id : null, p, mise); tourMien = e.tour?.etat === "mises" ? e.tour.id : tourMien; } catch (e) { aRenvoyer = false; await banque.bjLire(n).catch(() => {}); mise = phase(n) === "mises" ? mesMains(n)[0]?.mise || 0 : 0; dire(e.hint ? e.message : "La banque ne répond pas. Ta mise est revenue."); } } while (aRenvoyer);
      enCours = false; peindre();
    })(); return envoi;
  }
  async function agir(f, pris) { if (clic) return; clic = pris; peindre(); try { await f(); } catch (e) { dire(e.hint ? e.message : "La banque ne répond pas. Rien n'est parti."); await banque.bjLire(assis).catch(() => {}); } clic = ""; peindre(); }
  $("#bj-lancer").onclick = async () => { await vider(); const t = tour(assis); if (t?.etat === "mises" && engage()) agir(() => banque.bjLancer(assis, t.id), "lancer"); };
  $("#bj-recharger").onclick = () => agir(() => banque.recharger(), "recharger");
  // La main que je joue : la première encore ouverte.
  const enJeu = () => (phase(assis) === "joue" ? mesMains(assis).find((m) => m.etat === "joue") : null);
  document.querySelectorAll("[data-bj]").forEach((b) => { b.onclick = () => { const m = enJeu(), t = tour(assis), a = b.dataset.bj; if (!m) return; if ((a === "doubler" || a === "partager") && solde() < m.mise) return dire("Il ne te reste pas assez de sel."); if (a !== "rester") jouer("jetons", a === "tirer" ? 0 : 0.5); agir(() => banque.bjJouer(assis, t.id, m.num, m.cartes.length, a), a); }; });

  banque.suivre((canal) => {
    if (canal !== `bj${assis}`) return; const t = tour(assis); if (enCours || minuteur) return peindre(); const m = mesMains(assis)[0];
    if (t?.etat === "mises") { if (t.id !== tourMien || (m?.mise || 0) !== mise) { tourMien = t.id; mise = m?.mise || 0; } }
    else if (t && t.id === tourMien) { if (m) derniere = Math.min(100, m.double ? m.mise / 2 : m.mise); mise = 0; tourMien = null; }
    peindre();
  });

  // ---- Le panneau.
  const visibles = (n, cle) => { const f = tables[n - 1].objets; return [...f.values()].filter((c) => c.groupe === cle && c.pose).sort((a, b) => a.i - b.i).map((c) => c.v); };      // on n'annonce que les cartes déjà retournées
  const score = (c) => { const { t, souple } = total(c); return !c.length ? "" : c.length === 2 && t === 21 ? "Blackjack" : souple && t < 21 ? `${t - 10} ou ${t}` : String(t); };
  function peindre() {
    retenue(); if (!assis) return; const e = banque.bj(assis), t = tour(assis), ph = phase(assis), h = banque.heure(), libre = peutMiser(), mains = ph === "attente" || ph === "mises" ? [] : mesMains(assis), active = enJeu(), so = solde(); panneau.dataset.phase = ph;
    voir("#bj-sans-compte", !!e && !e.connecte); voir("#bj-sans-bourse", !!e?.connecte && !e.moi); const misable = !!e?.moi && (ph === "attente" || ph === "mises"); voir("#bj-mises", misable); voir("#bj-actions", !!e?.moi && !misable && mains.length > 0); voir("#bj-recharger", misable && !e.vrai && so < 10 && !mise);
    const s = t && t.etat !== "fini" ? Math.max(0, Math.ceil((t.echeance - h) / 1000)) : 0, attendus = ph === "mises" ? t.mains.filter((m) => !m.pret && !m.moi) : [], moiPret = mesMains(assis)[0]?.pret;
    let texte = !e ? "Le croupier arrive…" : !e.ouvert ? "La table est fermée." : occupe() ? "Quelqu'un a déjà misé à cette place." : ph === "attente" ? "Faites vos jeux" : ph === "mises" ? (moiPret && attendus.length ? `On attend ${attendus.map((m) => m.joueur).join(", ")}, ${s} s` : `Faites vos jeux, ${s} s`) : ph === "donne" ? "Le croupier distribue" : ph === "croupier" ? "Au croupier" : "", net = 0;
    if (ph === "joue") texte = active ? `À toi${mains.length > 1 ? (active.num ? ", seconde main" : ", première main") : ""}, ${s} s` : mains.length && mains.every((m) => m.etat === "saute") ? "Sauté." : `On attend les autres, ${s} s`;
    if (ph === "verdict") { const g = mains.reduce((a, m) => a + m.gain - m.mise, 0); net = Math.sign(g); texte = !mains.length ? "" : mains.some((m) => m.etat === "blackjack") && g > 0 ? `Blackjack ! Tu gagnes ${grains(g)}` : g > 0 ? `Tu gagnes ${grains(g)}` : g ? `Tu perds ${grains(-g)}` : "Égalité, ta mise revient"; }
    if (souci && performance.now() < finSouci) { texte = souci; net = 0; } else souci = ""; dit("#bj-dit", texte); $("#bj-dit").dataset.net = net;
    // Les mains, en petit et lisibles : le croupier, puis moi.
    const lignes = ph === "attente" || ph === "mises" ? [] : [["Croupier", visibles(assis, "c"), false, null], ...mains.map((m) => [mains.length > 1 ? (m.num ? "Seconde main" : "Première main") : "Toi", visibles(assis, `${m.place}-${m.num}`), m === active, m])], cle = JSON.stringify([lignes.map(([a, b, c, m]) => [a, b, c, m?.mise, ph === "verdict" && m?.gain]), cartes.versions]);
    if (cle !== dessinMains) { dessinMains = cle; $("#bj-mains").replaceChildren(...lignes.map(([nom, c, act, m]) => { const g = ph === "verdict" && m ? m.gain - m.mise : null; return el("div", { className: `main ${act ? "active" : ""}` }, el("span", { className: "nom", textContent: nom }), el("span", { className: "eventail" }, ...c.map((v) => el("img", { src: cartes.image(v), alt: "", width: 40, height: 58 }))), el("b", { textContent: score(c) }), el("small", { className: g > 0 ? "plus" : g < 0 ? "moins" : "", textContent: !m ? "" : g === null ? `mise ${m.mise}` : g > 0 ? `+${g}` : String(g) })); })); }
    voir("#bj-mains", lignes.length > 0);
    for (const b of choix.children) b.disabled = !libre || mise >= 100; $("#bj-effacer").disabled = !libre || !mise; voir("#bj-remiser", !!derniere && !mise); voir("#bj-effacer", !!mise || !derniere); $("#bj-remiser").disabled = !libre;
    $("#bj-lancer").disabled = !libre || !mise || !!moiPret || !!clic; dit("#bj-lancer", mise ? (moiPret ? "Prêt" : `Distribuer (${mise})`) : "Distribuer");
    for (const b of document.querySelectorAll("[data-bj]")) { const a = b.dataset.bj; b.disabled = !active || !!clic || (a === "doubler" && active.cartes.length !== 2) || (a === "partager" && (!partageable(active) || mains.length > 1)); }
    const liste = (ph === "attente" ? [] : t?.mains || []).filter((m) => !m.moi); const l = $("#bj-joueurs"), clef = JSON.stringify([liste, ph]); if (l.dataset.cle !== clef) { l.dataset.cle = clef; l.replaceChildren(...liste.map((m) => { const g = ph === "verdict" ? m.gain - m.mise : null, sc = ph === "mises" || ph === "donne" ? "" : ` · ${total(m.cartes).t}`; return el("li", {}, el("span", { textContent: m.joueur + sc }), el("b", { textContent: g === null ? `${m.mise}${ph === "mises" && m.pret ? " ✓" : ""}` : g > 0 ? `+${g}` : String(g), className: g > 0 ? "plus" : g < 0 ? "moins" : "" })); })); }
  }

  // ---- Les cartes en 3D. On compare ce qui devrait être sur la table à ce qui y est : une carte nouvelle part du sabot, une carte de trop file à la défausse.
  const SABOT = [1.28, 1.05, 0.62], DEFAUSSE = [-1.28, 1.07, 0.42];
  function voulues(w, t, ph, h) {
    if (!t || t.etat === "mises" || ph === "attente") return []; const f = leFilm(t), l = [], places = [...new Set(t.mains.map((m) => m.place))].sort(), deja = {};
    for (const m of t.mains) {
      const a = w.d.angles[m.place], s = Math.sin(a), c = Math.cos(a), deux = t.mains.some((x) => x.place === m.place && x.num === 1), cote = deux ? (m.num ? 0.21 : -0.27) : -0.03;
      m.cartes.forEach((v, i) => { const u = cote + (i - Math.min(1, (m.cartes.length - 1) / 2)) * (deux ? 0.1 : 0.125), r = 1.42 - i * 0.012, q = `${m.place}:${v}`; deja[q] = (deja[q] || 0) + 1; l.push({ cle: `${q}:${deja[q]}`, groupe: `${m.place}-${m.num}`, i, v, x: s * r + c * u, z: c * r - s * u, ry: a - (i - 0.5) * 0.05, y: 0.963 + i * 0.005, t: i < 2 && !deux ? f.carte(places.indexOf(m.place), i) : f.carte(0, 0), sourde: false }); });
    }
    const n = Math.max(2, h >= f.revele - 200 ? t.croupier.length : 2); for (let i = 0; i < n; i++) { const v = t.croupier[i] ?? null; if (i > 1 && h < f.croupier(i) - 40) continue; l.push({ cle: `c${i}`, groupe: "c", i, v, x: 0, z: 0.6, ry: (i - 0.5) * -0.03, y: 0.963 + i * 0.004, t: f.croupier(i), retourne: i === 1 ? (t.croupier.length > 1 ? f.revele : Infinity) : 0 }); }
    const large = l.filter((x) => x.groupe === "c").length; for (const x of l) if (x.groupe === "c") x.x = (x.i - (large - 1) / 2) * Math.min(0.262, 1.5 / large);
    return l;
  }
  function animer(w, dt) {
    const t = tour(w.n), h = banque.heure(), ph = phase(w.n), liste = voulues(w, t, ph, h), neuf = t?.id !== w.vuTour; if (neuf) w.vuTour = t?.id; const garde = new Set();
    for (const c of liste) {
      garde.add(c.cle); let q = w.objets.get(c.cle);
      if (!q) {      // nouvelle carte : son heure de départ vient du film, ou de maintenant si on vient de la tirer
        const m = new T.Mesh(cartes.geo(c.v ?? -1), cartes.matiere); m.castShadow = m.receiveShadow = true; m.visible = false; w.d.g.add(m); q = { m, t: c.t }; if (!neuf && h > c.t + 1200) q.t = Math.max(h, w.apres || 0); w.apres = q.t + 240; w.objets.set(c.cle, q); if (h > q.t + 1500) q.arrive = true;
      }
      Object.assign(q, { groupe: c.groupe, i: c.i, v: c.v }); const geo = cartes.geo(c.v ?? -1); if (q.m.geometry !== geo) q.m.geometry = geo;
      const k = Math.max(0, Math.min(1, (h - q.t) / VOL)), cachee = c.retourne === Infinity || h < (c.retourne || 0), r = c.retourne && c.retourne !== Infinity ? Math.max(0, Math.min(1, (h - c.retourne) / 380)) : 0; q.m.visible = k > 0;
      if (k < 1) { const e = doux(k); q.m.position.set(SABOT[0] + (c.x - SABOT[0]) * e, SABOT[1] + (c.y - SABOT[1]) * e + Math.sin(k * Math.PI) * 0.16, SABOT[2] + (c.z - SABOT[2]) * e); q.m.rotation.set(0, -0.45 + (c.ry + 0.45) * e, c.retourne ? Math.PI : Math.PI * (1 - doux(Math.max(0, k * 1.6 - 0.6)))); }
      else { if (!q.arrive) { q.arrive = true; if (h - q.t < 900) jouer("carte", w.n === assis ? 0.5 : 0.12); } const s = 1 - Math.exp(-10 * dt); q.m.position.x += (c.x - q.m.position.x) * s; q.m.position.z += (c.z - q.m.position.z) * s; if (Math.abs(q.m.position.x - c.x) > 2) q.m.position.set(c.x, c.y, c.z); q.m.position.y = c.y + (r > 0 && r < 1 ? Math.sin(r * Math.PI) * 0.16 : 0); q.m.rotation.set(0, c.ry, c.retourne ? Math.PI * (1 - doux(r)) : 0); if (r > 0 && !q.tourne) { q.tourne = true; if (h - c.retourne < 900) jouer("carte", w.n === assis ? 0.5 : 0.12); } }
      q.pose = k >= 1 && !cachee && c.v !== null && (!c.retourne || r >= 0.6);
    }
    for (const [cle, q] of w.objets) if (!garde.has(cle)) { w.objets.delete(cle); w.sortants.push({ ...q, de: q.m.position.clone(), ry: q.m.rotation.y, rz: q.m.rotation.z, k: -0.03 * w.sortants.length }); }
    for (let i = w.sortants.length - 1; i >= 0; i--) { const q = w.sortants[i]; q.k += dt / 0.5; const k = doux(Math.max(0, Math.min(1, q.k))); q.m.position.set(q.de.x + (DEFAUSSE[0] - q.de.x) * k, q.de.y + (DEFAUSSE[1] - q.de.y) * k + Math.sin(k * Math.PI) * 0.12, q.de.z + (DEFAUSSE[2] - q.de.z) * k); q.m.rotation.set(0, q.ry + (0.45 - q.ry) * k, q.rz + (Math.PI - q.rz) * k); if (q.k >= 1) { q.m.removeFromParent(); w.sortants.splice(i, 1); } }
    // Les jetons de chacun, dans son cercle.
    const mienne = w.n === assis && ["attente", "mises"].includes(ph), mises = (ph === "attente" ? [] : t.mains).filter((m) => !(mienne && m.moi)).map((m) => [m.place, m.num, ph === "verdict" ? m.gain : m.mise, t.mains.some((x) => x.place === m.place && x.num === 1), m.double && ph !== "verdict"]); if (mienne && mise) mises.push([place, 0, mise, false, false]);
    const pose = JSON.stringify(mises); if (pose !== w.pose) { w.pose = pose; let n = 0; for (const [p, num, v0, deux, double] of mises) { const a = w.d.angles[p], u = deux ? (num ? 0.16 : -0.16) : 0; for (const [part, dec] of double ? [[v0 / 2, -0.06], [v0 / 2, 0.06]] : [[v0, 0]]) { let v = part, e = 0; for (const j of [100, 50, 20, 10, 5]) while (v >= j && n < 240) { v -= j; o.position.set(Math.sin(a) * 1.76 + Math.cos(a) * (u + dec), 0.965 + e++ * 0.0186, Math.cos(a) * 1.76 - Math.sin(a) * (u + dec)); o.rotation.y = n; o.updateMatrix(); w.piles.setMatrixAt(n, o.matrix); w.piles.setColorAt(n++, teint.set(TEINTES[j] || "#d8434e")); } } } w.piles.count = n; w.piles.instanceMatrix.needsUpdate = w.piles.instanceColor.needsUpdate = true; }
    // Ce qui vient de se passer, une seule fois : pour les répliques du croupier et les sons.
    const cle = `${t?.id}-${ph}`; if (cle !== w.fait) { const frais = w.fait !== ""; w.fait = cle; if (frais) { if (ph === "verdict") { const g = mesMains(w.n).reduce((a, m) => a + m.gain - m.mise, 0); if (g > 0) for (const d of [0, 130, 260]) setTimeout(() => jouer("jetons", 0.5), d); evenement("blackjack", { table: w.n, id: t.id, mains: t.mains, croupier: t.croupier, moi: mesMains(w.n).length ? g : null }); } else if (ph === "donne") evenement("donne", { table: w.n, id: t.id }); } }
  }
  function image(x, z, dedans, dt) {
    const ici = performance.now(); let proche = null, d = assis ? -1 : 9; for (const w of tables) { const k = w.n === assis ? -2 : Math.hypot(w.d.x - x, w.d.z + 0.8 - z); if (dedans && k < 13) animer(w, dt); if (k < d) { d = k; proche = w; } }
    if (ici - peint > 200) { peint = ici; peindre(); }
    const w = dedans && proche; if (w && ici > prochaine && !enCours && !clic) { prochaine = ici + 1e6; banque.bjLire(w.n).catch(() => {}).finally(() => { const t = tour(w.n), r = t && t.etat !== "fini" ? t.echeance - banque.heure() + 60 : Infinity; prochaine = performance.now() + Math.max(150, Math.min(r > 0 ? r : 400, assis ? (phase(w.n) === "attente" ? 1500 : 1000) : 2500)); }); }
  }
  return {
    image, phase: () => phase(assis || 1), get table() { return assis; }, get enMain() { return !!assis && !!enJeu(); }, tables,
    asseoir(n, p = 0) { if (assis && !n) { clearTimeout(minuteur); minuteur = 0; const a = assis, p0 = place; envoi.then(() => { if (assis !== a && phase(a) === "mises" && mesMains(a)[0] && !mesMains(a)[0].pret) return banque.bjMiser(a, tour(a).id, p0, 0); }).catch(() => {}); } assis = n; place = p; mise = 0; tourMien = null; panneau.hidden = !n; if (n) { prochaine = 0; dessinMains = "x"; const m = phase(n) === "mises" && mesMains(n)[0]; if (m) { mise = m.mise; tourMien = tour(n).id; if (m.place !== p) changer(m.mise); } peindre(); } },
  };
}
