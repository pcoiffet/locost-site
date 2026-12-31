// La table de roulette : le tapis de mises (de vrais boutons), les jetons et la bille en 3D. Les comptes sont tenus par la base.
import * as T from "three";
import { CASES, CASE, JETONS, TOTAL, ORDRE, REPRISE, RESULTAT, ARRET, VITESSE, bille as placeBille, gagne, grains, somme, teinte } from "casino/regles";

const $ = (s) => document.querySelector(s), COULEURS = { 5: "#d8434e", 10: "#2f6f9f", 25: "#2e8b57", 50: "#e8b64a" }, ECHELLE = 2.75 / 1400;
const el = (balise, attrs = {}, ...dedans) => { const e = Object.assign(document.createElement(balise), attrs); e.append(...dedans); return e; };

export function creerRoulette({ decor, banque, jouer, cliquetis, annoncer }) {
  const { g, roue, bille } = decor.roulette, panneau = $("#roulette");
  let assis = false, jeton = 5, miennes = {}, coups = [], dernieres = null, tourMien = null, enCours = false, aRenvoyer = false, minuteur = 0, prochaine = 0, souci = "", finSouci = 0, vuFin = 0, avantCases = 0, dessin = "";

  // ---- Où en est-on ? attente : on peut ouvrir un tour ; mises : compte à rebours ; bille ; resultat.
  const tour = () => banque.etat?.tour || null, ecoule = () => (tour()?.etat === "lance" ? (banque.heure() - tour().lance_le) / 1000 : 0);
  const phase = () => { const t = tour(); return !t ? "attente" : t.etat === "ouvert" ? "mises" : ecoule() < RESULTAT ? "bille" : ecoule() < REPRISE ? "resultat" : "attente"; };
  const maMise = () => tour()?.mises.find((m) => m.moi) || null, peutMiser = () => !!banque.etat?.moi && banque.etat.ouvert && ["attente", "mises"].includes(phase());
  // Le gain est déjà en banque quand la bille part : on ne le montre qu'à l'arrêt.
  const solde = () => { const e = banque.etat; if (!e?.moi) return null; const cache = phase() === "bille" ? maMise()?.gain || 0 : 0, enVol = enCours || aRenvoyer || minuteur ? somme(miennes) - (phase() === "mises" ? maMise()?.total || 0 : 0) : 0; return e.moi.solde - cache - enVol; };
  // Le tour est fini et la bille ramassée : mes anciens jetons quittent le tapis, une seule fois.
  const nettoyer = () => { if (phase() === "attente" && tourMien !== null && tour()?.etat === "lance" && !enCours && !minuteur) { tourMien = null; miennes = {}; coups = []; } };
  const dire = (t) => { souci = t; finSouci = performance.now() + 3200; peindre(); };

  // ---- Le tapis de boutons. Une grille en paysage, une autre en portrait : mêmes boutons.
  const boutons = {}, tapis = $("#tapis");
  for (const c of CASES) {
    const n = +c.cle, b = el("button", { type: "button", className: `case ${c.fond || ""} ${c.l > 100 ? "large" : ""}` }, el("span", { textContent: c.texte }), el("i")); let p, q;      // [colonne, ligne, largeur, hauteur]
    if (c.cle === "0") { p = [1, 1, 1, 3]; q = [3, 1, 3, 1]; } else if (n) { p = [2 + Math.floor((n - 1) / 3), 3 - (n - 1) % 3, 1, 1]; q = [3 + (n - 1) % 3, 2 + Math.floor((n - 1) / 3), 1, 1]; }
    else if (/^c\d/.test(c.cle)) { p = [14, 4 - c.cle[1], 1, 1]; q = [2 + +c.cle[1], 14, 1, 1]; } else if (/^d\d/.test(c.cle)) { const i = c.cle[1] - 1; p = [2 + i * 4, 4, 4, 1]; q = [2, 2 + i * 4, 1, 4]; }
    else { const i = CASES.filter((x) => x.max === 100).indexOf(c); p = [2 + i * 2, 5, 2, 1]; q = [1, 2 + i * 2, 1, 2]; }
    p.forEach((v, i) => b.style.setProperty(`--p${i}`, v)); q.forEach((v, i) => b.style.setProperty(`--q${i}`, v)); b.onclick = () => poser(c.cle); boutons[c.cle] = b; tapis.append(b);
  }
  const choix = $("#jetons"); for (const v of JETONS) { const b = el("button", { type: "button", className: "jeton", textContent: v }); b.style.setProperty("--j", COULEURS[v]); b.setAttribute("aria-label", `Jeton de ${v} grains`); b.onclick = () => { jeton = v; peindre(); }; choix.append(b); }

  // ---- Miser. On dessine tout de suite, on envoie le tapis entier un instant après.
  function poser(cle) {
    nettoyer();
    if (!peutMiser()) return; const c = CASE[cle], ici = miennes[cle] || 0, reste = Math.min(c.max - ici, TOTAL - somme(miennes), solde()), v = Math.min(jeton, Math.floor(reste / 5) * 5);
    if (v <= 0) return dire(c.max - ici <= 0 ? `${c.max} grains au plus sur cette case.` : TOTAL - somme(miennes) <= 0 ? "100 grains par tour, pas un de plus." : "Il ne te reste pas assez de sel.");
    coups.push({ ...miennes }); miennes = { ...miennes, [cle]: ici + v }; jouer("jetons", 0.4); bientot(); if (v < jeton) dire(ici + v === c.max ? `${c.max} grains au plus sur cette case.` : "Tu poses ce que tu peux."); else peindre();
  }
  const remplacer = (cases) => { coups.push({ ...miennes }); miennes = cases; jouer("jetons", 0.3); bientot(); peindre(); };
  $("#annuler").onclick = () => { if (!peutMiser() || !coups.length) return; miennes = coups.pop(); bientot(); peindre(); };
  $("#effacer").onclick = () => { if (peutMiser() && somme(miennes)) remplacer({}); };
  $("#remiser").onclick = () => { if (!peutMiser() || !dernieres) return; if (somme(dernieres) > solde() + somme(miennes)) return dire("Il ne te reste pas assez de sel."); remplacer({ ...dernieres }); };
  $("#lancer").onclick = async () => { if (phase() !== "mises" && !somme(miennes)) return; await vider(); const t = tour(); if (t?.etat === "ouvert" && maMise()) agir(() => banque.lancer(t.id)); };
  $("#recharger").onclick = () => agir(() => banque.recharger());
  document.querySelectorAll("[data-discord]").forEach((b) => { b.onclick = async () => { b.disabled = true; try { await banque.seConnecter(); } catch { annoncer("La connexion Discord ne répond pas. Réessaie dans un instant."); b.disabled = false; } }; });
  async function agir(f) { try { await f(); } catch (e) { dire(e.hint ? e.message : "La banque ne répond pas. Rien n'est parti."); await banque.lire().catch(() => {}); } peindre(); }

  const bientot = () => { clearTimeout(minuteur); minuteur = setTimeout(vider, 220); };
  let envoi = Promise.resolve();
  function vider() {      // envoie le tapis tel qu'il est ; un seul envoi à la fois
    clearTimeout(minuteur); const attendu = minuteur; minuteur = 0; if (!attendu) return envoi; if (enCours) { aRenvoyer = true; return envoi; }
    enCours = true; envoi = (async () => {
      do { aRenvoyer = false; const t = tour(), cases = { ...miennes }; try { const e = await banque.miser(t?.etat === "ouvert" ? t.id : null, cases); tourMien = e.tour?.etat === "ouvert" ? e.tour.id : tourMien; }
        catch (e) { aRenvoyer = false; coups = []; await banque.lire().catch(() => {}); miennes = phase() === "mises" ? { ...(maMise()?.cases || {}) } : {}; dire(e.hint ? e.message : "La banque ne répond pas. Tes jetons sont revenus."); } } while (aRenvoyer);
      enCours = false; peindre();
    })(); return envoi;
  }
  banque.suivre(() => {
    const t = tour(); if (enCours || minuteur) return peindre();
    if (t?.etat === "ouvert") { if (t.id !== tourMien || somme(miennes) !== (maMise()?.total || 0)) { if (t.id !== tourMien) coups = []; tourMien = t.id; miennes = { ...(maMise()?.cases || {}) }; } }
    else if (t && t.id === tourMien) { if (maMise()) { dernieres = maMise().cases; miennes = { ...dernieres }; } coups = []; }
    peindre();
  });

  // ---- L'affichage des boutons et des textes.
  const ecrire = (s, t) => { const e = $(s); if (e.textContent !== t) e.textContent = t; }, montrer = (s, oui) => { const e = $(s); if (e.hidden === oui) e.hidden = !oui; };
  function peindre() {
    nettoyer();
    const e = banque.etat, ph = phase(), t = tour(), m = maMise(), so = solde(), total = somme(miennes), fini = ph === "resultat" || (ph === "attente" && t);
    montrer("#bourse", so !== null); if (so !== null) { ecrire("#bourse b", so.toLocaleString("fr-FR")); ecrire("#bourse span", e.vrai ? (so > 1 ? "grains" : "grain") : (so > 1 ? "grains d'essai" : "grain d'essai")); }
    if (!assis) return; panneau.dataset.phase = ph;
    // Qui peut jouer ?
    montrer("#sans-compte", !!e && !e.connecte); montrer("#sans-bourse", !!e?.connecte && !e.moi); montrer("#commandes", !!e?.moi); montrer("#recharger", !!e?.moi && !e.vrai && so < 5 && !total && ph === "attente");
    const s = t?.etat === "ouvert" ? Math.max(0, Math.ceil((t.echeance - banque.heure()) / 1000)) : 0, attendus = t?.etat === "ouvert" ? t.mises.filter((x) => !x.pret && !x.moi) : [];
    let texte = !e ? "La banque ouvre…" : !e.ouvert ? "La table est fermée." : ph === "mises" ? (m?.pret && attendus.length ? `On attend ${attendus.map((x) => x.joueur).join(", ")}, ${s} s` : `Faites vos jeux, ${s} s`) : ph === "bille" ? "Rien ne va plus" : ph === "attente" && !t ? "Faites vos jeux" : "";
    if (souci && performance.now() < finSouci) texte = souci; else souci = "";
    montrer("#sorti", !!fini && !souci); if (fini && !souci) { const net = m ? m.gain - m.total : 0; ecrire("#sorti b", String(t.numero)); $("#sorti b").className = teinte(t.numero); texte = !m ? (ph === "attente" ? "Faites vos jeux" : "") : net > 0 ? `Tu gagnes ${grains(net)}` : net === 0 ? "Ni gagné, ni perdu" : `Tu perds ${grains(-net)}`; $("#dit").dataset.net = m ? Math.sign(net) : 0; } else $("#dit").dataset.net = 0;
    ecrire("#dit", texte);
    const libre = peutMiser(); for (const b of choix.children) b.setAttribute("aria-pressed", +b.textContent === jeton);
    const num = fini ? t.numero : null;
    for (const c of CASES) { const b = boutons[c.cle], v = miennes[c.cle] || 0, autres = ph === "attente" ? 0 : (t?.mises || []).reduce((a, x) => a + (x.moi ? 0 : x.cases[c.cle] || 0), 0), i = b.lastChild; if (b.disabled === libre) b.disabled = !libre; const w = v ? String(v) : ""; if (i.textContent !== w) i.textContent = w; b.classList.toggle("mise", !!v); b.classList.toggle("autre", !!autres); b.classList.toggle("gagne", num !== null && gagne(c.cle, num)); const dit = `${c.dit || c.texte}${v ? `, ${grains(v)} posés` : ""}`; if (b.getAttribute("aria-label") !== dit) b.setAttribute("aria-label", dit); }
    $("#annuler").disabled = !libre || !coups.length; $("#effacer").disabled = !libre || !somme(miennes); montrer("#remiser", !!dernieres && !somme(miennes)); montrer("#annuler", !!somme(miennes) || !dernieres); $("#remiser").disabled = !libre;
    const l = $("#lancer"); l.disabled = !(somme(miennes) && libre) || !!m?.pret; ecrire("#lancer", somme(miennes) && libre ? (m?.pret ? "Prêt" : `Lancer (${somme(miennes)})`) : "Lancer");
    // Les autres à la table, et les derniers numéros.
    const liste = ph === "attente" ? [] : (t?.mises || []), cle = JSON.stringify([ph === "resultat", liste.map((x) => [x.joueur, x.total, x.pret, x.gain]), ph === "bille" ? e.sortis.slice(1) : e?.sortis]);
    if (cle !== dessin) { dessin = cle; $("#joueurs").replaceChildren(...liste.map((x) => { const net = ph === "resultat" ? x.gain - x.total : null; return el("li", {}, el("span", { textContent: x.joueur }), el("b", { textContent: net === null ? `${x.total}${x.pret ? " ✓" : ""}` : net > 0 ? `+${net}` : String(net), className: net === null ? "" : net > 0 ? "plus" : net < 0 ? "moins" : "" })); })); $("#sortis").replaceChildren(...(ph === "bille" ? e.sortis.slice(1) : e?.sortis || []).map((n) => el("li", { textContent: n, className: teinte(n) }))); }
  }

  // ---- Les jetons sur le vrai tapis, pour tout le monde.
  const geo = new T.CylinderGeometry(0.042, 0.042, 0.014, 20), piles = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: 0.45 }), 420), o = new T.Object3D(), teint = new T.Color(); piles.castShadow = true; piles.frustumCulled = false; piles.count = 0; for (let i = 0; i < 420; i++) piles.setColorAt(i, teint.set("#fff")); g.add(piles);
  const dolly = new T.Mesh(new T.CylinderGeometry(0.03, 0.045, 0.11, 14), new T.MeshStandardMaterial({ color: "#ffd27a", roughness: 0.25, metalness: 0.6, emissive: "#5a3408" })); dolly.visible = false; g.add(dolly);
  const ou = (c) => [0.72 + (c.x + c.l / 2 - 700) * ECHELLE, 0.12 + (c.y + c.h / 2 - 280) * ECHELLE]; let pose = "";
  function ranger(ph) {
    const t = tour(), l = t && ph !== "attente" ? t.mises : [], fin = ph === "resultat", cle = JSON.stringify([fin, t?.id, l.map((x) => (x.moi && ph === "mises" ? miennes : x.cases)), l.length ? 0 : miennes]); if (cle === pose) return; pose = cle; let n = 0;
    const joueurs = l.map((x) => (x.moi && ph === "mises" ? miennes : x.cases)); if (!l.some((x) => x.moi) && ["attente", "mises"].includes(ph) && somme(miennes)) joueurs.push(miennes);
    const sur = {}; joueurs.forEach((cases) => { for (const [k, v0] of Object.entries(cases)) { if (fin && !gagne(k, t.numero)) continue; const [x, z] = ou(CASE[k]), q = sur[k] = (sur[k] ?? -1) + 1, a = q * 2.1; let v = v0 * (fin ? 2 : 1), h = 0; for (const j of [50, 25, 10, 5]) while (v >= j && n < 420) { v -= j; o.position.set(x + (q ? Math.cos(a) * 0.05 : 0), 0.981 + h++ * 0.0145, z + (q ? Math.sin(a) * 0.05 : 0)); o.rotation.y = n; o.updateMatrix(); piles.setMatrixAt(n, o.matrix); piles.setColorAt(n++, teint.set(COULEURS[j])); } } });
    piles.count = n; piles.instanceMatrix.needsUpdate = true; piles.instanceColor.needsUpdate = true;
    dolly.visible = fin; if (fin) { const [x, z] = ou(CASE[t.numero]); dolly.position.set(x, 1.03, z); }
  }

  // ---- À chaque image. `pres` : on est dans la salle et assez près pour voir la table.
  let peint = 0;
  function image(pres) {
    const ici = performance.now(), h = banque.heure() / 1000, t = tour(), e = ecoule(), ph = phase(), tourne = h % (Math.PI * 2 / VITESSE);
    roue.rotation.y = tourne * VITESSE; const b = placeBille(t?.etat === "lance" ? t.numero : banque.etat?.sortis[0] ?? 0, t?.etat === "lance" ? e : 99, tourne); bille.position.set(Math.sin(b.angle) * b.rayon, b.haut, -Math.cos(b.angle) * b.rayon);
    if (!pres && !assis) return; ranger(ph);
    // Le cliquetis : un petit choc à chaque case franchie.
    if (ph === "bille" && b.u < 1) { const k = Math.floor((b.angle + tourne * VITESSE) / (Math.PI * 2 / 37)); if (k !== avantCases) { avantCases = k; cliquetis(b.u > 0.62 ? 0.22 : 0.07); } }
    if (t?.etat === "lance" && e >= RESULTAT && vuFin !== t.id) { const m = maMise(), frais = e < RESULTAT + 3; vuFin = t.id; peindre(); if (frais && m?.gain > 0) for (const d of [0, 130, 260, 420]) setTimeout(() => jouer("jetons", 0.5), d); }
    if (ici - peint > 200) { peint = ici; peindre(); }
    // On interroge la base : souvent assis, de temps en temps debout à côté, et pile à l'heure du lancer.
    if (ici > prochaine && !enCours) { prochaine = ici + 1e6; banque.lire().catch(() => {}).finally(() => { const r = tour()?.etat === "ouvert" ? tour().echeance - banque.heure() + 60 : Infinity; prochaine = performance.now() + Math.max(120, Math.min(r > 0 ? r : 400, assis ? (phase() === "mises" ? 1000 : 1700) : 3000)); }); }
  }
  return {
    image, peindre, phase, get assis() { return assis; }, get zoom() { return phase() === "bille" || phase() === "resultat"; },
    asseoir(oui) { assis = oui; panneau.hidden = !oui; document.body.classList.toggle("a-table", oui); if (oui) { prochaine = 0; peindre(); } },
    // Pour les tests : le numéro de la case où se trouve la bille.
    lue() { const a = Math.atan2(bille.position.x, -bille.position.z) + roue.rotation.y, k = Math.round(a / (Math.PI * 2 / 37)); return ORDRE[((k % 37) + 37) % 37]; }, ARRET,
  };
}
