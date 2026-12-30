// Le loup-garou : réseau (fonctions lg_* de Supabase) et interface posée sur la scène du jeu des clans.
// Le site fait le meneur : toute la logique est dans la base, la page affiche l'état de lg_etat et envoie les choix.
import { creerScene, PERSOS, TEINTES } from "clans/scene";
import { creerSons } from "clans/sons";
import { creerFrayeurs } from "clans/frayeurs";

const cfg = window.TROLL_CONFIG || {};
const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
const $ = id => document.getElementById(id);
const NOMS = ["Le mage mort", "Le chevalier", "Le sorcier", "Le guerrier mort", "Le capuchon", "Le barbare", "Le rôdeur mort", "La voleuse", "Le squelette"];
const ROLES = {
  loup: { nom: "Loup-garou", un: "un loup-garou", dit: "Chaque nuit, la meute dévore quelqu'un. Le jour, fais l'innocent." },
  voyante: { nom: "Voyante", un: "la voyante", dit: "Chaque nuit, tu découvres le rôle d'un joueur." },
  sorciere: { nom: "Sorcière", un: "la sorcière", dit: "Une potion pour sauver la proie des loups, une pour tuer. Une fois chacune." },
  chasseur: { nom: "Chasseur", un: "le chasseur", dit: "Si tu meurs, tu emportes quelqu'un avec toi." },
  villageois: { nom: "Villageois", un: "un villageois", dit: "Démasque les loups. Vote bien." },
};
const NUIT = ["voyante", "loups", "sorciere"];
const ERREURS = {
  salle_inconnue: "Ce village n'existe pas, ou plus.", joueur_inconnu: "Ta place a disparu. Reviens t'asseoir.", exclu: "Tu n'es plus dans ce village.",
  pseudo_invalide: "Il faut un pseudo, 20 caractères au plus.", pseudo_pris: "Ce pseudo est déjà pris ici.", salle_pleine: "Le cercle est complet (10 joueurs).",
  pas_hote: "Seul l'hôte peut faire ça.", partie_en_cours: "Une partie est en cours.", pas_de_manche: "Aucune partie en cours.", pas_assez: "Il faut être au moins quatre.",
  trop_tard: "Trop tard.", pas_ton_role: "Ce n'est pas ton rôle.", mort: "Les morts ne votent pas.", cible_invalide: "Pas lui.", deja_fait: "Une vision par nuit.",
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
  if (p === "chasseur") return m.role === "chasseur" && !m.vivant && !m.a_tire ? "tir" : null;
  if (!m.vivant) return null;
  if (p === "voyante" && m.role === "voyante" && !m.a_vu) return "voyante";
  if (p === "loups" && m.role === "loup") return "loup";
  if (p === "sorciere" && m.role === "sorciere") return "sorciere";
  if (p === "jour") return "vote";
  return null;
}
// La nuit, seuls ceux dont c'est le tour ouvrent les yeux (et les morts, qui rôdent).
const eveille = () => !nuit() || !etat.moi.en_jeu || !etat.moi.vivant || (etat.phase === "loups" && monRole() === "loup") || (etat.phase === "voyante" && monRole() === "voyante") || (etat.phase === "sorciere" && monRole() === "sorciere");

function assis() {
  const enManche = etat.etat !== "attente";
  return etat.joueurs.filter(j => enManche ? j.en_jeu : !j.parti).map(j => ({ ...j, equipe: 1, sorti: enManche && !j.vivant, envol: enEnvol.has(j.id) }));
}

// ---------- Rendu ----------

const enEnvol = new Set();
let bulles = [], tuer = null, sauver = false, cleFiche = "", clePanneau = "", cleMeute = "", carteCle = "", carteOuverte = true, finSiege = 0, finPanneau = 0, phaseVue = "";

function rendre(avant) {
  $("jeu").hidden = false;
  document.body.dataset.ecran = etat.etat;
  const nouvelle = !avant || avant.manche !== etat.manche || avant.etat === "attente" && etat.etat === "jeu";
  if (etat.etat !== "jeu" && avant?.etat === "jeu") frayeurs.arreter();
  if (nouvelle) { bulles = []; enEnvol.clear(); finPanneau = 0; tuer = null; sauver = false; phaseVue = ""; }

  const morts = !avant || nouvelle ? [] : etat.morts.filter(m => !avant.morts.some(x => x.i === m.i));
  for (const m of morts) { const j = parId(m.j); if (j) partirEnCorbeaux(j); }
  if (etat.etat === "fin" && avant?.etat === "jeu" && enEnvol.size) { finPanneau = Date.now() + 6500; setTimeout(() => etat && panneauSalle(), 6600); }

  const liste = assis(), jeSuisAssis = liste.some(j => j.id === etat.moi.id);
  scene.placer(liste, jeSuisAssis ? etat.moi.id : liste[0]?.id);
  const mort = etat.etat !== "attente" && (!jeSuisAssis || !etat.moi.vivant);
  if (mort && avant && !nouvelle && jeSuisAssis && avant.moi.vivant) { finSiege = scene.temps + 4; setTimeout(() => { if (etat && etat.etat !== "attente" && !etat.moi.vivant) scene.vue("corbeau"); }, 4100); }
  else if (!mort || scene.temps > finSiege) scene.vue(mort ? "corbeau" : "siege");
  document.body.classList.toggle("fantome", mort && scene.temps > finSiege);

  changementDePhase(avant, morts);
  document.body.classList.toggle("dort", !eveille());
  document.body.classList.toggle("nuit", nuit());
  regards();
  etiquettes(liste);
  $("arreter").hidden = !(enJeu() && suisHote());
  bandeau(); carte(); fiche(); meute(); panneauSalle();
}

function partirEnCorbeaux(j) {
  j.envol = true; enEnvol.add(j.id);
  if (j.id !== etat.moi.id) scene.temoin(j.id, 5);
  const pos = scene.position(j.id)?.clone().setY(1.4);
  setTimeout(() => {
    scene.envoler(j.id); enEnvol.delete(j.id);
    const opt = { pos: j.id === etat?.moi.id ? undefined : pos };
    sons.jouer("choc", { vol: 0.9 }); sons.jouer("corbeaux", { ...opt, vol: 1.2 });
    for (let i = 0; i < 4; i++) { sons.jouer("ailes", { ...opt, vol: 0.8, delai: 0.2 + i * 0.55, vitesse: 1.3 + i * 0.15 }); sons.jouer(i % 2 ? "corbeau1" : "corbeau2", { ...opt, vol: 0.9, delai: 0.4 + i * 0.7, vitesse: 0.8 + i * 0.08 }); }
  }, 700);
}

function reveler(titre, ...lignes) {
  const n = el("div", { class: "revelation" }, el("span", { text: titre }), lignes.map(l => el("strong", {}, l)));
  $("revelations").replaceChildren(n);
  document.body.classList.add("revele"); clearTimeout(reveler.t);
  reveler.t = setTimeout(() => { n.remove(); document.body.classList.remove("revele"); }, 6500);
}
const mortDe = id => { const j = parId(id); return [j.pseudo, j.role ? el("em", { text: ", " + ROLES[j.role].un }) : null]; };

// Ce que tout le monde voit et entend quand la phase change.
function changementDePhase(avant, morts) {
  const cle = enJeu() ? etat.manche + ":" + etat.nuit + ":" + etat.phase : etat.etat;
  if (cle === phaseVue) { for (const m of morts.filter(m => m.cause === "parti")) toast(pseudo(m.j) + " a quitté le village."); return; }
  phaseVue = cle; tuer = null; sauver = false;
  if (!enJeu()) return;
  const p = etat.phase, nuitMorts = morts.filter(m => m.cause === "nuit");
  scene.feu(nuit() ? 0.38 : 1, 0, 2.5);
  sons.boucle("grillons", nuit() ? 1.6 : 1, 2);
  if (!avant) return;               // page rechargée : on ne rejoue pas ce qui est passé
  if (p === "voyante" || p === "loups" && avant?.phase !== "voyante") sons.jouer("souffle", { vol: 0.8, vitesse: 0.7 });
  if (p === "loups") { sons.jouer("hurlement", { pos: scene.lieu(), vol: 1.2, vitesse: 0.9, delai: 0.4 }); if (eveille() && etat.moi.vivant) scene.yeux(6, 6); }
  if (p === "aube") {
    if (nuitMorts.length) reveler(nuitMorts.length > 1 ? "Cette nuit, ils sont morts" : "Cette nuit, on a retrouvé", ...nuitMorts.map(m => mortDe(m.j)));
    else reveler("L'aube se lève", "Personne n'est mort cette nuit.");
  }
  if (p === "verdict") {
    sons.jouer("choc", { vol: 0.6, vitesse: 0.8 });
    if (etat.elu) reveler("Le village a tranché", mortDe(etat.elu)); else reveler("Égalité", "Personne ne meurt aujourd'hui.");
  }
  if (p === "chasseur") sons.jouer("coeur", { vol: 1 });
  const tirs = morts.filter(m => m.cause === "chasseur");
  if (tirs.length) { sons.jouer("tonnerre", { vol: 0.9, vitesse: 1.6 }); scene.secouer(0.7); reveler("Le chasseur a tiré", ...tirs.map(m => mortDe(m.j))); }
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
  const t = { voyante: "Qui veux-tu sonder ?", loup: "Choisissez votre proie", sorciere: "Tes potions", tir: "Emporte quelqu'un", vote: "Votez" }[f];
  if (!t) return;
  signaler(t, 5, true); sons.jouer("coeur", { vol: f === "vote" ? 0.6 : 1.1 });
}

// Tout le monde regarde la personne la plus visée, ou le feu.
function regards() {
  if (!enJeu() || etat.phase === "aube") { scene.regarder(null); scene.attention(null); return; }
  if (etat.phase === "verdict" && etat.elu) { scene.regarder(etat.elu); scene.attention(etat.elu); return; }
  const n = compte(), top = [...n.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  scene.regarder(top?.[0] || null); scene.attention(top?.[0] || null);
}
// Votes reçus par joueur : le jour pour tous, la nuit des loups pour la meute.
function compte() {
  const n = new Map();
  for (const v of etat.votes || []) { if (!n.has(v.c)) n.set(v.c, []); n.get(v.c).push(v.j); }
  return n;
}

// ---------- Étiquettes au-dessus des têtes ----------

const plaques = new Map();
function etiquettes(liste) {
  const garde = new Set(), n = enJeu() ? compte() : new Map(), mien = (etat.votes || []).find(v => v.j === etat.moi.id)?.c;
  for (const j of liste) {
    if (j.id === etat.moi.id && etat.etat === "jeu" && !bulles.some(b => b.id === j.id)) continue;
    garde.add(j.id);
    let p = plaques.get(j.id);
    if (!p) { p = el("div", { class: "plaque" }); p.style.opacity = 0; plaques.set(j.id, p); $("plaques").append(p); }
    const b = bulles.find(x => x.id === j.id), voix = n.get(j.id) || [], loup = j.role === "loup" && j.vivant && etat.etat === "jeu";
    const cle = [j.pseudo, b?.texte, j.sorti, j.en_ligne, j.role, voix.join(), mien === j.id, loup, etat.phase, etat.moi.victime === j.id].join("|");
    if (p.dataset.cle === cle) continue;
    p.dataset.cle = cle;
    p.className = "plaque" + (j.sorti ? " sorti" : "") + (j.en_ligne ? "" : " absent") + (loup ? " loup" : "") + (mien === j.id ? " mon-vote" : "");
    p.replaceChildren(...[
      b ? el("div", { class: "bulle " + b.genre, text: b.texte }) : null,
      voix.length ? el("div", { class: "voix" + (etat.phase === "loups" ? " meute" : "") }, el("b", { text: voix.length }), " ", voix.map(pseudo).join(", ")) : null,
      j.id === etat.moi.id && etat.etat === "jeu" ? null : el("div", { class: "nom", text: j.pseudo }),
      j.role && j.id !== etat.moi.id && etat.etat !== "attente" ? el("div", { class: "role " + j.role, text: ROLES[j.role].nom }) : null,
      j.id === etat.moi.victime ? el("div", { class: "role loup", text: "Proie des loups" }) : null,
    ].filter(Boolean));
    p.large = p.offsetWidth / 2 + 8;
  }
  for (const [id, p] of plaques) if (!garde.has(id)) { p.remove(); plaques.delete(id); }
}
function bulle(id, texte, duree, genre) { bulles = bulles.filter(b => b.id !== id); bulles.push({ id, texte, genre, fin: scene.temps + duree }); etiquettes(assis()); }

const DUREES = { voyante: 25, sorciere: 30, aube: 8, chasseur: 30, verdict: 8 };
scene.chaqueImage(t => {
  sons.ecouter(scene.camera);
  frayeurs.orage(etat?.code || "locost", Date.now() + decalage);
  const n = bulles.length;
  bulles = bulles.filter(b => b.fin > t);
  if (n !== bulles.length && etat) etiquettes(assis());
  for (const [id, p] of plaques) {
    const e = scene.ecran(id);
    if (!e || !e.devant && !e.moi || e.x < -15 || e.x > innerWidth + 15) { p.style.opacity = 0; continue; }
    p.style.opacity = "";
    const x = Math.max(p.large, Math.min(innerWidth - p.large, e.x)), y = Math.max(120, e.y);
    p.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }
  if (etat?.etat === "jeu") {
    const m = Date.now() + decalage, total = (DUREES[etat.phase] ?? (etat.phase === "jour" ? etat.reglages.jour : etat.reglages.nuit)) * 1000;
    const montre = etat.echeance && !["aube", "verdict"].includes(etat.phase);
    if (montre) {
      const r = Math.max(0, etat.echeance - m), k = Math.min(1, r / total);
      $("meche").style.transform = `scaleX(${k})`; $("secondes").textContent = Math.ceil(Math.min(r, total) / 1000);
      $("chrono").classList.toggle("urgent", r < 10000);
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
  const f = aFaire(), p = etat.phase, nb = vivants().length, vote = (etat.votes || []).find(v => v.j === etat.moi.id);
  r.replaceChildren();
  if (!etat.moi.en_jeu) b.replaceChildren("Tu joues à la prochaine partie.");
  else if (p === "voyante") b.replaceChildren("Nuit " + etat.nuit + ". ", f ? el("strong", { text: "Touche quelqu'un, tu verras son rôle." }) : "La voyante ouvre les yeux.");
  else if (p === "loups") b.replaceChildren(...(f ? [el("strong", { text: "La meute chasse." }), " Touchez votre proie, mettez-vous d'accord."] : ["Les loups-garous se réveillent."]));
  else if (p === "sorciere") b.replaceChildren(f ? el("strong", { text: "La sorcière se penche sur ses fioles." }) : "La sorcière se penche sur ses fioles.");
  else if (p === "aube") b.replaceChildren("Le jour se lève.");
  else if (p === "jour") {
    b.replaceChildren("Jour " + etat.nuit + ". ", f ? el("strong", { text: vote ? "Tu votes contre " + pseudo(vote.c) + "." : "Touche celui que tu accuses." }) : "Le village débat.");
    r.replaceChildren(el("span", { class: "rappel", text: (etat.votes || []).length + " vote" + ((etat.votes || []).length > 1 ? "s" : "") + " sur " + nb }));
  }
  else if (p === "verdict") b.replaceChildren("Le village a voté.");
  else if (p === "chasseur") b.replaceChildren(f ? el("strong", { text: "Tu tombes. Touche celui que tu emportes." }) : "Le chasseur épaule son fusil.");
  if (!etat.moi.vivant && etat.moi.en_jeu && p !== "chasseur") r.replaceChildren(el("span", { class: "rappel", text: "Tu es mort. Les morts se taisent." }));
}

function carte() {
  const z = $("carte"), k = monRole(), montre = enJeu() && k && etat.moi.en_jeu;
  z.hidden = !montre;
  if (!montre) { carteCle = ""; return; }
  const visions = etat.moi.visions || [], pot = etat.moi.potions;
  const cle = [etat.manche, k, JSON.stringify(visions), JSON.stringify(pot), etat.moi.vivant, etat.joueurs.filter(j => j.role === "loup").map(j => j.id).join()].join("|");
  if (cle === carteCle) return;
  if (!carteCle.startsWith(etat.manche + "|")) carteOuverte = true;
  carteCle = cle;
  const autres = k === "loup" ? etat.joueurs.filter(j => j.role === "loup" && j.id !== etat.moi.id) : [];
  const plus = k === "voyante" && visions.length ? visions.map(v => el("span", { class: "vision" }, pseudo(v.cible), " : ", el("b", { class: v.role, text: ROLES[v.role]?.nom || "?" })))
    : k === "sorciere" && pot ? [el("span", { class: "vision" }, "Vie : ", el("b", { text: pot.vie ? "pleine" : "bue" }), ", mort : ", el("b", { text: pot.mort ? "pleine" : "bue" }))]
    : k === "loup" && autres.length ? [el("span", { class: "vision" }, "La meute : ", el("b", { class: "loup", text: autres.map(j => j.pseudo).join(", ") }))] : [];
  const b = el("button", { type: "button", class: "carte role-" + k + (carteOuverte ? " ouverte" : ""), "aria-label": "Mon rôle, toucher pour le cacher", onclick: () => { carteOuverte = !carteOuverte; b.classList.toggle("ouverte", carteOuverte); } },
    el("span", { class: "dos" }), el("span", { class: "face" }, el("small", { text: etat.moi.vivant ? "Ton rôle" : "Tu étais" }), el("strong", { text: ROLES[k].nom }), el("em", { text: ROLES[k].dit }), plus));
  z.replaceChildren(b);
}

// La sorcière choisit au calme ; les autres actions se font en touchant un joueur.
function fiche() {
  const z = $("cible"), f = aFaire();
  if (f !== "sorciere") { cleFiche = ""; z.replaceChildren(); document.body.classList.remove("vise"); return; }
  const v = etat.moi.victime, pot = etat.moi.potions || {}, cle = [etat.nuit, v, sauver, tuer, pot.vie, pot.mort].join("|");
  if (cle === cleFiche) return;
  cleFiche = cle; document.body.classList.add("vise");
  z.replaceChildren(el("div", { class: "fiche large sorciere" },
    el("p", { class: "enonce" }, v ? ["Les loups ont choisi ", el("b", { text: pseudo(v) }), "."] : "Les loups n'ont choisi personne."),
    el("div", { class: "gestes" },
      v && pot.vie ? el("button", { type: "button", class: "geste" + (sauver ? " choisi" : ""), "aria-pressed": String(sauver), text: sauver ? "Sauvé" : "Le sauver", onclick: () => { sauver = !sauver; fiche(); } }) : null,
      pot.mort ? el("button", { type: "button", class: "geste" + (tuer ? " choisi" : ""), text: tuer ? "Empoisonner " + pseudo(tuer) : "Empoisonner…", onclick: () => { if (tuer) { tuer = null; fiche(); } else toast("Touche ta cible autour du feu."); } }) : null),
    el("div", { class: "gestes" }, el("button", { type: "button", class: "geste fort", text: sauver || tuer ? "Verser" : "Ne rien faire", onclick: e => agir("lg_sorciere", { p_sauver: sauver, p_tuer: tuer }, e.currentTarget) }))));
}

// Cliquer sur quelqu'un : sonder, dévorer, empoisonner, voter, tirer.
scene.peutCliquer(id => {
  const f = etat && aFaire(), j = f && parId(id);
  if (!j || !j.en_jeu || !j.vivant || id === etat.moi.id) return false;
  if (f === "loup") return j.role !== "loup";
  if (f === "sorciere") return !!etat.moi.potions?.mort && id !== etat.moi.victime;
  return true;
});
async function cliquer(id) {
  const f = aFaire();
  if (f === "voyante") {
    const r = await agir("lg_voir", { p_cible: id });
    if (typeof r === "string") { bulle(id, ROLES[r].nom, 6, "vision " + r); sons.jouer("souffle", { vol: 0.6, vitesse: 1.6 }); }
  }
  else if (f === "loup") agir("lg_loup", { p_cible: id });
  else if (f === "sorciere") { tuer = tuer === id ? null : id; fiche(); }
  else if (f === "vote") agir("lg_voter", { p_cible: (etat.votes || []).some(v => v.j === etat.moi.id && v.c === id) ? null : id });
  else if (f === "tir") { sons.jouer("tonnerre", { vol: 0.9, vitesse: 1.6 }); agir("lg_tirer", { p_cible: id }); }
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
  for (const x of ["voyante", "sorciere", "chasseur"]) if (r.roles.includes(x) && roles.length < n) roles.push(x);
  while (roles.length < n) roles.push("villageois");
  return roles;
}
function resume(roles) {
  const c = k => roles.filter(x => x === k).length, l = c("loup"), v = c("villageois");
  return [l + (l > 1 ? " loups" : " loup"), ...["voyante", "sorciere", "chasseur"].filter(c).map(k => ROLES[k].nom.toLowerCase()), v ? v + (v > 1 ? " villageois" : " villageois") : null].filter(Boolean).join(", ");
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
    j.id === etat.hote ? el("i", { text: "hôte" }) : null, j.score ? el("b", { text: j.score }) : null,
    hote && j.id !== m?.id && !fin ? el("button", { type: "button", class: "chasser", "aria-label": "Exclure " + j.pseudo, text: j.id === aExclure ? "exclure ?" : "×", onclick: e => { if (aExclure === j.id) { aExclure = null; return agir("lg_exclure", { p_joueur: j.id }, e.currentTarget); } aExclure = j.id; panneauSalle(); clearTimeout(panneauSalle.x); panneauSalle.x = setTimeout(() => { aExclure = null; if (etat) panneauSalle(); }, 3000); } }) : null);
  const finBloc = fin ? el("div", { class: "fin" },
    el("h2", { text: etat.gagnant === "loups" ? "Les loups ont mangé le village." : etat.gagnant === "village" ? "Le village a eu la peau des loups." : "La partie s'arrête là." }),
    etat.messages?.length ? el("details", { class: "archives" }, el("summary", { text: "Ce que disait la meute" }), el("ul", {}, etat.messages.map(x => el("li", {}, el("b", { text: pseudo(x.j) }), " ", x.t)))) : null) : null;
  const n = presents.length, comp = composition(n, r);
  const h = z.querySelector(".corps")?.scrollTop || 0;
  z.replaceChildren(el("div", { class: "salle" }, el("div", { class: "corps" }, finBloc,
    el("div", { class: "invitation" }, el("div", {}, el("small", { text: "Village" }), el("strong", { text: etat.code })), el("button", { type: "button", class: "secondaire", text: "Copier le lien", onclick: async () => { try { await navigator.clipboard.writeText(lien(etat.code)); toast("Lien copié."); } catch { toast(lien(etat.code)); } } })),
    el("ul", { class: "presents" + (fin ? " roles" : "") }, (fin ? etat.joueurs.filter(j => j.en_jeu || !j.parti) : presents).map(tete)),
    !fin ? choixPerso(() => { clearTimeout(panneauSalle.t); panneauSalle.t = setTimeout(() => agir("lg_avatar", { p_avatar: avatar }), 250); }) : null,
    hote && !fin ? el("div", { class: "reglages" },
      choix("Loups", [[0, "Auto"], [1, "1"], [2, "2"], [3, "3"]], r.loups, v => regler({ p_loups: v })),
      el("div", { class: "reglage" }, el("span", { text: "Rôles" }), el("div", { class: "segments" }, ["voyante", "sorciere", "chasseur"].map(k => { const on = r.roles.includes(k); return el("button", { type: "button", class: "segment" + (on ? " actif" : ""), "aria-pressed": String(on), text: ROLES[k].nom, onclick: () => regler({ p_roles: on ? r.roles.filter(x => x !== k) : [...r.roles, k] }) }); }))),
      choix("Nuit", [[45, "45 s"], [60, "60 s"], [90, "90 s"]], r.nuit, v => regler({ p_nuit: v })),
      choix("Jour", [[120, "2 min"], [180, "3 min"], [300, "5 min"]], r.jour, v => regler({ p_jour: v })))
      : !hote && !fin ? el("p", { class: "attend" }, "On attend ", el("b", { text: pseudo(etat.hote) }), ".") : null,
    !fin && n >= 4 ? el("p", { class: "compo", text: n + " joueurs : " + resume(comp) + "." }) : null,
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

if (TEST) window.LG = { scene, sons, frayeurs, etat: () => etat, cliquer };
if (!sb) toast("Connexion à la base impossible. Recharge la page.");
if (code && jeton) demarrer(); else accueil();
