// Le loup-garou : réseau (fonctions lg_* de Supabase) et interface posée sur la scène du jeu des clans.
// Le site fait le meneur : toute la logique est dans la base, la page affiche l'état de lg_etat et envoie les choix.
import { creerScene, PERSOS, TEINTES } from "clans/scene";
import { creerSons } from "clans/sons";
import { creerFrayeurs } from "clans/frayeurs";
import { creerBruitages } from "lg/bruitages";
import { creerMises } from "lg/mises";
import { DESSINS } from "lg/dessins";

const cfg = window.TROLL_CONFIG || {};
const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
const $ = id => document.getElementById(id);
const NOMS = ["Le mage mort", "Le chevalier", "Le sorcier", "Le guerrier mort", "Le capuchon", "Le barbare", "Le rôdeur mort", "La voleuse", "Le squelette"];
const ROLES = {
  loup: { nom: "Loup-garou", un: "un loup-garou", dit: "Chaque nuit, la meute dévore quelqu'un. Le jour, fais l'innocent." },
  voyante: { nom: "Voyante", un: "la voyante", dit: "Chaque nuit, tu découvres le rôle d'un joueur." },
  sorciere: { nom: "Sorcière", un: "la sorcière", dit: "Une potion pour sauver la proie des loups, une pour tuer. Une fois chacune." },
  chasseur: { nom: "Chasseur", un: "le chasseur", dit: "Si tu meurs, tu emportes quelqu'un avec toi." },
  cupidon: { nom: "Cupidon", un: "Cupidon", dit: "La première nuit, tu lies deux joueurs. Si l'un meurt, l'autre aussi." },
  salvateur: { nom: "Salvateur", un: "le salvateur", dit: "Chaque nuit, tu protèges quelqu'un des loups. Jamais deux nuits de suite la même personne." },
  idiot: { nom: "Idiot du village", un: "l'idiot du village", dit: "Si le village vote ta mort, il te gracie. Mais tu ne votes plus." },
  ancien: { nom: "Ancien", un: "l'ancien", dit: "Tu survis à la première attaque des loups. Si le village te tue, tous les pouvoirs disparaissent." },
  corbeau: { nom: "Corbeau", un: "le corbeau", dit: "Chaque nuit, tu peux désigner quelqu'un : deux voix de plus contre lui le lendemain." },
  villageois: { nom: "Villageois", un: "un villageois", dit: "Démasque les loups. Vote bien." },
};
// Rôles spéciaux dans l'ordre où lg_lancer les distribue, et nombre de joueurs à partir duquel chacun entre en jeu.
const SPECIAUX = { voyante: 4, sorciere: 4, chasseur: 5, cupidon: 7, salvateur: 8, idiot: 9, ancien: 5, corbeau: 5 };
const NUIT = ["cupidon", "amoureux", "voyante", "loups", "sorciere"];
// Voyante, salvateur et corbeau agissent en même temps, dans la phase « voyante ».
const VEILLE = ["voyante", "salvateur", "corbeau"];
const ERREURS = {
  salle_inconnue: "Ce village n'existe pas, ou plus.", joueur_inconnu: "Ta place a disparu. Reviens t'asseoir.", exclu: "Tu n'es plus dans ce village.",
  pseudo_invalide: "Il faut un pseudo, 20 caractères au plus.", pseudo_pris: "Ce pseudo est déjà pris ici.", salle_pleine: "Le cercle est complet (10 joueurs).",
  pas_hote: "Seul l'hôte peut faire ça.", partie_en_cours: "Une partie est en cours.", pas_de_manche: "Aucune partie en cours.", pas_assez: "Il faut être au moins quatre.",
  trop_tard: "Trop tard.", pas_ton_role: "Ce n'est pas ton rôle.", mort: "Les morts ne votent pas.", cible_invalide: "Pas lui.", deja_fait: "C'est déjà fait pour cette nuit.", idiot: "Le village t'a gracié : tu ne votes plus.",
  plus_de_potion: "Cette potion est vide.", pas_la_nuit: "La meute ne parle que la nuit.", texte_invalide: "Trop long, ou vide.", trop_de_salles: "Trop de villages en ce moment, réessaie plus tard.",
};

// ---------- Outils ----------

function el(tag, attrs, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const e of enfants.flat(3)) if (e != null && e !== false) n.append(e instanceof Node ? e : document.createTextNode(String(e)));
  return n;
}
let minToast = 0; const TEST_LOG = location.search.includes("test");
function toast(msg) { if (TEST_LOG) console.log("toast", msg); const t = $("toast"); t.textContent = msg; t.classList.add("vu"); clearTimeout(minToast); minToast = setTimeout(() => t.classList.remove("vu"), 3200); }
async function rpc(nom, args) {
  if (!sb) throw new Error("Connexion à la base impossible.");
  const { data, error } = await sb.rpc(nom, args);
  if (error) { const m = (error.message || "").trim(), e = new Error(ERREURS[m] || "Connexion perdue, réessaie."); e.code = m; throw e; }
  return data;
}
const params = new URLSearchParams(location.search), TEST = params.has("test"), BASE = "/loup-garou/";
const stock = TEST ? sessionStorage : localStorage;
const lire = (k, d) => { try { return stock.getItem(k) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { stock.setItem(k, v); } catch {} };
const jetons = () => { try { return JSON.parse(lire("lg-jetons", "{}")) || {}; } catch { return {}; } };
const garder = (c, j) => { const t = jetons(); if (j) t[c] = j; else delete t[c]; ecrire("lg-jetons", JSON.stringify(t)); };
const nettoyer = s => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
const lien = c => `${location.origin}${BASE}?s=${c}${TEST ? "&test" : ""}`;

let code = nettoyer(params.get("s")), jeton = code ? jetons()[code] : null;
// Le perso choisi dans le jeu des clans sert de départ.
let avatar = Number(lire("lg-perso", lire("cl-perso", Math.floor(Math.random() * PERSOS.length)))) % (PERSOS.length * TEINTES.length) || 0;

// ---------- Scène ----------

const sons = creerSons();
let scene, frayeurs;
try {
  scene = await creerScene($("scene"), k => { $("jauge").style.transform = `scaleX(${k})`; });
} catch (e) {
  console.error(e);
  $("charge").replaceChildren(el("p", { text: "La 3D ne démarre pas dans ce navigateur. Essaie Chrome ou Firefox, à jour." }));
  throw e;
}
frayeurs = creerFrayeurs(scene, sons);
const { bruit, cristal, rodent, chaudron, coeur, battement, arc, egide, braiment, dernierSouffle } = creerBruitages(sons, scene);
const mises = creerMises(scene);
scene.gestes("/loup-garou/modeles/gestes-lg.glb?v=1").catch(e => console.error(e));
scene.rodeur.surVu(p => { sons.jouer("craquement", { pos: p, vol: 1.2, vitesse: 1.2 }); });
scene.cloche.montrer(false);
$("charge").classList.add("fini");
setTimeout(() => $("charge").remove(), 1600);

const boutonSon = $("son"), curseurSon = $("volume");
const majSon = () => { boutonSon.textContent = sons.volume ? "Son" : "Son coupé"; curseurSon.style.setProperty("--v", curseurSon.value + "%"); };
curseurSon.value = Math.round(sons.volume * 100);
curseurSon.addEventListener("input", () => { sons.regler(curseurSon.value / 100); majSon(); });
const ouvrirSon = o => { $("reglage-son").hidden = !o; boutonSon.setAttribute("aria-expanded", String(o)); };
boutonSon.addEventListener("click", () => ouvrirSon($("reglage-son").hidden));
addEventListener("pointerdown", e => { if (!e.target.closest(".son")) ouvrirSon(false); });
majSon();

const boutonPlein = $("plein");
boutonPlein.hidden = !document.fullscreenEnabled;
boutonPlein.addEventListener("click", () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast("Plein écran refusé par le navigateur.")));
document.addEventListener("fullscreenchange", () => { boutonPlein.textContent = document.fullscreenElement ? "Réduire" : "Plein écran"; });

// Le feu et le décor réagissent ici seulement (pas d'échange avec la base dans ce jeu).
scene.surFeu(() => { scene.gerbe(); sons.crepiter(); });
scene.decor.surBleu(() => { scene.flammesBleues(8); sons.jouer("souffle", { vol: 1 }); });
scene.surDecor((objet, x) => {
  if (objet === "cloche") return;
  if (objet === "lune") { if (scene.lune(13)) { sons.jouer("hurlement", { pos: scene.posLune.clone().multiplyScalar(0.3), vol: 1.3, vitesse: 0.8 }); setTimeout(() => scene.yeux(8, 9), 1500); } return; }
  if (objet === "tombe") x += 100 * Math.floor(Math.random() * scene.decor.NB_GESTES);
  if (!scene.decor.jouer(objet, x)) return;
  const pos = scene.decor.position(objet, x);
  if (objet === "crane") sons.claquer(pos);
  else if (objet === "tombe") { sons.jouer("craquement", { pos, vol: 1, vitesse: 0.7 }); sons.claquer(pos, 3, 0.12, 0.4); }
  else if (objet === "bougie") sons.jouer("souffle", { pos, vol: 0.5, vitesse: 1.9 });
  else { sons.jouer("craquement", { pos, vol: 0.8, vitesse: 1.2 }); sons.jouer("ailes", { pos, vol: 1.1, delai: 0.15 }); sons.jouer(Math.random() < 0.5 ? "corbeau1" : "corbeau2", { pos, vol: 0.9, delai: 0.4 }); }
});

// ---------- Accueil ----------

function choixPerso(surChange) {
  const nom = el("span", { class: "nom-perso" }), pastilles = el("div", { class: "teintes" });
  const maj = () => {
    const p = avatar % PERSOS.length, t = Math.floor(avatar / PERSOS.length);
    nom.textContent = NOMS[p];
    pastilles.replaceChildren(...TEINTES.map((c, i) => el("button", { type: "button", class: "teinte" + (i === t ? " actif" : ""), style: `--c:${c}`, "aria-label": "Costume " + (i + 1), "aria-pressed": String(i === t), onclick: () => changer(p, i) })));
  };
  const changer = (p, t) => { avatar = (p + PERSOS.length) % PERSOS.length + t * PERSOS.length; ecrire("lg-perso", avatar); maj(); surChange(); };
  const pas = d => () => changer(avatar % PERSOS.length + d, Math.floor(avatar / PERSOS.length));
  maj();
  return el("div", { class: "choix-perso" }, el("button", { type: "button", class: "fleche", text: "‹", "aria-label": "Perso précédent", onclick: pas(-1) }), el("div", {}, nom, pastilles), el("button", { type: "button", class: "fleche", text: "›", "aria-label": "Perso suivant", onclick: pas(1) }));
}

function accueil(msg) {
  document.body.dataset.ecran = "accueil"; document.body.classList.remove("dort", "fantome");
  scene.decaler(0); scene.vue("accueil"); scene.regarder(null); scene.feu(1, 0, 2);
  const montrer = () => scene.placer([{ id: "zzvide", avatar: 0, sorti: false }, { id: "aaperso", avatar, sorti: false }], "zzvide");
  montrer();
  const pseudo = el("input", { class: "champ", maxlength: 20, placeholder: "Ton pseudo", value: lire("lg-pseudo", lire("cl-pseudo", "")), autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Ton pseudo" });
  const entrer = async (e, fonction, args) => {
    e.preventDefault();
    const p = pseudo.value.trim();
    if (!p) { pseudo.focus(); return toast(ERREURS.pseudo_invalide); }
    const b = e.submitter; if (b) b.disabled = true;
    try {
      const r = await rpc(fonction, { p_pseudo: p, p_avatar: avatar, ...args });
      ecrire("lg-pseudo", p); code = r.code; jeton = r.jeton; garder(code, jeton);
      history.replaceState(null, "", BASE + "?s=" + code + (TEST ? "&test" : "")); demarrer();
    } catch (err) { toast(err.message); if (b) b.disabled = false; if (err.code === "salle_inconnue") { code = ""; accueil(); } }
  };
  const champCode = el("input", { class: "champ code", maxlength: 5, placeholder: "CODE", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": "Code du village" });
  $("panneau").replaceChildren(el("div", { class: "accueil" },
    el("h1", {}, el("small", { text: "Le" }), "Loup-garou"),
    msg ? el("p", { class: "alerte", text: msg }) : null,
    choixPerso(montrer),
    el("form", { onsubmit: e => code ? entrer(e, "lg_rejoindre", { p_code: code }) : entrer(e, "lg_creer") },
      pseudo, el("button", { class: "principal", text: code ? `Rejoindre le village ${code}` : "Fonder un village" })),
    code ? el("a", { class: "lien", href: BASE + (TEST ? "?test" : ""), text: "Fonder mon propre village" })
      : el("form", { class: "rejoindre", onsubmit: e => { e.preventDefault(); const c = nettoyer(champCode.value); if (c.length !== 5) return toast("Le code fait 5 caractères."); entrer(e, "lg_rejoindre", { p_code: c }); } },
        champCode, el("button", { class: "secondaire", text: "Rejoindre" }))));
  $("jeu").hidden = true;
  plaques.forEach(p => p.remove()); plaques.clear();
}

// ---------- Synchronisation ----------

let etat = null, signature = "", enCours = false, minuterie = 0, actif = false, decalage = 0, echecs = 0;
function demarrer() { actif = true; etat = null; signature = ""; clearTimeout(minuterie); tick(); }
async function tick() {
  if (enCours || !actif) return;
  enCours = true;
  try {
    const e = await rpc("lg_etat", { p_code: code, p_jeton: jeton });
    decalage = e.maintenant - Date.now(); delete e.maintenant; echecs = 0;
    document.body.classList.remove("coupe");
    const s = JSON.stringify(e);
    if (s !== signature) { const avant = etat; signature = s; etat = e; rendre(avant); }
  } catch (err) {
    if (["salle_inconnue", "joueur_inconnu", "exclu"].includes(err.code)) {
      garder(code, null); jeton = null; actif = false; enCours = false; etat = null; frayeurs.arreter();
      if (err.code === "salle_inconnue") code = "";
      return accueil(err.message);
    }
    if (!err.code || ++echecs > 1) document.body.classList.add("coupe");
    if (err.code || ++echecs > 3 || err instanceof TypeError) console.error(err);
  }
  enCours = false;
  // Pendant la partie on interroge plus souvent, et juste après chaque échéance.
  let d = document.hidden ? 5000 : etat?.etat === "jeu" ? 1100 : 1600;
  if (etat?.echeance && !document.hidden) { const r = etat.echeance - (Date.now() + decalage); if (r > 0 && r < d) d = r + 150; }
  clearTimeout(minuterie); minuterie = setTimeout(tick, d);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && actif) { clearTimeout(minuterie); tick(); } });
async function agir(nom, args, bouton) {
  if (bouton) bouton.disabled = true;
  try { const r = await rpc(nom, { p_code: code, p_jeton: jeton, ...args }); while (enCours) await new Promise(r => setTimeout(r, 40)); clearTimeout(minuterie); await tick(); return r ?? true; }
  catch (err) { toast(err.message); return false; }
  finally { if (bouton?.isConnected) bouton.disabled = false; }
}

// ---------- Lecture de l'état ----------

const parId = id => etat.joueurs.find(j => j.id === id);
const moi = () => parId(etat.moi.id);
const pseudo = id => parId(id)?.pseudo || "?";
const suisHote = () => etat.hote === etat.moi.id;
const enJeu = () => etat.etat === "jeu";
const nuit = () => enJeu() && NUIT.includes(etat.phase);
const monRole = () => etat.moi.role;
const vivants = () => etat.joueurs.filter(j => j.en_jeu && j.vivant);
// Ce que j'ai à faire maintenant, s'il y a quelque chose.
function aFaire() {
  if (!enJeu() || !etat.moi.en_jeu) return null;
  const m = etat.moi, p = etat.phase;
  if (p === "passation") return etat.maire === m.id && !m.vivant ? "passer" : null;
  if (p === "chasseur") return m.role === "chasseur" && !m.vivant && !m.a_tire ? "tir" : null;
  if (!m.vivant) return null;
  if (p === "cupidon") return m.role === "cupidon" && !m.couple ? "cupidon" : null;
  if (p === "voyante" && m.role === "voyante" && !m.a_vu) return "voyante";
  if (p === "voyante" && m.role === "salvateur" && !m.protege) return "salvateur";
  if (p === "voyante" && m.role === "corbeau" && !m.marque) return "corbeau";
  if (p === "loups" && m.role === "loup") return "loup";
  if (p === "sorciere" && m.role === "sorciere") return "sorciere";
  if (["jour", "election"].includes(p) && moi()?.revele) return null;
  if (p === "jour") return "vote";
  if (p === "election") return "elire";
  if (p === "departage") return etat.maire === m.id ? "departage" : null;
  return null;
}
// La nuit, seuls ceux dont c'est le tour ouvrent les yeux (et les morts, qui rôdent).
const eveille = () => !nuit() || !etat.moi.en_jeu || !etat.moi.vivant || (etat.phase === "loups" && monRole() === "loup") || (etat.phase === "voyante" && VEILLE.includes(monRole())) || (etat.phase === "cupidon" && monRole() === "cupidon") || (etat.phase === "amoureux" && !!etat.moi.amoureux) || (etat.phase === "sorciere" && monRole() === "sorciere");

function assis() {
  const enManche = etat.etat !== "attente";
  return etat.joueurs.filter(j => enManche ? j.en_jeu : !j.parti).map(j => ({ ...j, equipe: 1, sorti: enManche && !j.vivant, envol: enEnvol.has(j.id) }));
}

// ---------- Rendu ----------

const enEnvol = new Set();
let bulles = [], tuer = null, premier = null, etape = "choix", envoi = null, dernierGeste = 0, potion = "", cleFiche = "", clePanneau = "", cleMeute = "", carteCle = "", carteOuverte = true, finSiege = 0, finPanneau = 0, phaseVue = "";

function rendre(avant) {
  $("jeu").hidden = false;
  document.body.dataset.ecran = etat.etat;
  const nouvelle = !avant || avant.manche !== etat.manche || avant.etat === "attente" && etat.etat === "jeu";
  if (etat.etat !== "jeu" && avant?.etat === "jeu") frayeurs.arreter();
  if (nouvelle) { bulles = []; enEnvol.clear(); finPanneau = 0; tuer = null; etape = "choix"; potion = ""; phaseVue = ""; premier = null; }
  // Nouvelle partie ou retour au salon : on efface les traces de la précédente (gestes, lueurs, taches au sol).
  if (nouvelle || etat.etat === "attente" && avant.etat !== "attente") { attenteTir.clear(); pointeurs.clear(); accuse = null; mises.nettoyer(); for (const j of etat.joueurs) { scene.lueur(j.id, null); scene.animer(j.id, null); scene.tourner(j.id, null); } }

  const morts = !avant || nouvelle ? [] : etat.morts.filter(m => !avant.morts.some(x => x.i === m.i));
  // Deux morts la même nuit : l'une après l'autre, pour qu'on voie les deux.
  morts.forEach((m, i) => {
    enEnvol.add(m.j);
    if (!i) return mourir(m);
    const manche = etat.manche;
    setTimeout(() => { if (etat && etat.manche === manche && enEnvol.has(m.j)) mourir(m); }, i * 2600);
  });
  // Le panneau de fin attend que le grand titre soit passé (30 s : garde-fou si l'onglet dormait).
  if (etat.etat === "fin" && avant?.etat === "jeu") { const d = finale() ? 30000 : enEnvol.size ? 5000 : 0; finPanneau = Date.now() + d; if (d) setTimeout(() => etat && panneauSalle(), d + 100); }
  if (nouvelle && avant && etat.etat === "jeu") devoiler();

  const liste = assis(), jeSuisAssis = liste.some(j => j.id === etat.moi.id);
  scene.placer(liste, jeSuisAssis ? etat.moi.id : liste[0]?.id);
  const mort = etat.etat !== "attente" && (!jeSuisAssis || !etat.moi.vivant);
  const tire = ["tir", "passer"].includes(aFaire());
  if (mort && avant && !nouvelle && jeSuisAssis && avant.moi.vivant) { finSiege = scene.temps + 5; setTimeout(() => { if (etat && etat.etat !== "attente" && !etat.moi.vivant && !["tir", "passer"].includes(aFaire())) scene.vue("corbeau"); }, 5100); }
  else if (tire) scene.vue("siege");
  else if (!mort || scene.temps > finSiege) scene.vue(mort ? "corbeau" : "siege");
  document.body.classList.toggle("fantome", mort && !tire && scene.temps > finSiege);

  changementDePhase(avant, morts);
  document.body.classList.toggle("dort", !eveille());
  document.body.classList.toggle("nuit", nuit());
  regards();
  liens();
  accusation();
  ambiance();
  if (avant && enJeu() && etat.phase === "jour" && avant.phase === "jour") for (const v of etat.votes || []) if (!(avant.votes || []).some(x => x.j === v.j && x.c === v.c) && v.j !== etat.moi.id) { const pos = scene.position(v.j); if (pos) sons.claquer(pos.clone().setY(1), 1, 0, 0.5); }
  etiquettes(liste);
  $("arreter").hidden = !(enJeu() && suisHote());
  bandeau(); { const r = $("rappel").getBoundingClientRect(); basRappel.y = r.height ? r.bottom + 6 : 0; basRappel.large = Math.min(200, r.width / 2); }
  carte(); fiche(); registre(); meute(); panneauSalle();
}

// Chaque cause a sa mort : griffes (loups), bûcher (vote), fusil (chasseur), poison (sorcière), effacement (départ).
// Le corps finit toujours par se défaire et un corbeau se pose à sa place, comme dans le jeu des clans.
// Un chasseur mort reste là, debout, le temps de son tir.
const attenteTir = new Set();
const BORD = { loups: 0x9a0c0c, nuit: 0x9a0c0c, sorciere: 0x3cff4c, chagrin: 0xff4f7e, vote: 0xff7a22, chasseur: 0x120c08, parti: 0x000000 };
function defaire(id, apres, duree, cause) {
  setTimeout(() => {
    if (!etat || !enEnvol.has(id)) return;
    scene.mourir(id, { duree, bord: BORD[cause] }); enEnvol.delete(id);
    const pos = id === etat.moi.id ? undefined : scene.position(id)?.clone().setY(1.4);
    sons.jouer("ailes", { pos, vol: 0.6, delai: duree * 0.7, vitesse: 1.3 }); sons.jouer(Math.random() < 0.5 ? "corbeau1" : "corbeau2", { pos, vol: 0.7, delai: duree * 0.9 });
  }, apres * 1000);
}
function mourir(m) {
  const j = parId(m.j);
  if (!j) return;
  const id = j.id, c = m.cause, moiMort = id === etat.moi.id;
  j.envol = true; enEnvol.add(id);
  if (!moiMort) scene.temoin(id, 6);
  const chasseur = j.role === "chasseur" && c !== "parti" && c !== "chasseur" && etat.pouvoirs !== false;
  const reste = (apres, duree) => { if (chasseur) attenteTir.add(id); else defaire(id, apres, duree, c); };
  if (c === "loups" || c === "nuit") {
    scene.animer(id, "Death_A", { fondu: 0.15, vitesse: 0.8 }); scene.lueur(id, 0x6a0404, 0.5);
    mises.griffes(id); bruit("mortLoups", { lui: id }); if (moiMort) effet("griffures", 2600);
    reste(4.5, 2.2);
  } else if (c === "sorciere") {
    scene.animer(id, "Hit_B", { fondu: 0.2, vitesse: 0.6 }); scene.lueur(id, 0x2aff3a, 0.7);
    setTimeout(() => scene.animer(id, "Death_A", { fondu: 0.5, vitesse: 0.45 }), 1300);
    mises.poison(id); bruit("mortPoison", { lui: id }); if (moiMort) effet("empoisonne", 4000);
    reste(3.6, 2.6);
  } else if (c === "vote") {
    scene.animer(id, "Blocking", { boucle: true, fondu: 0.3 }); scene.lueur(id, 0xff6a1a, 0.9);
    mises.bucher(id); bruit("mortBucher", { lui: id }); scene.feu(1.9, 0, 4); setTimeout(() => etat && scene.feu(nuit() ? 0.38 : 1, 0, 2), 4200);
    for (let i = 0; i < 5; i++) setTimeout(() => sons.crepiter(0.9, 0), 300 + i * 650);
    if (moiMort) effet("brule", 4200);
    reste(1.6, 3);
  } else if (c === "chagrin") {
    // Le cœur se fend, puis le corps se couche lentement.
    scene.lueur(id, 0xff4f7e, 0.5); mises.coeurBrise(id); bruit("mortChagrin", { lui: id }); dernierSouffle(); if (moiMort) effet("chagrin", 4600);
    setTimeout(() => enEnvol.has(id) && scene.animer(id, "Death_A", { fondu: 0.8, vitesse: 0.32 }), 1500);
    reste(4.6, 2.4);
  } else if (c === "chasseur") {
    const tireur = etat.joueurs.find(x => x.role === "chasseur" && !x.vivant)?.id;
    if (tireur) { mises.tir(tireur, id); scene.animer(tireur, "2H_Ranged_Shoot", { fondu: 0.05 }); if (tireur !== etat.moi.id) bruit("chasseurTir"); }
    scene.animer(id, "Hit_B", { fondu: 0.05 }); setTimeout(() => scene.animer(id, "Death_B", { fondu: 0.15 }), 280);
    bruit("mortTir", { lui: id }); scene.secouer(moiMort ? 1 : 0.6); if (moiMort) effet("touche", 1400);
    reste(2.8, 2);
    if (tireur && attenteTir.has(tireur)) { attenteTir.delete(tireur); defaire(tireur, 1.6, 2.2, "chasseur"); }
  } else {
    bruit("mortDepart", { lui: id }); defaire(id, 0.2, 1.6, "parti");
  }
}
// Le chasseur mort se relève et épaule ; s'il ne tire pas, il tombe à la fin de sa phase.
function chasseurDebout() {
  for (const id of attenteTir) {
    if (etat.phase === "chasseur") { if (id !== etat.moi.id) scene.temoin(id, 4); scene.animer(id, "Sit_Chair_StandUp", { fondu: 0.2 }); setTimeout(() => etat?.phase === "chasseur" && scene.animer(id, "2H_Ranged_Aiming", { boucle: true, fondu: 0.3 }), 750); scene.lueur(id, 0xffd27a, 0.25); }
    else { attenteTir.delete(id); defaire(id, 0.3, 2, "chasseur"); }
  }
}

// Effets plein écran (griffures, brûlure, poison, impact, détonation).
function effet(nom, duree) {
  const z = $("effets"), n = el("div", { class: "effet " + nom });
  if (nom === "griffures") n.innerHTML = '<i></i><i></i><i></i>';
  z.append(n); setTimeout(() => n.remove(), duree);
}

function reveler(titre, lignes, { duree = 6.5, classe = "" } = {}) {
  const n = el("div", { class: "revelation " + classe }, el("span", { text: titre }), lignes);
  n.style.animationDuration = duree + "s";
  $("revelations").replaceChildren(n);
  document.body.classList.add("revele"); clearTimeout(reveler.t);
  reveler.t = setTimeout(() => { n.remove(); document.body.classList.remove("revele"); }, duree * 1000);
}
// Les morts s'annoncent en grand : le nom, le rôle, la cause.
function annoncerMorts(titre, morts, suite = null) {
  reveler(titre, [morts.map(m => {
    const j = parId(m.j), lui = m.j === etat.moi.id;
    return el("div", { class: "defunt" }, el("strong", { text: lui ? "Tu es mort" : j.pseudo }),
      el("p", {}, FACONS[m.cause] ? majuscule(FACONS[m.cause]) + ". " : null, j.role ? [lui ? "Tu étais " : "C'était ", el("b", { class: "role " + j.role, text: ROLES[j.role].un }), "."] : null,
        j.role === "ancien" && ["vote", "sorciere", "chasseur"].includes(m.cause) ? " Tous les pouvoirs du village disparaissent avec lui." : null));
  }), suite].flat(), { duree: 7.6, classe: "deces" });
}
const majuscule = t => t[0].toUpperCase() + t.slice(1);

// Mort pendant la nuit : loups, sorcière, ou chagrin d'un amoureux tué par eux.
function deLaNuit(m, tous) {
  if (m.cause !== "chagrin") return ["nuit", "loups", "sorciere"].includes(m.cause);
  const avant = tous[tous.findIndex(x => x.i === m.i) - 1];
  return !!avant && avant.cause !== "chagrin" && deLaNuit(avant, tous);
}
// Le fil des amoureux, le bouclier du salvateur, le corbeau sur l'épaule, le bonnet d'âne : posés d'après l'état, donc aussi après un rechargement.
function liens() {
  const m = etat.moi, jeu = enJeu(), vit = id => id && parId(id)?.vivant;
  const [a, b] = etat.etat === "fin" ? etat.couple || [] : jeu && m.amoureux ? [m.id, m.amoureux.id] : jeu && m.couple || [];
  mises.lien(vit(a) && vit(b) ? a : null, b);
  mises.bouclier(nuit() && m.vivant ? m.protege : null);
  scene.epaule(jeu && vit(etat.corbeau) ? etat.corbeau : null);
  for (const j of etat.joueurs) if (j.revele && jeu) mises.bonnet(j.id);
}

// Ce que tout le monde voit et entend quand la phase change.
function changementDePhase(avant, morts) {
  const nuitMorts = morts.filter(m => deLaNuit(m, etat.morts)), tirs = morts.some(m => m.cause === "chasseur") ? morts.filter(m => ["chasseur", "chagrin"].includes(m.cause)) : [];
  mises.lanterne(etat.etat !== "attente" && etat.maire && parId(etat.maire)?.vivant ? etat.maire : null);
  if (avant && enJeu() && etat.maire && avant.maire !== etat.maire && avant.manche === etat.manche) {
    sons.cloche(undefined, 0.5);
    reveler(avant.phase === "passation" ? "L'écharpe passe à" : "Le village a élu son maire", el("strong", { text: etat.maire === etat.moi.id ? "Toi" : pseudo(etat.maire) }), { duree: 4 });
    if (etat.maire !== etat.moi.id) { scene.temoin(etat.maire, 4); if (!enEnvol.has(etat.maire)) { scene.animer(etat.maire, "Cheer", { fondu: 0.3 }); const id = etat.maire; setTimeout(() => etat && parId(id)?.vivant && !enEnvol.has(id) && scene.animer(id, null), 2600); } }
  }
  if (tirs.length) setTimeout(() => annoncerMorts("Le chasseur a tiré", tirs), 900);
  const cle = enJeu() ? etat.manche + ":" + etat.nuit + ":" + etat.phase : etat.etat;
  if (cle === phaseVue) { for (const m of morts.filter(m => m.cause === "parti")) toast(pseudo(m.j) + " a quitté le village."); return; }
  phaseVue = cle; tuer = premier = null; etape = "choix";
  if (!enJeu()) { rodent(false); chaudron(false); return; }
  const p = etat.phase;
  rodent(p === "loups");
  chaudron(p === "sorciere" && eveille() && monRole() === "sorciere" && etat.moi.vivant);
  chasseurDebout();
  scene.feu(nuit() ? 0.38 : 1, 0, 2.5);
  sons.boucle("grillons", nuit() ? 1.6 : 1, 2);
  if (!avant) return;               // page rechargée : on ne rejoue pas ce qui est passé
  if (NUIT.includes(p) && !NUIT.includes(avant.phase)) bruit("nuitTombe");
  if (p === "voyante" && eveille()) bruit("voyanteReveil");
  if (p === "amoureux" && etat.moi.amoureux && etat.moi.vivant) {
    const a = etat.moi.amoureux, cupidon = etat.moi.role === "cupidon";
    if (!cupidon) arc(); setTimeout(() => { effet("amour", 3200); battement(1); }, 850);
    reveler(cupidon ? "Ta propre flèche t'a touché" : "Cupidon t'a touché", [el("strong", { text: "Tu aimes " + pseudo(a.id) }), el("p", { text: "Si l'un de vous meurt, l'autre meurt aussi." }),
      a.oppose ? el("p", {}, el("b", { class: "role amour", text: "Vous n'êtes pas du même camp : pour gagner, restez les deux derniers en vie." })) : null].filter(Boolean), { duree: 9, classe: "idylle" });
  }
  if (p === "loups") { bruit("loupsReveil"); if (eveille() && etat.moi.vivant) scene.yeux(6, 6); }
  if (avant.phase === "loups" && p !== "loups") bruit("loupsAttaque");
  if (p === "aube") bruit("jourSeLeve");
  if (p === "aube") {
    const blesse = etat.moi.blesse && !avant.moi.blesse && etat.moi.vivant, c = etat.corbeau && parId(etat.corbeau)?.vivant ? etat.corbeau : null;
    const suite = [blesse ? el("p", { class: "blessure", text: "Les loups t'ont attaqué. Tu survis, mais pas la prochaine fois." }) : null,
      c ? el("p", {}, "Le corbeau s'est posé sur ", el("b", { class: "role corbeau", text: c === etat.moi.id ? "toi" : pseudo(c) }), " : deux voix de plus au vote du jour.") : null].filter(Boolean);
    if (nuitMorts.length) annoncerMorts(["", "Un mort", "Deux morts", "Trois morts", "Quatre morts"][nuitMorts.length] + " cette nuit", nuitMorts, suite);
    else reveler("L'aube se lève", [el("strong", { text: "Personne n'est mort" }), potion ? el("p", { text: potion }) : null, suite].flat().filter(Boolean));
    if (blesse) { bruit("ancienSurvit"); effet("griffures", 2600); scene.secouer(0.8); }
    if (c) bruit("corbeauPose", { delai: 1.2 });
    potion = "";
  }
  if (p === "verdict") {
    bruit("verdict");
    const gracie = etat.elu && parId(etat.elu)?.revele && parId(etat.elu).vivant;
    if (gracie) {
      const lui = etat.elu === etat.moi.id;
      reveler("Le village a tranché", [el("strong", { text: lui ? "Tu es gracié" : pseudo(etat.elu) }), el("p", {}, lui ? "Tu es " : "C'est ", el("b", { class: "role idiot", text: ROLES.idiot.un }), lui ? ". Tu restes en vie, mais tu ne votes plus." : ". On le laisse en vie, mais il ne vote plus.")], { duree: 7.6 });
      setTimeout(braiment, 900); if (!lui) { const id = etat.elu; scene.animer(id, "Cheer", { fondu: 0.4 }); setTimeout(() => etat && !enEnvol.has(id) && scene.animer(id, null), 3500); }
    }
    else if (etat.elu) annoncerMorts("Le village a tranché", [{ j: etat.elu, cause: "vote" }, ...morts.filter(m => m.cause === "chagrin")]); else reveler("Pas de majorité", el("strong", { text: "Personne ne meurt" }));
  }
  if (p === "chasseur") bruit("chasseurArme");
  signalPhase();
}

// Grand message au centre quand c'est à moi d'agir.
let minSignal = 0;
const TITRE = document.title;
function signaler(texte, duree, fort) {
  const s = $("signal"); clearTimeout(minSignal);
  s.className = "vu" + (fort ? " fort" : ""); s.textContent = texte;
  s.style.animation = "none"; void s.offsetWidth; s.style.animation = "";
  minSignal = setTimeout(() => s.classList.remove("vu"), duree * 1000);
}
function signalPhase() {
  const f = aFaire();
  document.title = f && f !== "vote" ? "À toi ! · " + TITRE : TITRE;
  const t = { cupidon: "Lie deux amoureux", salvateur: "Protège quelqu'un", corbeau: "Accuse quelqu'un", voyante: "Sonde quelqu'un", loup: "Choisissez votre proie", sorciere: "À toi de jouer", elire: "Élisez un maire", departage: "À toi de trancher", passer: "À qui l'écharpe ?", tir: "Emporte quelqu'un", vote: "À toi de voter" }[f];
  if (!t) return;
  signaler(t, 5, true); sons.jouer("coeur", { vol: f === "vote" ? 0.6 : 1.1 });
}

// Tout le monde regarde la personne la plus visée, ou le feu.
function regards() {
  if (!enJeu() || etat.phase === "aube") { scene.regarder(null); scene.attention(null); return; }
  const tireur = etat.phase === "chasseur" && etat.joueurs.find(j => j.role === "chasseur" && !j.vivant && j.en_jeu)?.id;
  if (tireur) { scene.regarder(tireur); scene.attention(tireur); return; }
  if (etat.phase === "verdict" && etat.elu) { scene.regarder(etat.elu); scene.attention(etat.elu); return; }
  const n = compte(), top = [...n.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  scene.regarder(top?.[0] || null); scene.attention(top?.[0] || null);
}
// L'accusé : celui qui a nettement le plus de voix (au moins deux, seul en tête). Ceux qui votent contre lui
// se lèvent et le pointent du doigt, il se protège, une lueur rouge monte sous lui ; lui voit l'écran rougir et entend son cœur.
let accuse = null;
const pointeurs = new Map();
function accusation() {
  let a = null, voix = [];
  if (enJeu() && (etat.phase === "jour" || etat.phase === "verdict")) {
    const t = [...compte().entries()].sort((x, y) => points(y[1]) - points(x[1]));
    if (t[0] && points(t[0][1]) >= 2 && t[0][1].some(v => v !== etat.maire && v !== CORBEAU) && (!t[1] || points(t[1][1]) < points(t[0][1]))) [a, voix] = t[0];
    if (etat.phase === "verdict") { a = etat.elu || null; voix = a ? compte().get(a) || [] : []; }
  }
  const vivant = a && (parId(a)?.vivant || etat.phase === "verdict");
  // Les doigts pointés : on ne rejoue l'animation que si quelque chose change.
  const voulus = new Map(a ? voix.filter(v => v !== etat.moi.id && v !== CORBEAU && parId(v)?.vivant).map(v => [v, a]) : []);
  const debout = v => parId(v)?.vivant && !enEnvol.has(v);
  for (const [v, c] of pointeurs) if (voulus.get(v) !== c) { if (debout(v)) scene.animer(v, null); scene.tourner(v, null); pointeurs.delete(v); }
  for (const [v, c] of voulus) if (!pointeurs.has(v)) { scene.animer(v, "1H_Ranged_Aiming", { boucle: true, fondu: 0.4 }); scene.tourner(v, c); pointeurs.set(v, c); }
  if (a !== accuse) {
    if (accuse && debout(accuse)) { scene.lueur(accuse, null); scene.animer(accuse, null); }
    mises.anneau(accuse, null);
    accuse = a;
    if (a && vivant) {
      mises.anneau(a, 0xff2a14);
      if (!enEnvol.has(a)) { scene.lueur(a, 0xff2a14, 0.45); if (etat.phase === "jour") scene.animer(a, "Blocking", { boucle: true, fondu: 0.5 }); }
      if (a !== etat.moi.id && etat.phase === "jour") sons.jouer("souffle", { vol: 0.35, vitesse: 1.4 });
    }
  }
  const moiVise = a === etat.moi.id && etat.phase === "jour" && etat.moi.vivant;
  document.body.classList.toggle("accuse", moiVise);
  const k = moiVise ? Math.min(3, Math.max(1, Math.round(voix.length / Math.max(1, vivants().length) * 5))) : 0;
  document.body.style.setProperty("--pression", k / 3);
  coeur(k);
  if (moiVise) scene.fixer(2.5, true);
}

// Ce que voit chaque rôle pendant son tour : vision rouge des loups, boule de la voyante, chaudron de la sorcière.
let cleAmbiance = "", bouleJusqua = 0;
function ambiance() {
  const f = aFaire(), p = enJeu() ? etat.phase : "", r = monRole(), eveil = enJeu() && etat.moi.en_jeu && etat.moi.vivant;
  document.body.classList.toggle("vue-loup", eveil && p === "loups" && r === "loup");
  document.body.classList.toggle("vue-voyante", eveil && p === "voyante" && r === "voyante");
  document.body.classList.toggle("vue-sorciere", eveil && p === "sorciere" && r === "sorciere");
  for (const [k, ph] of [["cupidon", "cupidon"], ["salvateur", "voyante"], ["corbeau", "voyante"]]) document.body.classList.toggle("vue-" + k, eveil && p === ph && r === k);
  document.body.classList.toggle("vue-amour", eveil && p === "amoureux" && !!etat.moi.amoureux);
  document.body.classList.toggle("tire", f === "tir");
  $("viseur").hidden = f !== "tir";
  // La boule reste le temps de lire la vision, même si la nuit continue.
  $("boule").hidden = !(eveil && r === "voyante" && (p === "voyante" || nuit() && scene.temps < bouleJusqua));
  if (p === "voyante" && r === "voyante" && !etat.moi.a_vu) $("boule").replaceChildren();
  // La meute : la proie en tête est cerclée de griffes ; quand tous les loups sont d'accord, la meute hurle.
  const cle = p + (etat?.votes || []).map(v => v.j + v.c).join();
  if (cle === cleAmbiance) return;
  cleAmbiance = cle;
  if (p === "loups" && r === "loup") {
    const n = compte(), top = [...n.entries()].sort((a, b) => b[1].length - a[1].length)[0];
    for (const j of etat.joueurs) if (j.role !== "loup") mises.anneau(j.id, null);
    if (top) mises.anneau(top[0], 0x9a0c0c);
    const loups = etat.joueurs.filter(j => j.role === "loup" && j.vivant);
    if (top && top[1].length === loups.length && loups.length > 1) sons.jouer("hurlement", { vol: 0.8, vitesse: 1.05 });
  } else if (p === "departage") { for (const id of etat.ex_aequo || []) mises.anneau(id, 0xff2a14); }
  else if (p !== "jour" && p !== "verdict") for (const j of etat.joueurs) if (j.id !== accuse) mises.anneau(j.id, null);
}

// La partie commence : chacun découvre son rôle, une carte qui se retourne au centre de l'écran.
function devoiler() {
  const r = monRole();
  if (!r || !etat.moi.en_jeu) return;
  const n = el("div", { class: "devoile role-" + r }, el("div", { class: "carte-devoile" }, el("span", { class: "dos" }), el("span", { class: "face" },
    el("small", { text: "Tu es" }), dessin(r), el("strong", { text: ROLES[r].nom }), el("em", { text: ROLES[r].dit }))));
  $("effets").append(n);
  setTimeout(() => { if (r === "loup") sons.jouer("hurlement", { vol: 0.7, vitesse: 1.1 }); else cristal(0.7); }, 900);
  setTimeout(() => n.classList.add("part"), 4300); setTimeout(() => n.remove(), 5200);
}
const dessin = r => { const d = el("span", { class: "dessin" }); d.innerHTML = DESSINS[r] || ""; return d; };

const FINS = {
  village: ["Le jour se lève sur le village", "Le village a gagné", "Le village a eu la peau des loups."],
  loups: ["La dernière nuit", "Les loups ont gagné", "Les loups ont mangé le village."],
  amoureux: ["Seuls au monde", "Les amoureux ont gagné", "Il ne reste que les amoureux."],
  personne: ["Le feu s'éteint", "Tout le monde est mort", "Il n'y a plus personne au village."],
};
// Qui gagne : son camp, sauf des amoureux de camps opposés, qui ne gagnent qu'à deux.
function vainqueur(id) {
  const g = etat.gagnant, c = etat.couple || [], loup = x => parId(x)?.role === "loup";
  if (c.includes(id) && c.length === 2 && loup(c[0]) !== loup(c[1])) return g === "amoureux";
  return g === "loups" ? loup(id) : g === "village" && !loup(id);
}
// Fin de partie : feu de joie et étincelles d'or si le village gagne, lune de sang et yeux partout si les loups gagnent.
function finale() {
  const g = etat.gagnant, r = etat.moi.role, joue = etat.moi.en_jeu && r;
  if (!FINS[g]) return false;
  const gagne = joue && vainqueur(etat.moi.id), [petit, grand] = FINS[g];
  setTimeout(() => {
    if (!etat || etat.etat !== "fin") return;
    for (const j of etat.joueurs.filter(j => j.en_jeu && j.vivant)) {
      const bon = vainqueur(j.id);
      scene.animer(j.id, bon ? "Cheer" : "Death_B", { boucle: bon, fondu: 0.4 });
      if (!bon) scene.lueur(j.id, 0x6a0404, 0.4);
    }
    if (g === "village") { mises.feuDeJoie(); bruit("victoireVillage"); }
    else if (g === "amoureux") { mises.pluieDeCoeurs(); cristal(0.8); bruit("victoireVillage"); }
    else if (g === "personne") { scene.feu(0.15, 0, 1); bruit("nuitTombe"); setTimeout(() => scene.feu(1, 0, 3), 8000); }
    else { mises.nuitDesLoups(); bruit("victoireLoups"); }
    const n = el("div", { class: "finale " + g + (joue ? gagne ? " gagne" : " perdu" : "") },
      el("small", { text: petit }),
      el("strong", { text: grand }),
      joue && g !== "personne" ? el("em", { text: gagne ? "Victoire." : "Défaite." }) : null);
    $("effets").append(n);
    setTimeout(() => n.classList.add("part"), 7400); setTimeout(() => { n.remove(); finPanneau = 0; if (etat) panneauSalle(); }, 8400);
  }, enEnvol.size ? 2600 : 600);
  return true;
}

// La voix du maire compte double au vote du jour.
// Celles du corbeau aussi : il compte comme un votant de plus, contre sa cible.
const CORBEAU = "corbeau";
const double = v => v === CORBEAU || v === etat.maire && ["jour", "departage", "verdict"].includes(etat.phase);
const points = voix => voix.reduce((n, v) => n + (double(v) ? 2 : 1), 0);
// Votes reçus par joueur : le jour pour tous, la nuit des loups pour la meute.
function compte() {
  const n = new Map();
  for (const v of etat.votes || []) { if (!n.has(v.c)) n.set(v.c, []); n.get(v.c).push(v.j); }
  if (etat.corbeau && ["jour", "departage", "verdict"].includes(etat.phase) && parId(etat.corbeau)?.vivant) n.set(etat.corbeau, [CORBEAU, ...(n.get(etat.corbeau) || [])]);
  return n;
}

// ---------- Étiquettes au-dessus des têtes ----------

const plaques = new Map();
function etiquettes(liste) {
  const f = enJeu() ? aFaire() : null, garde = new Set(), n = enJeu() ? compte() : new Map(), mien = (etat.votes || []).find(v => v.j === etat.moi.id)?.c;
  for (const j of liste) {
    if (j.id === etat.moi.id && etat.etat === "jeu" && !bulles.some(b => b.id === j.id)) continue;
    garde.add(j.id);
    let p = plaques.get(j.id);
    if (!p) { p = el("div", { class: "plaque" }); p.style.opacity = 0; plaques.set(j.id, p); $("plaques").append(p); }
    const b = bulles.find(x => x.id === j.id), voix = n.get(j.id) || [], loup = j.role === "loup" && j.vivant && etat.etat === "jeu";
    const cle = [j.pseudo, b?.texte, j.sorti, j.en_ligne, j.role, voix.join(), etat.maire === j.id, etat.maire, mien === j.id, loup, etat.phase, etat.moi.victime === j.id, etat.moi.amoureux?.id === j.id, premier, etat.moi.interdit, f, etape, tuer, envoi, peutChoisir(j.id)].join("|");
    if (p.dataset.cle === cle) continue;
    p.dataset.cle = cle;
    p.className = "plaque" + (j.sorti ? " sorti" : "") + (j.en_ligne ? "" : " absent") + (loup ? " loup" : "") + (mien === j.id ? " mon-vote" : "") + (etat.maire === j.id && j.vivant && etat.etat !== "attente" ? " maire" : "");
    p.replaceChildren(...[
      b ? el("div", { class: "bulle " + b.genre, text: b.texte }) : null,
      voix.length ? el("div", { class: "voix" + (etat.phase === "loups" ? " meute" : etat.phase === "election" ? " or" : "") }, el("b", { text: points(voix) }), " ", voix.map(v => (v === CORBEAU ? "Le corbeau" : pseudo(v)) + (double(v) ? " ×2" : "")).join(", ")) : null,
      j.id === etat.moi.id && etat.etat === "jeu" ? null : el("div", { class: "nom", text: j.pseudo }),
      etat.maire === j.id && j.vivant && etat.etat === "jeu" ? el("div", { class: "role echarpe", text: "Maire" }) : null,
      j.role && j.id !== etat.moi.id && etat.etat !== "attente" ? el("div", { class: "role " + j.role, text: (j.sorti ? "Mort, " + ROLES[j.role].nom.toLowerCase() : ROLES[j.role].nom) }) : null,
      j.id === etat.moi.amoureux?.id && etat.etat === "jeu" ? el("div", { class: "role amour", text: "Ton amour" }) : null,
      j.id === etat.moi.victime ? el("div", { class: "role loup", text: "Proie des loups" }) : null,
      boutonChoix(f, j.id, mien === j.id),
    ].filter(Boolean));
    p.large = p.offsetWidth / 2 + 8; p.haut = p.offsetHeight;
  }
  for (const [id, p] of plaques) if (!garde.has(id)) { p.remove(); plaques.delete(id); }
}
// Le verbe de l'action, écrit sous le nom : un bouton, un clic, c'est fait.
const VERBES = { cupidon: "Lier", salvateur: "Protéger", corbeau: "Accuser", voyante: "Voir son rôle", loup: "Dévorer", sorciere: "Empoisonner", vote: "Voter contre", elire: "Élire", departage: "Condamner", passer: "Donner l'écharpe", tir: "Tirer" };
const PRIS = { cupidon: "Touché", loup: "Ta proie", vote: "Retirer mon vote", elire: "Ton choix" };
function boutonChoix(f, id, mien) {
  if (!f || !peutChoisir(id) || f === "sorciere" && etape !== "cible") return null;
  const pris = (f === "cupidon" ? premier === id : mien) && PRIS[f];
  return el("button", { type: "button", class: "choix " + f + (pris ? " pris" : ""), disabled: !!envoi || pris && !["vote", "cupidon"].includes(f), text: envoi === id ? "Envoi…" : pris || VERBES[f], onclick: () => cliquer(id) });
}
function bulle(id, texte, duree, genre) { bulles = bulles.filter(b => b.id !== id); bulles.push({ id, texte, genre, fin: scene.temps + duree }); etiquettes(assis()); }

let tension = 0;
const DUREES = { cupidon: 40, amoureux: 10, voyante: 30, sorciere: 30, aube: 8, chasseur: 30, verdict: 8, election: 60, departage: 15, passation: 20 };
// Le viseur du chasseur suit la souris (ou le doigt), en tanguant un peu.
const visee = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener("pointermove", e => { visee.x = e.clientX; visee.y = e.clientY; }, { passive: true });
addEventListener("pointerdown", e => { visee.x = e.clientX; visee.y = e.clientY; }, { passive: true });
scene.chaqueImage(t => {
  sons.ecouter(scene.camera);
  mises.tic(t);
  if (!$("viseur").hidden) {
    const v = $("viseur"), dx = Math.sin(t * 1.3) * 7 + Math.sin(t * 3.1) * 2, dy = Math.cos(t * 1.1) * 5 + Math.sin(t * 2.3) * 2;
    v.style.setProperty("--x", (visee.x + dx).toFixed(1) + "px"); v.style.setProperty("--y", (visee.y + dy).toFixed(1) + "px");
    v.classList.toggle("urgent", etat?.echeance && etat.echeance - (Date.now() + decalage) < 8000);
  }
  frayeurs.orage(etat?.code || "locost", Date.now() + decalage);
  const n = bulles.length;
  bulles = bulles.filter(b => b.fin > t);
  if (n !== bulles.length && etat) etiquettes(assis());
  for (const [id, p] of plaques) {
    const e = scene.ecran(id, etat && parId(id)?.revele && enJeu() ? 1.9 : undefined);
    if (!e || !e.devant && !e.moi || e.x < -15 || e.x > innerWidth + 15) { p.style.opacity = 0; continue; }
    p.style.opacity = "";
    const x = Math.max(p.large, Math.min(innerWidth - p.large, e.x)), y = Math.max(120, Math.abs(x - innerWidth / 2) < basRappel.large + p.large ? basRappel.y + p.haut : 0, e.y);
    p.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }
  if (etat?.etat !== "jeu") $("chrono").hidden = true;
  else {
    const m = Date.now() + decalage, total = (DUREES[etat.phase] ?? (etat.phase === "jour" ? etat.reglages.jour : etat.reglages.nuit)) * 1000;
    const montre = etat.echeance && !["aube", "verdict"].includes(etat.phase);
    if (montre) {
      const r = Math.max(0, etat.echeance - m), k = Math.min(1, r / total);
      $("meche").style.transform = `scaleX(${k})`; $("secondes").textContent = Math.ceil(Math.min(r, total) / 1000);
      $("chrono").classList.toggle("urgent", r < 10000);
      const sec = Math.ceil(r / 1000);
      if (etat.phase === "jour" && r < 10000 && r > 0 && sec !== tension) { tension = sec; battement(0.35 + (10 - sec) * 0.05); }
    }
    $("chrono").hidden = !montre;
    // Les frayeurs de la forêt, le jour seulement : la nuit est déjà assez longue.
    if (etat.phase === "jour") { const tous = etat.joueurs.filter(j => j.en_jeu).length; frayeurs.suivre(etat.code, m, etat.manche, tous > 3 ? Math.min(1, (tous - vivants().length) / (tous - 3)) : 0); }
  }
});

// ---------- Bandeau, carte, fiche ----------

function bandeau() {
  const b = $("annonce"), r = $("rappel");
  if (!enJeu()) { r.replaceChildren(); return b.replaceChildren(); }
  const f = aFaire(), p = etat.phase, vote = (etat.votes || []).find(v => v.j === etat.moi.id), vu = (etat.moi.visions || []).find(v => v.nuit === etat.nuit);
  r.replaceChildren();
  if (!etat.moi.en_jeu) b.replaceChildren("Tu joues à la prochaine partie.");
  else if (p === "cupidon") b.replaceChildren(f ? el("strong", { text: premier ? "Choisis qui " + (premier === etat.moi.id ? "tu aimes" : "aime " + pseudo(premier)) + "." : "Choisis deux amoureux." }) : etat.moi.couple ? couple(etat.moi.couple) : "Cupidon bande son arc.");
  else if (p === "amoureux") b.replaceChildren(etat.moi.amoureux ? el("strong", { text: "Tu aimes " + pseudo(etat.moi.amoureux.id) + "." }) : "Les amoureux se découvrent.");
  else if (p === "voyante" && monRole() !== "voyante") {
    const m = etat.moi, qui = VEILLE.filter(k => !etat.compo || etat.compo.includes(k) && !etat.joueurs.some(j => !j.vivant && j.role === k)).map(k => k === "voyante" ? "la voyante" : "le " + k);
    b.replaceChildren(f === "salvateur" ? el("strong", { text: "Choisis qui tu protèges cette nuit." }) : f === "corbeau" ? el("strong", { text: "Choisis qui tu accuses." })
      : m.vivant && m.protege ? el("strong", { text: m.protege === m.id ? "Tu te protèges cette nuit." : "Tu protèges " + pseudo(m.protege) + " cette nuit." })
      : m.vivant && m.marque ? el("strong", { text: m.marque.id ? "À l'aube, le corbeau se posera sur " + pseudo(m.marque.id) + "." : "Tu n'accuses personne." })
      : majuscule((qui.length ? qui : ["la voyante"]).join(", ").replace(/, ([^,]*)$/, " et $1")) + (qui.length > 1 ? " ouvrent les yeux." : " ouvre les yeux."));
    if (f === "salvateur" && m.interdit && parId(m.interdit)?.vivant) r.replaceChildren(el("span", { class: "rappel", text: (m.interdit === m.id ? "Tu t'es protégé" : "Tu as protégé " + pseudo(m.interdit)) + " la nuit dernière : choisis quelqu'un d'autre." }));
    if (f === "corbeau") r.replaceChildren(el("span", { class: "rappel", text: "Deux voix de plus contre cette personne demain." }));
  }
  else if (p === "voyante") remplir(b, "Nuit " + etat.nuit + ". ", f ? el("strong", { text: "Choisis de qui tu veux voir le rôle." }) : vu ? [el("strong", { text: pseudo(vu.cible) }), " : ", el("b", { class: "role " + vu.role, text: ROLES[vu.role].nom + "." })] : "La voyante ouvre les yeux.");
  else if (p === "loups") {
    b.replaceChildren(f ? el("strong", { text: vote ? "Ta proie : " + pseudo(vote.c) + "." : "Choisis qui la meute dévore." }) : "Les loups-garous se réveillent.");
    const meute = etat.joueurs.filter(j => j.role === "loup" && j.vivant).length;
    if (f && meute > 1) { const pour = vote ? etat.votes.filter(v => v.c === vote.c).length : 0;
      r.replaceChildren(el("span", { class: "rappel", text: !vote ? "Mettez-vous d'accord sur la même personne." : pour === meute ? "Toute la meute est d'accord." : pour + " loup" + (pour > 1 ? "s" : "") + " sur " + meute + ". Tu peux encore changer." })); }
  }
  else if (p === "sorciere") b.replaceChildren(f ? el("strong", { text: "Sorcière, à toi de jouer." }) : "La sorcière se penche sur ses fioles.");
  else if (p === "aube") b.replaceChildren("Le jour se lève.");
  else if (p === "jour") {
    b.replaceChildren("Jour " + etat.nuit + ". ", f ? el("strong", { text: vote ? "Tu votes contre " + pseudo(vote.c) + "." : "Choisis contre qui tu votes." }) : etat.moi.vivant && moi().revele ? "Tu ne votes plus." : "Le village débat.");
    r.replaceChildren(el("span", { class: "rappel", text: (etat.votes || []).length + " vote" + ((etat.votes || []).length > 1 ? "s" : "") + " sur " + vivants().filter(j => !j.revele).length }));
  }
  else if (p === "election") {
    const el1 = f ? el("strong", { text: vote ? "Tu choisis " + pseudo(vote.c) + "." : "Choisis ton maire." }) : "Le village élit son maire.";
    b.replaceChildren(el1); r.replaceChildren(el("span", { class: "rappel", text: "Sa voix comptera double, et il tranchera les égalités." }));
  }
  else if (p === "departage") b.replaceChildren(f ? el("strong", { text: "Égalité. Choisis qui tu condamnes." }) : "Égalité. Le maire tranche.");
  else if (p === "passation") b.replaceChildren(f ? el("strong", { text: "Tu meurs. Choisis à qui tu donnes l'écharpe." }) : "Le maire est mort. Il choisit son successeur.");
  else if (p === "verdict") b.replaceChildren("Le village a voté.");
  else if (p === "chasseur") b.replaceChildren(f ? el("strong", { text: "Tu tombes. Choisis qui tu emportes." }) : "Le chasseur épaule son fusil.");
  if (!etat.moi.vivant && etat.moi.en_jeu && !f) r.replaceChildren(el("span", { class: "rappel", text: "Tu es mort. Les morts se taisent." }));
  // Tout le jour, on garde sous les yeux qui est mort cette nuit.
  if (["jour", "election", "departage"].includes(p)) {
    const m = etat.morts.filter(x => x.nuit === etat.nuit && deLaNuit(x, etat.morts));
    r.prepend(el("span", { class: "rappel deuil" }, m.length ? ["Mort cette nuit : ", m.map((x, i) => [i ? ", " : "", el("b", { text: x.j === etat.moi.id ? "toi" : pseudo(x.j) }), parId(x.j)?.role ? " (" + ROLES[parId(x.j).role].nom.toLowerCase() + ")" : ""])] : "Personne n'est mort cette nuit."));
    if (p !== "election" && etat.corbeau && parId(etat.corbeau)?.vivant) (r.lastElementChild || r).append(" · Le corbeau accuse ", el("b", { class: "role corbeau", text: etat.corbeau === etat.moi.id ? "toi" : pseudo(etat.corbeau) }), ".");
  }
}
const couple = c => el("strong", { text: c.map(id => id === etat.moi.id ? "toi" : pseudo(id)).join(" et ").replace(/^t/, "T") + (c.includes(etat.moi.id) ? ", c'est l'amour." : " s'aiment.") });
// Sous les textes du haut : les étiquettes des joueurs ne passent pas dessus.
const basRappel = { y: 0, large: 0 };
const remplir = (n, ...e) => n.replaceChildren(...e.flat());

// La liste des morts, toujours à l'écran : qui, quel rôle, de quoi. Repliée sur téléphone.
let cleRegistre = "";
function registre() {
  const z = $("morts"), m = enJeu() ? etat.morts : [], cle = m.map(x => x.i + (parId(x.j)?.role || "")).join();
  z.hidden = !m.length;
  if (cle === cleRegistre) return;
  cleRegistre = cle;
  const ouvert = z.querySelector("details")?.open ?? innerWidth > 760;
  z.replaceChildren(el("details", { open: ouvert }, el("summary", { text: m.length + (m.length > 1 ? " morts" : " mort") }),
    el("ul", {}, m.map(x => { const j = parId(x.j); return el("li", {}, el("span", { text: j?.pseudo || "?" }), j?.role ? el("b", { class: "role " + j.role, text: ROLES[j.role].nom }) : null, el("small", { text: majuscule(FACONS[x.cause] || "") })); })),
    etat.pouvoirs === false ? el("p", { class: "maudit", text: "Le village a tué l'ancien : plus aucun pouvoir." }) : null));
}

function carte() {
  const z = $("carte"), k = monRole(), montre = enJeu() && k && etat.moi.en_jeu;
  z.hidden = !montre;
  if (!montre) { carteCle = ""; return; }
  const visions = etat.moi.visions || [], pot = etat.moi.potions;
  const cle = [etat.manche, k, JSON.stringify(visions), JSON.stringify(pot), etat.moi.vivant, etat.maire === etat.moi.id, JSON.stringify([etat.moi.amoureux, etat.moi.couple, etat.moi.blesse, etat.pouvoirs, moi()?.revele]), etat.joueurs.filter(j => j.role === "loup").map(j => j.id).join()].join("|");
  if (cle === carteCle) return;
  if (!carteCle.startsWith(etat.manche + "|")) carteOuverte = true;
  carteCle = cle;
  const autres = k === "loup" ? etat.joueurs.filter(j => j.role === "loup" && j.id !== etat.moi.id) : [];
  const plus = k === "voyante" && visions.length ? visions.map(v => el("span", { class: "vision" }, pseudo(v.cible), " : ", el("b", { class: v.role, text: ROLES[v.role]?.nom || "?" })))
    : k === "sorciere" && pot ? [el("span", { class: "vision" }, "Vie : ", el("b", { text: pot.vie ? "pleine" : "bue" }), ", mort : ", el("b", { text: pot.mort ? "pleine" : "bue" }))]
    : k === "loup" && autres.length ? [el("span", { class: "vision" }, "La meute : ", el("b", { class: "loup", text: autres.map(j => j.pseudo).join(", ") }))]
    : k === "cupidon" && etat.moi.couple ? [el("span", { class: "vision" }, "Le couple : ", el("b", { text: etat.moi.couple.map(id => id === etat.moi.id ? "toi" : pseudo(id)).join(" et ") }))]
    : k === "ancien" && etat.moi.blesse ? [el("span", { class: "vision" }, "Déjà attaqué : ", el("b", { text: "la prochaine te tue" }))]
    : k === "idiot" && moi()?.revele ? [el("span", { class: "vision" }, el("b", { text: "Gracié. Tu ne votes plus." }))] : [];
  if (etat.pouvoirs === false && SPECIAUX[k] && k !== "ancien") plus.push(el("span", { class: "vision" }, el("b", { text: "Pouvoir perdu." })));
  if (etat.moi.amoureux) plus.push(el("span", { class: "vision" }, "Ton amour : ", el("b", { class: "amour", text: pseudo(etat.moi.amoureux.id) }), etat.moi.amoureux.oppose ? ", contre tous" : ""));
  const b = el("button", { type: "button", class: "carte role-" + k + (carteOuverte ? " ouverte" : ""), "aria-label": "Mon rôle, toucher pour le cacher", onclick: () => { carteOuverte = !carteOuverte; b.classList.toggle("ouverte", carteOuverte); } },
    el("span", { class: "dos" }), el("span", { class: "face" }, dessin(k), el("small", { text: (etat.moi.vivant ? "Ton rôle" : "Tu étais") + (etat.maire === etat.moi.id && etat.moi.vivant ? ", et maire" : "") }), el("strong", { text: ROLES[k].nom }), el("em", { text: ROLES[k].dit }), plus));
  z.replaceChildren(b);
}

// La sorcière : chaque bouton dit ce qu'il fait, et le fait au premier clic. Empoisonner demande une cible, puis une confirmation.
async function verser(sauve, cible, bouton) {
  if (envoi) return;
  const v = etat.moi.victime, dit = sauve ? (v === etat.moi.id ? "Ta potion t'a sauvé." : "Ta potion a sauvé " + pseudo(v) + ".") : "";
  envoi = "potion"; potion = dit;   // avant l'appel : l'aube arrive avec la réponse
  const ok = await agir("lg_sorciere", { p_sauver: sauve, p_tuer: cible }, bouton);
  envoi = null;
  if (ok) { if (sauve) bruit("potionVie"); if (cible) bruit("potionMort", { delai: sauve ? 0.8 : 0 }); } else potion = "";
}
// Sur téléphone on ne voit que deux ou trois joueurs à la fois : la liste de tous ceux qu'on peut choisir s'affiche en bas.
function listeCibles(z, f) {
  const mien = f === "cupidon" ? premier : (etat.votes || []).find(v => v.j === etat.moi.id)?.c, petit = innerWidth <= 760;
  // Sur ordinateur, seulement ce qu'on ne peut pas cliquer dans la scène : soi-même, ou personne.
  const qui = f ? etat.joueurs.filter(j => peutChoisir(j.id) && (petit || j.id === etat.moi.id)) : [], personne = f === "corbeau";
  const nom = j => j.id !== etat.moi.id ? j.pseudo : f === "salvateur" ? "Me protéger" : f === "cupidon" ? (petit ? "Moi" : j.id === premier ? "Touché" : "Me lier, moi") : "Moi";
  const cle = "liste|" + [f, mien, envoi, petit, ...qui.map(j => j.id)].join("|");
  if (cle === cleFiche) return;
  cleFiche = cle;
  z.replaceChildren(...(qui.length || personne ? [el("div", { class: "fiche large" }, el("div", { class: "cibles" }, qui.map(j => el("button", { type: "button", class: "choix " + f + (j.id === mien && PRIS[f] ? " pris" : ""), "aria-label": VERBES[f] + " : " + j.pseudo, disabled: !!envoi, text: nom(j), onclick: () => cliquer(j.id) })),
    personne ? el("button", { type: "button", class: "choix corbeau", disabled: !!envoi, text: "N'accuser personne", onclick: () => envoyer(null, f) }) : null))] : []));
}
function fiche() {
  const z = $("cible"), f = aFaire();
  document.body.classList.toggle("vise", f === "sorciere");
  if (f !== "sorciere") return listeCibles(z, f);
  const v = etat.moi.victime, pot = etat.moi.potions || {}, nomV = v === etat.moi.id ? "toi" : v && pseudo(v), cle = [etat.nuit, v, etape, tuer, pot.vie, pot.mort].join("|");
  if (cle === cleFiche) return;
  cleFiche = cle;
  const aller = (e, t = null) => { etape = e; tuer = t; fiche(); etiquettes(assis()); };
  const flacon = () => el("span", { class: "flacon" }, el("i", { class: "liquide" }), el("i", { class: "bulle-a" }), el("i", { class: "bulle-b" }));
  const bouton = (genre, titre, detail, action, possible = true) => el("button", { type: "button", class: "acte " + genre + (possible ? "" : " vide"), disabled: !possible, onclick: action },
    genre === "vie" || genre === "mort" ? flacon() : null, el("span", {}, el("strong", { text: titre }), detail ? el("small", { text: detail }) : null));
  const sauver = v === etat.moi.id ? "Me sauver" : "Sauver " + nomV;
  let titre, actes;
  if (etape === "cible") {
    titre = ["Qui veux-tu empoisonner ?"];
    actes = [el("div", { class: "cibles" }, etat.joueurs.filter(j => peutChoisir(j.id)).map(j => el("button", { type: "button", class: "choix sorciere", text: j.pseudo, onclick: () => cliquer(j.id) }))), bouton("retour", "Retour", null, () => aller("choix"))];
  } else if (etape === "confirmer" && tuer) {
    const t = pseudo(tuer);
    titre = ["Empoisonner ", el("b", { text: t }), " ?"];
    actes = [bouton("mort", "Oui, empoisonner " + t, v && pot.vie ? nomV === "toi" ? "Et tu meurs, dévoré par les loups" : "Et laisser mourir " + nomV : null, e => verser(false, tuer, e.currentTarget)),
      v && pot.vie ? bouton("vie", "Empoisonner " + t + " et " + (nomV === "toi" ? "me sauver" : "sauver " + nomV), "Tes deux potions d'un coup", e => verser(true, tuer, e.currentTarget)) : null,
      bouton("retour", "Retour", null, () => aller("choix"))];
  } else {
    titre = v === etat.moi.id ? ["Les loups ", el("b", { text: "t'attaquent" }), " cette nuit."] : v ? ["Les loups attaquent ", el("b", { text: nomV }), " cette nuit."] : ["Les loups n'ont attaqué personne."];
    actes = [bouton("vie", !pot.vie ? "Potion de vie" : v ? sauver : "Personne à sauver", !pot.vie ? "Déjà utilisée" : v ? "Une seule fois dans la partie" : null, e => verser(true, null, e.currentTarget), pot.vie && !!v),
      bouton("mort", pot.mort ? "Empoisonner quelqu'un" : "Potion de mort", pot.mort ? "Une seule fois dans la partie" : "Déjà utilisée", () => { sons.jouer("bulle2", { vol: 0.6, vitesse: 0.7 }); aller("cible"); }, pot.mort),
      bouton("passer", "Ne rien faire", v ? nomV === "toi" ? "Tu mourras à l'aube" : nomV + " mourra à l'aube" : null, e => verser(false, null, e.currentTarget))];
  }
  z.replaceChildren(el("div", { class: "fiche large sorciere" }, el("p", { class: "enonce" }, titre), el("div", { class: "actes" }, actes)));
}

// Cliquer sur quelqu'un : sonder, dévorer, empoisonner, voter, tirer.
function peutChoisir(id) {
  const f = etat && aFaire(), j = f && parId(id);
  if (!j || !j.en_jeu || !j.vivant) return false;
  if (f === "cupidon") return true;
  if (f === "salvateur") return id !== etat.moi.interdit;
  if (id === etat.moi.id || j.revele && ["vote", "elire", "departage", "passer", "corbeau"].includes(f)) return false;
  if (f === "loup") return j.role !== "loup";
  if (f === "departage") return (etat.ex_aequo || []).includes(id);
  if (f === "sorciere") return !!etat.moi.potions?.mort && id !== etat.moi.victime;
  return true;
}
scene.peutCliquer(peutChoisir);
// Un choix à la fois : pendant l'envoi, le bouton le dit et les autres attendent.
async function cliquer(id) {
  if (envoi || !peutChoisir(id)) return;
  const f = aFaire();
  if (f === "sorciere") { tuer = id; etape = "confirmer"; sons.jouer("bulle2", { vol: 0.7, vitesse: 0.6 }); fiche(); etiquettes(assis()); return; }
  const retire = f === "vote" && (etat.votes || []).some(v => v.j === etat.moi.id && v.c === id);
  if (retire && Date.now() - dernierGeste < 1200) return;   // double clic : on ne retire pas le vote qu'on vient de poser
  // Cupidon : un premier clic touche quelqu'un (un second l'annule), le clic suivant envoie le couple.
  if (f === "cupidon" && (!premier || premier === id)) { premier = premier ? null : id; if (premier) { arc(); mises.fleche(etat.moi.id, id); } etiquettes(assis()); fiche(); bandeau(); return; }
  await envoyer(id, f, retire);
}
async function envoyer(id, f, retire = false) {
  if (envoi) return;
  envoi = id || "personne"; $("signal").classList.remove("vu"); etiquettes(assis()); fiche();
  try { await choisir(f, id, retire); } finally { envoi = null; dernierGeste = Date.now(); if (etat) { etiquettes(assis()); fiche(); } }
}
async function choisir(f, id, retire) {
  if (f === "voyante") {
    const r = await agir("lg_voir", { p_cible: id });
    if (typeof r === "string") {
      bulle(id, ROLES[r].nom, 7, "vision " + r); cristal(); bruit("voyanteVision");
      mises.anneau(id, 0xa070ff); setTimeout(() => mises.anneau(id, null), 6500);
      const b = $("boule"); b.dataset.role = r; b.replaceChildren(el("span", { text: ROLES[r].nom }));
      b.classList.remove("revele"); void b.offsetWidth; b.classList.add("revele");
      bouleJusqua = scene.temps + 6; setTimeout(() => etat && ambiance(), 6100);
    }
  }
  else if (f === "cupidon") { arc(); mises.fleche(etat.moi.id, id); const a = premier; if (!await agir("lg_cupidon", { p_a: a, p_b: id })) premier = null; }
  else if (f === "salvateur") { if (await agir("lg_proteger", { p_cible: id })) egide(); }
  else if (f === "corbeau") { if (await agir("lg_marquer", { p_cible: id }) && id) bruit("corbeauMarque"); }
  else if (f === "loup") { bruit("loupChoisit"); await agir("lg_loup", { p_cible: id }); }
  else if (f === "elire") await agir("lg_elire", { p_cible: id });
  else if (f === "departage" || f === "passer") await agir("lg_maire", { p_cible: id });
  else if (f === "vote") await agir("lg_voter", { p_cible: retire ? null : id });
  else if (f === "tir") { bruit("chasseurTir"); effet("detonation", 700); scene.secouer(1.2); await agir("lg_tirer", { p_cible: id }); }
}
scene.surClic(cliquer);

// ---------- Le chat de la meute ----------

function meute() {
  const z = $("meute"), loup = enJeu() && monRole() === "loup" && etat.moi.en_jeu;
  z.hidden = !loup;
  if (!loup) { cleMeute = ""; return; }
  const msgs = etat.messages || [], peut = nuit() && etat.moi.vivant, cle = msgs.map(m => m.i).join() + peut;
  if (cle === cleMeute) return;
  const dernier = msgs.at(-1);
  if (dernier && meute.vu != null && dernier.i > meute.vu && dernier.j !== etat.moi.id) sons.jouer("souffle", { vol: 0.25, vitesse: 2 });
  meute.vu = dernier?.i ?? 0; cleMeute = cle;
  const champ = z.querySelector("input"), gardeTexte = champ?.value || "", focus = document.activeElement === champ;
  const liste = el("ul", {}, msgs.map(m => el("li", { class: m.j === etat.moi.id ? "moi" : "" }, el("b", { text: pseudo(m.j) }), " ", m.t)));
  const form = peut ? el("form", { onsubmit: async e => { e.preventDefault(); const c = e.currentTarget.querySelector("input"), t = c.value.trim(); if (!t) return; c.value = ""; if (!await agir("lg_dire", { p_texte: t })) c.value = t; } },
    el("input", { class: "champ", maxlength: 200, placeholder: "Murmurer à la meute", autocomplete: "off", spellcheck: "false", "aria-label": "Message à la meute", value: gardeTexte })) : el("p", { class: "attend", text: "La meute se tait le jour." });
  z.replaceChildren(el("h3", { text: "La meute" }), liste, form);
  liste.scrollTop = liste.scrollHeight;
  if (focus) z.querySelector("input")?.focus();
}

// ---------- Salle d'attente et fin de partie ----------

// Même calcul que lg_lancer : la composition annoncée est celle qui sera distribuée.
function composition(n, r) {
  let l = r.loups || (n <= 5 ? 1 : n <= 9 ? 2 : 3); l = Math.max(1, Math.min(l, Math.floor((n - 1) / 2)));
  const roles = Array(l).fill("loup");
  for (const [x, mini] of Object.entries(SPECIAUX)) if (r.roles.includes(x) && roles.length < n && n >= mini) roles.push(x);
  while (roles.length < n) roles.push("villageois");
  return roles;
}
function resume(roles) {
  const c = k => roles.filter(x => x === k).length, l = c("loup"), v = c("villageois");
  return [l + (l > 1 ? " loups" : " loup"), ...Object.keys(SPECIAUX).filter(c).map(k => ROLES[k].nom.toLowerCase()), v ? v + (v > 1 ? " villageois" : " villageois") : null].filter(Boolean).join(", ");
}

// Le récit de la partie, nuit après nuit, à partir des morts (leur vraie cause est connue à la fin).
const FACONS = { loups: "dévoré par les loups", nuit: "mort dans la nuit", sorciere: "empoisonné par la sorcière", vote: "brûlé sur le bûcher", chagrin: "mort de chagrin", chasseur: "abattu par le chasseur", parti: "a quitté le village" };
function recit() {
  const m = etat.morts || [];
  if (!m.length) return null;
  const lignes = m.map(x => { const jour = !deLaNuit(x, m); const j = parId(x.j);
    return el("li", { class: x.cause }, el("small", { text: (jour && x.cause !== "parti" ? "Jour " : "Nuit ") + x.nuit }), el("span", { text: (j?.pseudo || "?") + " " }), el("em", { text: FACONS[x.cause] || "" }), j?.role ? el("b", { class: "role " + j.role, text: " · " + ROLES[j.role].nom }) : null); });
  return el("details", { class: "archives recit", open: true }, el("summary", { text: "Le récit de la partie" }), el("ol", {}, lignes));
}

let aExclure = null;
function panneauSalle() {
  const z = $("panneau");
  if (enJeu() || etat.etat === "fin" && Date.now() < finPanneau) { clePanneau = ""; scene.decaler(0); return z.replaceChildren(); }
  scene.decaler(190);
  const m = moi(), cle = JSON.stringify([etat.etat, etat.manche, etat.reglages, etat.hote, etat.gagnant, aExclure, etat.joueurs.map(j => [j.id, j.score, j.parti, j.en_ligne, j.role, j.vivant])]);
  if (cle === clePanneau) return;
  clePanneau = cle; if (m) avatar = m.avatar;
  const hote = suisHote(), presents = etat.joueurs.filter(j => !j.parti), r = etat.reglages, fin = etat.etat === "fin";
  const regler = o => agir("lg_regler", { p_loups: r.loups, p_roles: r.roles, p_nuit: r.nuit, p_jour: r.jour, ...o });
  const choix = (nom, liste, val, f) => el("div", { class: "reglage" }, el("span", { text: nom }), el("div", { class: "segments" }, liste.map(([v, t]) => el("button", { type: "button", class: "segment" + (v === val ? " actif" : ""), "aria-pressed": String(v === val), text: t, onclick: () => v !== val && f(v) }))));
  const tete = j => el("li", { class: (j.en_ligne ? "" : "absent") + (fin && j.role ? " " + j.role : "") },
    el("span", { text: j.pseudo }), fin && j.role ? el("em", { class: "role " + j.role, text: ROLES[j.role].nom + (j.vivant ? "" : " †") }) : null,
    fin && etat.couple?.includes(j.id) ? el("em", { class: "role amour", text: "amoureux" }) : null,
    j.id === etat.hote ? el("i", { text: "hôte" }) : null, j.score ? el("b", { text: j.score }) : null,
    hote && j.id !== m?.id && !fin ? el("button", { type: "button", class: "chasser", "aria-label": "Exclure " + j.pseudo, text: j.id === aExclure ? "exclure ?" : "×", onclick: e => { if (aExclure === j.id) { aExclure = null; return agir("lg_exclure", { p_joueur: j.id }, e.currentTarget); } aExclure = j.id; panneauSalle(); clearTimeout(panneauSalle.x); panneauSalle.x = setTimeout(() => { aExclure = null; if (etat) panneauSalle(); }, 3000); } }) : null);
  const finBloc = fin ? el("div", { class: "fin" },
    el("h2", { text: FINS[etat.gagnant]?.[2] || "La partie s'arrête là." }),
    recit(),
    etat.messages?.length ? el("details", { class: "archives" }, el("summary", { text: "Ce que disait la meute" }), el("ul", {}, etat.messages.map(x => el("li", {}, el("b", { text: pseudo(x.j) }), " ", x.t)))) : null) : null;
  const n = presents.length, comp = composition(n, r);
  const h = z.querySelector(".corps")?.scrollTop || 0;
  z.replaceChildren(el("div", { class: "salle" }, el("div", { class: "corps" }, finBloc,
    el("div", { class: "invitation" }, el("div", {}, el("small", { text: "Village" }), el("strong", { text: etat.code })), el("button", { type: "button", class: "secondaire", text: "Copier le lien", onclick: async () => { try { await navigator.clipboard.writeText(lien(etat.code)); toast("Lien copié."); } catch { toast(lien(etat.code)); } } })),
    el("ul", { class: "presents" + (fin ? " roles" : "") }, (fin ? etat.joueurs.filter(j => j.en_jeu || !j.parti) : presents).map(tete)),
    !fin ? choixPerso(() => { clearTimeout(panneauSalle.t); panneauSalle.t = setTimeout(() => agir("lg_avatar", { p_avatar: avatar }), 250); }) : null,
    hote && !fin ? el("div", { class: "reglages" },
      choix("Loups", [[0, "Auto"], [1, "1"], [2, "2"], [3, "3"]], r.loups, v => regler({ p_loups: v })),
      el("div", { class: "reglage roles-choix" }, el("span", { text: "Rôles" }), el("div", { class: "segments paquets" }, Object.entries(SPECIAUX).map(([k, mini]) => { const on = r.roles.includes(k); return el("button", { type: "button", class: "segment" + (on ? " actif" : "") + (n < mini ? " tard" : ""), "aria-pressed": String(on), title: ROLES[k].dit, text: ROLES[k].nom.replace(" du village", "") + (n < mini && n >= 4 ? ` (dès ${mini})` : ""), onclick: () => regler({ p_roles: on ? r.roles.filter(x => x !== k) : [...r.roles, k] }) }); }))),
      choix("Maire", [[true, "Dès 6 joueurs"], [false, "Sans"]], r.maire !== false, v => agir("lg_regler_maire", { p_maire: v })),
      choix("Nuit", [[45, "45 s"], [60, "60 s"], [90, "90 s"]], r.nuit, v => regler({ p_nuit: v })),
      choix("Jour", [[120, "2 min"], [180, "3 min"], [300, "5 min"]], r.jour, v => regler({ p_jour: v })))
      : !hote && !fin ? el("p", { class: "attend" }, "On attend ", el("b", { text: pseudo(etat.hote) }), ".") : null,
    !fin && n >= 4 ? el("p", { class: "compo", text: n + " joueurs : " + resume(comp) + (n >= 6 && r.maire ? ", et un maire à élire." : ".") }) : null,
    TEST ? el("button", { type: "button", class: "lien", text: "Ouvrir un joueur de plus", onclick: () => open(lien(etat.code), "_blank", "noopener") }) : null),
    hote ? el("button", { type: "button", class: "principal lancer", disabled: n < 4, text: n < 4 ? "Il faut être quatre" : fin ? "Nouvelle partie" : "Distribuer les rôles", onclick: e => agir("lg_lancer", {}, e.currentTarget) }) : null,
    hote && fin ? el("button", { type: "button", class: "lien", text: "Changer les réglages", onclick: () => regler({}) }) : null));
  z.querySelector(".corps").scrollTop = h;
}

$("arreter").addEventListener("click", e => {
  const b = e.currentTarget;
  if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = "Vraiment ?"; setTimeout(() => { delete b.dataset.sur; b.textContent = "Arrêter"; }, 3000); return; }
  agir("lg_arreter", {}, b);
});
$("quitter").addEventListener("click", async e => {
  const b = e.currentTarget;
  if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = "Vraiment ?"; setTimeout(() => { delete b.dataset.sur; b.textContent = "Quitter"; }, 3000); return; }
  actif = false; try { await rpc("lg_quitter", { p_code: code, p_jeton: jeton }); } catch {}
  garder(code, null); location.href = BASE + (TEST ? "?test" : "");
});
addEventListener("keydown", e => { if (e.key === "Escape") { ouvrirSon(false); if (tuer) { tuer = null; fiche(); } } });

if (TEST) window.LG = { scene, sons, frayeurs, mises, bruit, effet, etat: () => etat, cliquer };
if (!sb) toast("Connexion à la base impossible. Recharge la page.");
if (code && jeton) demarrer(); else accueil();
