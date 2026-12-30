// Le jeu des clans : réseau (fonctions cl_* de Supabase) et interface posée sur la scène 3D.
// Toute la logique est dans la base ; la page affiche l'état de cl_etat et envoie les actions.
import { creerScene, PERSOS, TEINTES } from "clans/scene";
import { creerSons } from "clans/sons";
import { creerFrayeurs } from "clans/frayeurs";

const cfg = window.TROLL_CONFIG || {};
const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
const $ = id => document.getElementById(id);
const COULEURS = ["", "#c9634a", "#8f9fd6", "#93a862", "#d2a24c", "#a77fb5"];
const EQUIPES = ["", "Renards", "Loups", "Cerfs", "Hiboux", "Vipères"];
const NOMS = ["Le mage mort", "Le chevalier", "Le sorcier", "Le guerrier mort", "Le capuchon", "Le barbare", "Le rôdeur mort", "La voleuse", "Le squelette"];
const PRENOMS = ["", "#e58a70", "#8fb4ec", "#aecb6e", "#e6bd5c", "#c79adb", "#6fcbbb", "#ec9dbb", "#cdb68f", "#86d3ea", "#b9b9cf"];
const PAQUETS = { facile: "Faciles", classique: "Classiques", deep: "Deep", meta: "Méta", trash: "Trash" };
const DIT = { oui: "Oui.", non: "Non.", bof: "Ça se discute…", faux: "Raté.", juste: "…", absent: "…" };
const ERREURS = {
  salle_inconnue: "Cette salle n'existe pas, ou plus.", joueur_inconnu: "Ta place a disparu. Reviens t'asseoir.", exclu: "Tu n'es plus dans cette salle.",
  pseudo_invalide: "Il faut un pseudo, 20 caractères au plus.", pseudo_pris: "Ce pseudo est déjà pris ici.", salle_pleine: "Le cercle est complet (10 joueurs).",
  pas_hote: "Seul l'hôte peut faire ça.", partie_en_cours: "Une manche est en cours.", pas_de_manche: "Aucune manche en cours.", pas_assez: "Il faut au moins deux camps.",
  aucune_carte: "Choisis au moins un paquet de cartes.", pas_ton_tour: "Trop tard, ce n'est plus ton tour.", texte_invalide: "Trop long, ou vide.", pas_soi: "Pas ton propre camp.",
  cible_invalide: "Ce joueur n'est plus là.", pas_a_toi: "Trop tard.", plus_de_changement: "Trois cartes changées, ça suffit.", deja_interroge: "Trop tard, on t'a déjà interrogé.", pas_mort: "Il faut être mort pour ça.", plus_de_frayeurs: "Plus de frayeurs pour cette manche.", deja_hante: "On vient de le hanter, laisse-lui le temps de respirer.",
  cloche_prise: "La cloche vient de sonner, attends un peu.", deja_sonne: "Tu as déjà sonné. Attends le prochain tour de feu.",
  trop_de_salles: "Trop de salles en ce moment, réessaie plus tard.",
};

// ---------- Outils ----------

// Les textes des joueurs passent toujours par des nœuds texte.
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
let minToast = 0;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("vu"); clearTimeout(minToast); minToast = setTimeout(() => t.classList.remove("vu"), 3200); }
async function rpc(nom, args) {
  if (!sb) throw new Error("Connexion à la base impossible.");
  const { data, error } = await sb.rpc(nom, args);
  if (error) { const m = (error.message || "").trim(), e = new Error(ERREURS[m] || "Connexion perdue, réessaie."); e.code = m; throw e; }
  return data;
}
const params = new URLSearchParams(location.search), TEST = params.has("test"), BASE = "/clans/";
const stock = TEST ? sessionStorage : localStorage;
const lire = (k, d) => { try { return stock.getItem(k) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { stock.setItem(k, v); } catch {} };
const jetons = () => { try { return JSON.parse(lire("cl-jetons", "{}")) || {}; } catch { return {}; } };
const garder = (c, j) => { const t = jetons(); if (j) t[c] = j; else delete t[c]; ecrire("cl-jetons", JSON.stringify(t)); };
const nettoyer = s => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
const lien = c => `${location.origin}${BASE}?s=${c}${TEST ? "&test" : ""}`;
const beauPseudo = p => p.replace(/ †\d*$/, "");

let code = nettoyer(params.get("s")), jeton = code ? jetons()[code] : null;
let avatar = Number(lire("cl-perso", Math.floor(Math.random() * PERSOS.length))) % (PERSOS.length * TEINTES.length) || 0;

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
$("charge").classList.add("fini");
setTimeout(() => $("charge").remove(), 1600);

const boutonSon = $("son");
const curseurSon = $("volume");
const majSon = () => { boutonSon.textContent = sons.volume ? "Son" : "Son coupé"; curseurSon.style.setProperty("--v", curseurSon.value + "%"); };
curseurSon.value = Math.round(sons.volume * 100);
curseurSon.addEventListener("input", () => { sons.regler(curseurSon.value / 100); majSon(); });
const ouvrirSon = o => { $("reglage-son").hidden = !o; boutonSon.setAttribute("aria-expanded", String(o)); };
boutonSon.addEventListener("click", () => ouvrirSon($("reglage-son").hidden));
addEventListener("pointerdown", e => { if (!e.target.closest(".son")) ouvrirSon(false); });
majSon();

// Plein écran : absent sur iPhone, où le navigateur ne le permet pas pour une page.
const boutonPlein = $("plein");
boutonPlein.hidden = !document.fullscreenEnabled;
const basculerPlein = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast("Plein écran refusé par le navigateur."));
boutonPlein.addEventListener("click", basculerPlein);
document.addEventListener("fullscreenchange", () => { boutonPlein.textContent = document.fullscreenElement ? "Réduire" : "Plein écran"; });

// Taper dans le feu : la gerbe part tout de suite ici ; le nombre de coups part à la base, regroupé, et les autres le voient.
let coups = 0, envoiFeu = 0, dernierCoup = 0;
scene.surFeu(() => {
  const m = performance.now(); if (m - dernierCoup < 110) return;
  dernierCoup = m; scene.gerbe(); sons.crepiter();
  if (!actif) return;
  coups++; envoiFeu ||= setTimeout(() => { const n = coups; coups = 0; envoiFeu = 0; rpc("cl_braises", { p_code: code, p_jeton: jeton, p_n: n }).catch(() => {}); }, 700);
});
function feuDesAutres(avant) {
  for (const j of etat.joueurs) {
    const n = j.braises - (avant.joueurs.find(x => x.id === j.id)?.braises ?? j.braises);
    if (j.id !== etat.moi.id) for (let i = 0; i < Math.min(n, 6); i++) scene.lancer(j.id, i * 0.16, () => sons.crepiter(0.7));
  }
}

// Le décor qui réagit : même principe. L'animation part ici sans attendre ; la base garde les derniers gestes et les autres les rejouent.
scene.decor.surBleu(() => { scene.flammesBleues(8); sons.jouer("souffle", { vol: 1 }); sons.jouer("choc", { vol: 0.45, delai: 0.15 }); });
function reagir(objet, x) {
  if (objet === "lune") {
    if (!scene.lune(13)) return false;
    sons.jouer("hurlement", { pos: scene.posLune.clone().multiplyScalar(0.3), vol: 1.3, vitesse: 0.8 }); sons.jouer("choc", { vol: 0.35, vitesse: 0.6 }); setTimeout(() => scene.yeux(8, 9), 1500);
    return true;
  }
  if (!scene.decor.jouer(objet, x)) return false;
  const pos = scene.decor.position(objet, x);
  if (objet === "crane") sons.claquer(pos);
  else if (objet === "tombe") { sons.jouer("craquement", { pos, vol: 1, vitesse: 0.7 }); sons.claquer(pos, 3, 0.12, 0.4); }
  else if (objet === "bougie") sons.jouer("souffle", { pos, vol: 0.5, vitesse: 1.9 });
  else { sons.jouer("craquement", { pos, vol: 0.8, vitesse: 1.2 }); sons.jouer("ailes", { pos, vol: 1.1, delai: 0.15 }); sons.jouer(Math.random() < 0.5 ? "corbeau1" : "corbeau2", { pos, vol: 0.9, delai: 0.4 }); }
  return true;
}
scene.surDecor((objet, x) => {
  if (objet === "cloche") return sonner();
  if (objet === "tombe") x += 100 * Math.floor(Math.random() * scene.decor.NB_GESTES);
  if (reagir(objet, x) && actif) rpc("cl_decor", { p_code: code, p_jeton: jeton, p_objet: objet, p_x: x }).catch(() => {});
});
function decorDesAutres(avant) {
  const vu = Math.max(0, ...(avant.decor || []).map(d => d.i));
  for (const d of etat.decor || []) if (d.i > vu && d.j !== etat.moi.id) reagir(d.o, d.x);
}

// La cloche : deviner un clan sans attendre son tour. Le jeu se fige, celui qui a sonné a vingt secondes.
let sonne = false;
async function sonner() {
  if (sonne || !etat?.moi.peut_sonner) return;
  sonne = true; scene.cloche.sonner(1); sons.cloche(null, 0.8);
  await agir("cl_sonner", {});
  sonne = false;
}
$("sonner").addEventListener("click", sonner);
function clocheDesAutres(avant) {
  const b = etat.buzz;
  if (!b || avant.buzz?.j === b.j) return;
  if (b.j !== etat.moi.id) { scene.cloche.sonner(0.35); sons.cloche(scene.position(b.j)?.clone().setY(2.2), 0.9); }
  if (b.j !== etat.moi.id) bulle(b.j, "Je sais !", 4, "question");
}

// Indices : chaque camp encore en vie lâche un perso de sa carte. Même chose quand on sonne à tort.
function indicesTombes(avant) {
  let n = 0;
  for (const e of etat.ordre) {
    const l = etat.indices?.[e] || [], a = avant.indices?.[e] || [];
    for (const x of l.slice(a.length)) { const j = membres(e).find(p => !p.parti); if (j) { bulle(j.id, "« " + x + " »", 8, "indice"); n++; } }
  }
  if (n) sons.jouer("souffle", { vol: 0.35, vitesse: 1.4 });
  if (n > 1) signaler("Tour " + etat.tour + ". Chaque clan lâche un nom.", 3.5);
}

// Grand message au centre : il reste tant qu'on n'a pas bougé la souris vers quelqu'un, et revient si on s'endort.
let cleSignal = "", minSignal = 0, minRappel = 0;
const TITRE = document.title;
function signaler(texte, duree, fort) {
  const s = $("signal"); clearTimeout(minSignal);
  s.className = "vu" + (fort ? " fort" : ""); s.textContent = texte;
  s.style.animation = "none"; void s.offsetWidth; s.style.animation = "";
  minSignal = setTimeout(taireSignal, duree * 1000);
}
function taireSignal() { clearTimeout(minSignal); $("signal").classList.remove("vu"); }
function signalTour() {
  const mien = monTour() ? "t" : monBuzz() ? "b" : onMeDemande() ? "r" : "", cle = mien && [mien, etat.manche, etat.coups.length, etat.trait].join();
  document.title = mien ? "À toi ! · " + TITRE : TITRE;
  if (cle === cleSignal) return;
  cleSignal = cle; clearTimeout(minRappel);
  if (!mien) { if ($("signal").classList.contains("fort")) taireSignal(); return; }
  if (mien === "r") return;                      // la question s'affiche déjà en grand au-dessus de la carte
  const dire = () => signaler(mien === "b" ? "Balance un clan !" : etat.suite ? "Oui ! Rejoue." : "À toi de jouer", 6, true);
  dire(); sons.jouer("coeur", { vol: 1.1 });
  const relance = () => { if (cleSignal === cle && !cible) { dire(); sons.jouer("coeur", { vol: 0.9 }); } minRappel = setTimeout(relance, 14000); };
  minRappel = setTimeout(relance, 14000);
}

// Les morts hantent les vivants : trois frayeurs par manche. La victime ne sait pas qui ; les autres vivants voient juste son perso frissonner.
const HANTISES = { murmure: "Murmure", souffle: "Souffle", silhouette: "Silhouette" };
const MURMURES = ["derrière toi", "je connais ton clan", "tu es le prochain", "ne te retourne pas", "il fait froid ici", "ils te mentent tous"];
let hante = null, cleHante = "";
const peutHanter = j => !!etat && etat.etat === "jeu" && etat.moi.frayeurs > 0 && vivant(j);
function hantisesDesAutres(avant) {
  const vu = Math.max(0, ...(avant.hantises || []).map(d => d.i));
  for (const d of etat.hantises || []) {
    if (d.i <= vu) continue;
    if (d.a !== etat.moi.id) { scene.geste(d.a, "non"); continue; }
    frayeurs.hanter(d.g, d.i);
    if (d.g === "murmure") {
      const p = el("p", { class: "murmure", style: `left:${12 + Math.random() * 46}%;top:${26 + Math.random() * 30}%` }, beauPseudo(moi().pseudo) + "… " + MURMURES[Math.floor(Math.random() * MURMURES.length)]);
      document.body.append(p); setTimeout(() => p.remove(), 5200);
    }
  }
}
function zoneHante() {
  const z = $("hante"), n = etat.etat === "jeu" ? etat.moi.frayeurs ?? null : null, montre = n !== null && document.body.classList.contains("fantome");
  if (hante && !(parId(hante) && peutHanter(parId(hante)))) hante = null;
  const cle = JSON.stringify([montre, n, hante]);
  if (cle === cleHante) return;
  cleHante = cle; z.replaceChildren(); z.hidden = !montre;
  if (!montre) return;
  z.append(el("p", {}, el("span", {}, hante ? ["Hanter ", el("b", { text: beauPseudo(parId(hante).pseudo) })] : n ? "Choisis un vivant à hanter" : "Tu ne fais plus peur à personne"), el("span", { class: "reste", "aria-label": `${n} frayeurs` }, [0, 1, 2].map(i => el("i", { class: i < n ? "" : "use" })))));
  if (hante) z.append(el("div", { class: "frayeurs" }, Object.entries(HANTISES).map(([g, t]) => el("button", { type: "button", class: "secondaire", text: t, onclick: async e => {
    const id = hante; if (await agir("cl_hanter", { p_cible: id, p_genre: g }, e.currentTarget)) { sons.jouer("souffle", { vol: 0.5, vitesse: 1.3 }); hante = null; zoneHante(); } } }))));
}

// ---------- Accueil ----------

function choixPerso(surChange) {
  const nom = el("span", { class: "nom-perso" }), pastilles = el("div", { class: "teintes" });
  const maj = () => {
    const p = avatar % PERSOS.length, t = Math.floor(avatar / PERSOS.length);
    nom.textContent = NOMS[p];
    pastilles.replaceChildren(...TEINTES.map((c, i) => el("button", { type: "button", class: "teinte" + (i === t ? " actif" : ""), style: `--c:${c}`, "aria-label": "Costume " + (i + 1), "aria-pressed": String(i === t), onclick: () => changer(p, i) })));
  };
  const changer = (p, t) => { avatar = (p + PERSOS.length) % PERSOS.length + t * PERSOS.length; ecrire("cl-perso", avatar); maj(); surChange(); };
  const pas = d => () => changer(avatar % PERSOS.length + d, Math.floor(avatar / PERSOS.length));
  maj();
  return el("div", { class: "choix-perso" }, el("button", { type: "button", class: "fleche", text: "‹", "aria-label": "Perso précédent", onclick: pas(-1) }), el("div", {}, nom, pastilles), el("button", { type: "button", class: "fleche", text: "›", "aria-label": "Perso suivant", onclick: pas(1) }));
}

function accueil(msg) {
  document.body.dataset.ecran = "accueil";
  scene.decaler(0); scene.vue("accueil"); scene.regarder(null);
  // Seul le perso choisi est visible, assis en face ; « zzvide » est le siège du spectateur, derrière la caméra.
  const montrer = () => scene.placer([{ id: "zzvide", avatar: 0, sorti: false }, { id: "aaperso", avatar, sorti: false }], "zzvide");
  montrer();
  const pseudo = el("input", { class: "champ", maxlength: 20, placeholder: "Ton pseudo", value: lire("cl-pseudo", ""), autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Ton pseudo" });
  const entrer = async (e, fonction, args) => {
    e.preventDefault();
    const p = pseudo.value.trim();
    if (!p) { pseudo.focus(); return toast(ERREURS.pseudo_invalide); }
    const b = e.submitter; if (b) b.disabled = true;
    try {
      const r = await rpc(fonction, { p_pseudo: p, p_avatar: avatar, ...args });
      ecrire("cl-pseudo", p); code = r.code; jeton = r.jeton; garder(code, jeton);
      history.replaceState(null, "", BASE + "?s=" + code + (TEST ? "&test" : "")); demarrer();
    } catch (err) { toast(err.message); if (b) b.disabled = false; if (err.code === "salle_inconnue") { code = ""; accueil(); } }
  };
  const champCode = el("input", { class: "champ code", maxlength: 5, placeholder: "CODE", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": "Code de la salle" });
  $("panneau").replaceChildren(el("div", { class: "accueil" },
    el("h1", {}, el("small", { text: "Le jeu des" }), "Clans"),
    msg ? el("p", { class: "alerte", text: msg }) : null,
    choixPerso(montrer),
    el("form", { onsubmit: e => code ? entrer(e, "cl_rejoindre", { p_code: code }) : entrer(e, "cl_creer") },
      pseudo, el("button", { class: "principal", text: code ? `S'asseoir au feu ${code}` : "Allumer un feu" })),
    code ? el("a", { class: "lien", href: BASE + (TEST ? "?test" : ""), text: "Allumer mon propre feu" })
      : el("form", { class: "rejoindre", onsubmit: e => { e.preventDefault(); const c = nettoyer(champCode.value); if (c.length !== 5) return toast("Le code fait 5 caractères."); entrer(e, "cl_rejoindre", { p_code: c }); } },
        champCode, el("button", { class: "secondaire", text: "Rejoindre" }))));
  $("jeu").hidden = true; $("ouvre-carnet").hidden = true; carnetOuvert = false;
  plaques.forEach(p => p.remove()); plaques.clear();
}

// ---------- Synchronisation ----------

let etat = null, signature = "", enCours = false, minuterie = 0, actif = false, decalage = 0, echecs = 0;
function demarrer() { actif = true; etat = null; signature = ""; vus.clear(); clearTimeout(minuterie); tick(); }
async function tick() {
  if (enCours || !actif) return;
  enCours = true;
  try {
    const e = await rpc("cl_etat", { p_code: code, p_jeton: jeton });
    decalage = e.maintenant - Date.now(); delete e.maintenant; echecs = 0;
    document.body.classList.remove("coupe");
    const s = JSON.stringify(e);
    if (s !== signature) { const avant = etat; signature = s; etat = e; rendre(avant); }
  } catch (err) {
    if (["salle_inconnue", "joueur_inconnu", "exclu"].includes(err.code)) {
      garder(code, null); jeton = null; actif = false; enCours = false; etat = null; frayeurs.arreter(); fermerCible();
      if (err.code === "salle_inconnue") code = "";
      return accueil(err.message);
    }
    if (!err.code || ++echecs > 1) document.body.classList.add("coupe");
    if (err.code || echecs > 3) console.error(err);
  }
  enCours = false;
  clearTimeout(minuterie); minuterie = setTimeout(tick, document.hidden ? 5000 : etat?.etat === "jeu" ? 1100 : 1600);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && actif) { clearTimeout(minuterie); tick(); } });
async function agir(nom, args, bouton) {
  if (bouton) bouton.disabled = true;
  try { await rpc(nom, { p_code: code, p_jeton: jeton, ...args }); while (enCours) await new Promise(r => setTimeout(r, 40)); clearTimeout(minuterie); await tick(); return true; }
  catch (err) { toast(err.message); return false; }
  finally { if (bouton?.isConnected) bouton.disabled = false; }
}

// ---------- Lecture de l'état ----------

const parId = id => etat.joueurs.find(j => j.id === id);
const moi = () => parId(etat.moi.id);
const enEquipes = () => etat.mode === "equipes";
const membres = e => etat.joueurs.filter(j => j.en_jeu && j.equipe === e);
const elimine = e => etat.elimines.includes(e);
const vivant = j => j.en_jeu && !j.parti && !elimine(j.equipe);
const nomCamp = e => enEquipes() ? "les " + EQUIPES[e] : beauPseudo(membres(e)[0]?.pseudo || "?");
const Nom = e => { const n = nomCamp(e); return n[0].toUpperCase() + n.slice(1); };
const couleur = e => enEquipes() ? COULEURS[e] : PRENOMS[e];
const camp = (e, debut) => el("b", { class: "camp", style: couleur(e) ? `color:${couleur(e)}` : null, text: debut ? Nom(e) : nomCamp(e) });
const suisHote = () => etat.hote === etat.moi.id;
const monTour = () => etat.etat === "jeu" && etat.phase === "question" && etat.trait === etat.moi.equipe && vivant(moi());
const monBuzz = () => etat.etat === "jeu" && etat.phase === "buzz" && etat.buzz?.j === etat.moi.id && vivant(moi());
const onMeDemande = () => etat.etat === "jeu" && etat.phase !== "question" && etat.coup?.a === etat.moi.equipe && vivant(moi());

// Places autour du feu : pendant une manche ceux qui jouent, sinon toute la salle ; les équipes restent groupées.
function assis() {
  const enManche = etat.etat !== "attente";
  let l = etat.joueurs.filter(j => enManche ? j.en_jeu : !j.parti);
  if (enManche || enEquipes()) l = l.map((j, i) => [j, i]).sort((a, b) => a[0].equipe - b[0].equipe || a[1] - b[1]).map(x => x[0]);
  return l.map(j => ({ ...j, sorti: enManche && !vivant(j), envol: enEnvol.has(j.id) }));
}

// ---------- Rendu ----------

const enEnvol = new Set();      // ceux dont le corps attend de se défaire en corbeaux
const vus = new Set();           // réponses déjà jouées à l'écran
let bulles = [], cible = null, modeClan = false, carteOuverte = true, carteCle = "", cleAction = "", clePanneau = "", carnetOuvert = false, finSiege = 0, finPanneau = 0;

function rendre(avant) {
  $("jeu").hidden = false;
  document.body.dataset.ecran = etat.etat;
  const enManche = etat.etat === "jeu", nouvelle = !avant || avant.manche !== etat.manche;
  if (!enManche && avant?.etat === "jeu") { frayeurs.arreter(); }
  if (nouvelle) { vus.clear(); etat.coups.filter(k => k.reponse).forEach(k => vus.add(k.id)); bulles = []; fermerCible(); enEnvol.clear(); finPanneau = 0; }

  // D'abord les départs en corbeaux, pour que placer() ne les efface pas d'un coup.
  const liste = assis();
  if (avant?.etat === "jeu" && !nouvelle) for (const j of liste) if (j.sorti && avant.joueurs.some(x => x.id === j.id && x.en_jeu && !x.parti && !avant.elimines.includes(x.equipe))) partirEnCorbeaux(j);
  // Dernier départ de la manche : les résultats attendent que les corbeaux soient loin.
  if (etat.etat === "fin" && avant?.etat === "jeu" && enEnvol.size) { finPanneau = Date.now() + 7000; setTimeout(() => etat && panneauSalle(), 7100); }
  const jeSuisAssis = liste.some(j => j.id === etat.moi.id);
  scene.placer(liste, jeSuisAssis ? etat.moi.id : liste[0]?.id);
  const mort = etat.etat !== "attente" && (!jeSuisAssis || !vivant(moi()));
  // Mort à l'instant : on reste assis le temps de voir les corbeaux partir, puis on s'élève.
  if (mort && avant && !nouvelle && jeSuisAssis && vivantAvant(avant)) { finSiege = scene.temps + 4; setTimeout(() => { if (etat && etat.etat !== "attente" && !vivant(moi())) scene.vue("corbeau"); }, 4100); }
  else if (!mort || scene.temps > finSiege) scene.vue(mort ? "corbeau" : "siege");

  if (avant && !nouvelle) { jouerCoups(avant); clocheDesAutres(avant); indicesTombes(avant); }
  if (avant) { feuDesAutres(avant); decorDesAutres(avant); if (!nouvelle) hantisesDesAutres(avant); }
  document.body.classList.toggle("fantome", mort && scene.temps > finSiege);
  zoneHante();
  parole();
  etiquettes(liste);
  $("arreter").hidden = !(enManche && suisHote());
  bandeau(); carte(); zoneAction(); carnet(); panneauSalle();
  // Si quelqu'un sonne pendant que j'écris, ma fiche s'efface sans perdre mon texte, puis revient.
  const fige = etat.etat === "jeu" && !!etat.buzz && !monBuzz();
  document.body.classList.toggle("fige", fige);
  if (cible && (elimine(cible) || !monTour() && !monBuzz() && !(fige && etat.trait === etat.moi.equipe) || $("cible").firstChild?.dataset.buzz !== String(monBuzz()) && !fige)) fermerCible();
  if (monBuzz() && !cible) { const l = etat.ordre.filter(e => e !== etat.moi.equipe && !elimine(e) && membres(e).some(j => !j.parti)); if (l.length === 1) ouvrirCible(l[0]); }
  scene.cloche.montrer(etat.etat === "jeu" && vivant(moi()) && !etat.moi.a_sonne);
  signalTour();
}
const vivantAvant = a => { const j = a.joueurs.find(x => x.id === etat.moi.id); return j?.en_jeu && !j.parti && !a.elimines.includes(j.equipe); };

function partirEnCorbeaux(j) {
  j.envol = true; enEnvol.add(j.id);
  if (j.id !== etat.moi.id) scene.temoin(j.id, 5);
  const pos = scene.position(j.id)?.clone().setY(1.4);
  setTimeout(() => {
    scene.envoler(j.id); enEnvol.delete(j.id);
    const chezMoi = j.id === etat?.moi.id, opt = { pos: chezMoi ? undefined : pos };
    sons.jouer("choc", { vol: 0.9 }); sons.jouer("corbeaux", { ...opt, vol: 1.2 });
    for (let i = 0; i < 4; i++) { sons.jouer("ailes", { ...opt, vol: 0.8, delai: 0.2 + i * 0.55, vitesse: 1.3 + i * 0.15 }); sons.jouer(i % 2 ? "corbeau1" : "corbeau2", { ...opt, vol: 0.9, delai: 0.4 + i * 0.7, vitesse: 0.8 + i * 0.08 }); }
    const c = etat?.cartes?.[j.equipe];
    if (c && (membres(j.equipe)[0]?.id === j.id)) revelation(j.equipe, c);
  }, 700);
}
function revelation(e, texte) {
  const n = el("div", { class: "revelation" }, el("span", {}, etat.moi.equipe === e && etat.moi.en_jeu ? "Ton clan est tombé" : [Nom(e), enEquipes() ? " étaient" : " cachait"]), el("strong", { text: texte }));
  $("revelations").replaceChildren(n);
  document.body.classList.add("revele"); clearTimeout(revelation.t);
  revelation.t = setTimeout(() => { n.remove(); document.body.classList.remove("revele"); }, 6500);
}

// Bulles et gestes : on compare les coups d'avant et d'après.
function jouerCoups(avant) {
  for (const k of etat.coups) {
    if (!k.reponse || vus.has(k.id)) continue;
    vus.add(k.id);
    if (k.genre === "passe") continue;
    const qui = k.repondant || membres(k.a).find(j => !j.parti)?.id;
    if (k.joueur !== etat.moi.id && !avant.coups.some(x => x.id === k.id)) bulle(k.joueur, question(k), 3.4, "question");
    if (qui) {
      bulle(qui, DIT[k.reponse], k.reponse === "juste" ? 1.6 : 4.6, k.reponse);
      if (k.reponse === "oui" || k.reponse === "non" || k.reponse === "bof") scene.geste(qui, k.reponse);
      if (k.reponse === "faux") scene.geste(qui, "non");
    }
  }
}
const question = k => k.genre === "clan" ? `«\u00a0${k.texte}\u00a0»` : `${k.texte} ?`;
function bulle(id, texte, duree, genre) { bulles = bulles.filter(b => b.id !== id); bulles.push({ id, texte, genre, fin: scene.temps + duree }); etiquettes(assis()); }

// Qui parle, qui on regarde.
function parole() {
  if (etat.etat !== "jeu") { scene.regarder(null); scene.attention(null); return; }
  const c = etat.coup;
  if (etat.phase === "buzz") { scene.regarder(etat.buzz.j); scene.attention(etat.buzz.j); return; }
  if (c) {
    const ciblePers = membres(c.a).find(j => !j.parti)?.id;
    scene.regarder(ciblePers, c.joueur); scene.attention(c.a === etat.moi.equipe ? c.joueur : ciblePers);
    bulles = bulles.filter(b => b.id !== c.joueur); if (!onMeDemande() && c.joueur !== etat.moi.id) bulles.push({ id: c.joueur, texte: question(c), genre: "question", coup: c.id });
  } else { const p = membres(etat.trait).find(j => !j.parti)?.id; scene.regarder(p); scene.attention(p); }
}

// ---------- Étiquettes au-dessus des têtes ----------

const plaques = new Map();
function etiquettes(liste) {
  const garde = new Set();
  for (const j of liste) {
    if (j.id === etat.moi.id && (!j.sorti || etat.etat === "jeu") && !bulles.some(b => b.id === j.id)) continue;
    garde.add(j.id);
    let p = plaques.get(j.id);
    if (!p) { p = el("div", { class: "plaque" }); p.style.opacity = 0; plaques.set(j.id, p); $("plaques").append(p); }
    const b = bulles.find(x => x.id === j.id), parle = etat.etat === "jeu" && !j.sorti && (etat.coup ? etat.coup.a : etat.trait) === j.equipe;
    const cle = [j.pseudo, b?.texte, b?.genre, parle, j.sorti, j.en_ligne, couleur(j.equipe)].join("|");
    if (p.dataset.cle === cle) continue;
    p.dataset.cle = cle; p.className = "plaque" + (parle ? " parle" : "") + (j.sorti ? " sorti" : "") + (j.en_ligne ? "" : " absent");
    p.replaceChildren(...[b ? el("div", { class: "bulle " + b.genre, text: b.texte }) : null,
      j.id === etat.moi.id && etat.etat === "jeu" && !j.sorti ? null : el("div", { class: "nom", style: couleur(j.equipe) ? `color:${couleur(j.equipe)}` : null, text: beauPseudo(j.pseudo) })].filter(Boolean));
    p.large = p.offsetWidth / 2 + 8;
  }
  for (const [id, p] of plaques) if (!garde.has(id)) { p.remove(); plaques.delete(id); }
}

scene.chaqueImage(t => {
  sons.ecouter(scene.camera);
  frayeurs.orage(etat?.code || "locost", Date.now() + decalage);
  const n = bulles.length;
  bulles = bulles.filter(b => b.coup ? etat?.coup?.id === b.coup : b.fin > t);
  if (n !== bulles.length && etat) etiquettes(assis());
  for (const [id, p] of plaques) {
    const e = scene.ecran(id);
    if (!e || !e.devant && !e.moi || e.x < -15 || e.x > innerWidth + 15) { p.style.opacity = 0; continue; }
    p.style.opacity = "";
    // Ma propre bulle s'affiche en bas de l'écran, au-dessus de ma carte.
    const x = e.moi && document.body.dataset.ecran === "jeu" ? innerWidth / 2 : Math.max(p.large, Math.min(innerWidth - p.large, e.x)), y = e.moi && !p.classList.contains("sorti") ? innerHeight * 0.62 : Math.max(120, e.y);
    p.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }
  const pied = etat?.moi.peut_sonner && !cible && !document.body.classList.contains("interroge") ? scene.piedCloche() : null, bs = $("sonner");
  bs.hidden = !pied; if (pied) bs.style.transform = `translate(${pied.x.toFixed(1)}px, ${pied.y.toFixed(1)}px) translate(-50%, 0)`;
  if (etat?.etat === "jeu") {
    const m = Date.now() + decalage, total = (etat.phase === "buzz" ? 20 : etat.duree) * 1000;
    if (etat.echeance) {
      const r = Math.max(0, etat.echeance - m), k = Math.min(1, r / total);
      $("meche").style.transform = `scaleX(${k})`; $("secondes").textContent = r < total + 500 ? Math.ceil(Math.min(r, total) / 1000) : "";
      $("chrono").classList.toggle("urgent", r < 10000);
    }
    $("chrono").hidden = !etat.echeance;
    const debut = etat.ordre.length, reste = debut - etat.elimines.length;
    frayeurs.suivre(etat.code, m, etat.manche, debut > 2 ? Math.min(1, (debut - reste) / (debut - 2)) : Math.min(1, etat.coups.length / 14));
  }
});

// ---------- Bandeau, carte, actions ----------

function bandeau() {
  const b = $("annonce");
  $("chrono").hidden = etat.etat !== "jeu" || !etat.echeance;
  if (etat.etat !== "jeu") { $("rappel").replaceChildren(); return b.replaceChildren(); }
  if (etat.phase === "buzz") {
    $("rappel").replaceChildren();
    return b.replaceChildren(...(monBuzz() ? [el("strong", { text: "Tu as sonné." }), " Choisis qui tu démasques."] : [el("b", { class: "camp", style: couleur(etat.buzz.e) ? `color:${couleur(etat.buzz.e)}` : null, text: beauPseudo(parId(etat.buzz.j)?.pseudo || "?") }), " a sonné la cloche."]));
  }
  const c = etat.coup, dernier = etat.coups.findLast(k => k.genre !== "passe" && k.reponse);
  // La question reste lisible en haut même si celui qui la pose est hors champ ; ensuite, le dernier échange.
  const rappel = c ? (onMeDemande() ? null : el("span", { class: "rappel vive", text: question(c) }))
    : dernier ? el("span", { class: "rappel" }, Nom(dernier.a), ", ", question(dernier), " ", el("i", { class: dernier.reponse, text: DIT[dernier.reponse] === "…" ? (dernier.reponse === "juste" ? "Trouvé." : "Silence.") : DIT[dernier.reponse] })) : null;
  $("rappel").replaceChildren(rappel || "");
  if (monTour()) b.replaceChildren(el("strong", { text: "À toi." }), ...[cible ? [" Interroge ", camp(cible), "."] : " Choisis quelqu'un autour du feu."].flat());
  else if (onMeDemande()) b.replaceChildren(camp(c.de, true), enEquipes() ? " t'interrogent." : " t'interroge.");
  else if (!moi().en_jeu) b.replaceChildren("Tu joues à la prochaine manche.");
  else if (etat.phase === "question") b.replaceChildren(camp(etat.trait, true), enEquipes() ? " cherchent une proie." : " cherche une proie.");
  else b.replaceChildren(camp(c.de, true), enEquipes() ? " interrogent " : " interroge ", camp(c.a), ".");
}

function carte() {
  const z = $("carte"), k = etat.moi.carte, sort = etat.etat === "jeu" && k && vivant(moi());
  z.hidden = !sort;
  if (!sort) { carteCle = ""; return; }
  const laches = etat.indices?.[etat.moi.equipe] || [], cle = etat.manche + k.texte + laches.length;
  if (cle === carteCle) { if (!etat.moi.peut_changer) z.querySelector(".mini")?.remove(); return; }
  if (!carteCle.startsWith(etat.manche + k.texte)) carteOuverte = true;
  carteCle = cle;
  const b = el("button", { type: "button", class: "carte" + (carteOuverte ? " ouverte" : "") + (laches.length ? " posee" : ""), "aria-label": "Ma carte de clan, toucher pour la retourner", onclick: () => { carteOuverte = !carteOuverte; b.classList.toggle("ouverte", carteOuverte); } },
    el("span", { class: "dos" }), el("span", { class: "face" }, el("small", { text: enEquipes() ? "Votre clan" : "Ton clan" }), el("strong", { text: k.texte }), el("em", {}, k.exemples.flatMap((x, i) => [i ? ", " : "", laches.includes(x.replace(/\s*\(.*$/, "").trim()) ? el("u", { text: x }) : x]))));
  z.replaceChildren(b, etat.moi.peut_changer ? el("button", { type: "button", class: "mini", text: "Connais pas, autre carte", onclick: e => agir("cl_changer_carte", {}, e.currentTarget) }) : "");
}

function zoneAction() {
  const z = $("action"), c = etat.coup, cle = onMeDemande() ? "r" + c.id : "";
  document.body.classList.toggle("interroge", !!cle);
  if (cle === cleAction) return;
  cleAction = cle; z.replaceChildren();
  if (!cle) return;
  taireMaBulle(); sons.jouer("coeur", { vol: 0.5 });
  const rep = (r, t) => el("button", { type: "button", class: "reponse " + r, text: t, onclick: e => { for (const x of z.querySelectorAll("button")) x.disabled = true; agir("cl_repondre", { p_reponse: r }).then(ok => { if (!ok) for (const x of z.querySelectorAll("button")) x.disabled = false; }); } });
  z.append(el("div", { class: "interrogatoire" },
    el("p", { class: "enonce" }, c.genre === "clan" ? "Ton clan, ce serait…" : "Dans ton clan ?"),
    el("p", { class: "propose" + (c.texte.length > 30 ? " long" : c.texte.length > 14 ? " moyen" : ""), text: c.texte }),
    el("div", { class: "reponses" }, c.genre === "clan" ? [rep("juste", "C'est ça"), rep("faux", "Raté")] : [rep("oui", "Oui"), rep("non", "Non"), rep("bof", "Ça se discute")]),
    c.genre === "clan" ? el("p", { class: "aveu", text: "Le silence vaut aveu." }) : null));
}

// Cliquer sur quelqu'un ouvre sa fiche : ce qu'on sait de son clan, et de quoi l'interroger.
scene.peutCliquer(id => { const j = etat && etat.etat !== "attente" && parId(id); return !!j && (peutHanter(j) || monTour() || monBuzz()) && vivant(j) && j.equipe !== etat.moi.equipe; });
scene.surClic(id => { if (peutHanter(parId(id))) { hante = id; zoneHante(); } else ouvrirCible(parId(id).equipe); });
function indices(e) {
  const l = etat.coups.filter(k => k.a === e && k.genre !== "passe"), donnes = etat.indices?.[e] || [];
  return l.length || donnes.length ? el("ul", { class: "indices" }, donnes.map(x => el("li", { class: "donne" }, el("span", { text: x }), el("i", { text: "indice" }))), l.map(k => el("li", { class: k.genre + " " + (k.reponse || "attente") }, el("span", { text: k.genre === "clan" ? `«\u00a0${k.texte}\u00a0»` : k.texte }), el("i", { text: { oui: "oui", non: "non", bof: "bof", faux: "raté", juste: "trouvé", absent: "silence" }[k.reponse] || "…" }))))
    : el("p", { class: "rien", text: "On ne sait encore rien." });
}
function ouvrirCible(e) {
  cible = e; modeClan = monBuzz(); taireSignal(); taireMaBulle(); dessinerCible();
}
// Ma dernière réponse flotte au même endroit que la fiche : elle lui laisse la place.
function taireMaBulle() { const n = bulles.length; bulles = bulles.filter(b => b.id !== etat.moi.id); if (n !== bulles.length) etiquettes(assis()); }
function dessinerCible(texte = "") {
  const champ = el("input", { class: "champ" + (modeClan ? " long" : ""), maxlength: modeClan ? 80 : 40, value: texte, placeholder: modeClan ? "Les persos qui…" : "Nom d'un perso d'animé", autocomplete: "off", spellcheck: "false", "aria-label": modeClan ? "Nom du clan" : "Nom d'un perso" });
  $("cible").replaceChildren(el("form", { class: "fiche" + (modeClan ? " large" : ""), "data-buzz": String(monBuzz()), onsubmit: async ev => { ev.preventDefault(); const t = champ.value.trim(), a = cible; if (t && await (monBuzz() ? agir("cl_accuser", { p_a: a, p_texte: t }, ev.submitter) : agir("cl_demander", { p_a: a, p_texte: t, p_clan: modeClan }, ev.submitter))) fermerCible(); } },
    indices(cible), champ,
    el("div", { class: "gestes" }, el("button", { class: "geste fort", text: modeClan ? "Accuser" : "Demander" }),
      monBuzz() ? null : el("button", { type: "button", class: "geste", text: modeClan ? "Proposer un perso" : enEquipes() ? "Deviner leur clan" : "Deviner son clan", onclick: () => { modeClan = !modeClan; dessinerCible(champ.value); } }),
      el("button", { type: "button", class: "geste fermer", text: "×", "aria-label": "Fermer", onclick: fermerCible }))));
  document.body.classList.add("vise"); bandeau();
  setTimeout(() => champ.focus(), 30);
}
function fermerCible() { cible = null; $("cible").replaceChildren(); document.body.classList.remove("vise"); if (etat) bandeau(); }
addEventListener("keydown", e => { if (e.key === "Escape") { ouvrirSon(false); if (hante) { hante = null; zoneHante(); } fermerCible(); if (carnetOuvert) basculerCarnet(); } });

// ---------- Carnet ----------

const basculerCarnet = () => { carnetOuvert = !carnetOuvert; $("ouvre-carnet").setAttribute("aria-expanded", String(carnetOuvert)); carnet(); };
$("ouvre-carnet").addEventListener("click", basculerCarnet);
function carnet() {
  if (!etat) return;
  const z = $("carnet"); $("ouvre-carnet").hidden = etat.etat === "attente"; z.hidden = !carnetOuvert || etat.etat === "attente";
  if (z.hidden) return;
  const h = z.scrollTop;
  z.replaceChildren(...etat.ordre.map(e => el("section", { class: elimine(e) ? "tombee" : "" }, el("h3", {}, (monTour() || monBuzz()) && e !== etat.moi.equipe && !elimine(e) ? el("button", { type: "button", style: couleur(e) ? `color:${couleur(e)}` : null, text: Nom(e), onclick: () => { basculerCarnet(); ouvrirCible(e); } }) : el("span", { style: couleur(e) ? `color:${couleur(e)}` : null, text: Nom(e) })), etat.cartes?.[e] ? el("p", { class: "verite", text: etat.cartes[e] }) : null, indices(e))));
  z.scrollTop = h;
}

// ---------- Salle d'attente et fin de manche ----------

let aExclure = null;
function panneauSalle() {
  const z = $("panneau");
  // À la fin on laisse d'abord partir les corbeaux et lire le clan tombé.
  if (etat.etat === "jeu" || etat.etat === "fin" && Date.now() < finPanneau) { clePanneau = ""; scene.decaler(0); return z.replaceChildren(); }
  scene.decaler(190);
  const m = moi(), cle = JSON.stringify([etat.etat, etat.manche, etat.mode, etat.nb_equipes, etat.duree, etat.paquets, etat.hote, etat.gagnant, etat.cartes, etat.joueurs.map(j => [j.id, j.equipe, j.score, j.parti, j.en_ligne])]);
  if (cle === clePanneau) return;
  clePanneau = cle; if (m) avatar = m.avatar;
  const hote = suisHote(), presents = etat.joueurs.filter(j => !j.parti);
  const regler = o => agir("cl_regler", { p_mode: etat.mode, p_equipes: etat.nb_equipes, p_paquets: etat.paquets, p_duree: etat.duree, ...o });
  const choix = (nom, liste, val, f) => el("div", { class: "reglage" }, el("span", { text: nom }), el("div", { class: "segments" }, liste.map(([v, t]) => el("button", { type: "button", class: "segment" + (v === val ? " actif" : ""), "aria-pressed": String(v === val), text: t, onclick: () => v !== val && f(v) }))));
  const tete = j => el("li", { class: j.en_ligne ? "" : "absent" }, el("span", { text: beauPseudo(j.pseudo) }), j.id === etat.hote ? el("i", { text: "hôte" }) : null, j.score ? el("b", { text: j.score }) : null,
    hote && j.id !== m?.id ? el("button", { type: "button", class: "chasser", "aria-label": "Exclure " + j.pseudo, text: j.id === aExclure ? "exclure ?" : "×", onclick: e => { if (aExclure === j.id) { aExclure = null; return agir("cl_exclure", { p_joueur: j.id }, e.currentTarget); } aExclure = j.id; clePanneau = ""; panneauSalle(); clearTimeout(panneauSalle.x); panneauSalle.x = setTimeout(() => { aExclure = null; if (etat) { clePanneau = ""; panneauSalle(); } }, 3000); } }) : null);
  const liste = !enEquipes() ? el("ul", { class: "presents" }, presents.map(tete)) : el("div", { class: "equipes" }, Array.from({ length: etat.nb_equipes }, (_, i) => i + 1).map(e => el("div", { class: "equipe", style: `--c:${COULEURS[e]}` },
    el("button", { type: "button", class: "rejoins", disabled: m?.equipe === e || etat.etat !== "attente", text: EQUIPES[e], onclick: ev => agir("cl_equipe", { p_equipe: e }, ev.currentTarget) }), el("ul", { class: "presents" }, presents.filter(j => j.equipe === e).map(tete)))));
  const camps = enEquipes() ? new Set(presents.map(j => j.equipe)).size : presents.length;
  const fin = etat.etat === "fin" ? el("div", { class: "fin" },
    el("h2", {}, etat.gagnant ? [Nom(etat.gagnant), enEquipes() ? " survivent." : " survit."] : "Le feu s'éteint."),
    el("ul", { class: "clans-reveles" }, etat.ordre.map(e => el("li", { class: e === etat.gagnant ? "gagnant" : "" }, el("span", { style: couleur(e) ? `color:${couleur(e)}` : null, text: Nom(e) }), el("strong", { text: etat.cartes?.[e] || "?" }))))) : null;
  const h = z.querySelector(".corps")?.scrollTop || 0;
  z.replaceChildren(el("div", { class: "salle" }, el("div", { class: "corps" }, fin,
    el("div", { class: "invitation" }, el("div", {}, el("small", { text: "Salle" }), el("strong", { text: etat.code })), el("button", { type: "button", class: "secondaire", text: "Copier le lien", onclick: async () => { try { await navigator.clipboard.writeText(lien(etat.code)); toast("Lien copié."); } catch { toast(lien(etat.code)); } } })),
    liste,
    etat.etat === "attente" ? choixPerso(() => { clearTimeout(panneauSalle.t); panneauSalle.t = setTimeout(() => agir("cl_avatar", { p_avatar: avatar }), 250); }) : null,
    hote && etat.etat === "attente" ? el("div", { class: "reglages" },
      choix("Camps", [["solo", "Chacun pour soi"], ["equipes", "Équipes"]], etat.mode, v => regler({ p_mode: v })),
      enEquipes() ? choix("Nombre", [2, 3, 4, 5].map(n => [n, n]), etat.nb_equipes, v => regler({ p_equipes: v })) : null,
      choix("Chrono", [[30, "30 s"], [45, "45 s"], [60, "60 s"], [90, "90 s"], [0, "Sans"]], etat.duree, v => regler({ p_duree: v })),
      el("div", { class: "reglage" }, el("span", { text: "Cartes" }), el("div", { class: "segments paquets" }, Object.keys(PAQUETS).map(k => etat.paquets_dispo.find(p => p.paquet === k)).filter(Boolean).map(p => { const on = etat.paquets.includes(p.paquet); return el("button", { type: "button", class: "segment" + (on ? " actif" : ""), "aria-pressed": String(on), onclick: () => { const l = on ? etat.paquets.filter(x => x !== p.paquet) : [...etat.paquets, p.paquet]; if (l.length) regler({ p_paquets: l }); else toast(ERREURS.aucune_carte); } }, PAQUETS[p.paquet] || p.paquet); }))),
      enEquipes() ? el("button", { type: "button", class: "lien", text: "Mélanger les équipes", onclick: e => agir("cl_melanger", {}, e.currentTarget) }) : null)
      : hote ? null : el("p", { class: "attend" }, "On attend ", el("b", { text: beauPseudo(parId(etat.hote)?.pseudo || "l'hôte") }), "."),
    TEST ? el("button", { type: "button", class: "lien", text: "Ouvrir un joueur de plus", onclick: () => open(lien(etat.code), "_blank", "noopener") }) : null),
    hote ? el("button", { type: "button", class: "principal lancer", disabled: camps < 2, text: camps < 2 ? (enEquipes() ? "Il faut deux équipes" : "Il faut être deux") : etat.etat === "fin" ? "Nouvelle manche" : "Distribuer les cartes", onclick: e => agir("cl_lancer", {}, e.currentTarget) }) : null,
    hote && etat.etat === "fin" ? el("button", { type: "button", class: "lien", text: "Changer les réglages", onclick: e => regler({}) }) : null));
  z.querySelector(".corps").scrollTop = h;
}

$("arreter").addEventListener("click", e => {
  const b = e.currentTarget;
  if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = "Vraiment ?"; setTimeout(() => { delete b.dataset.sur; b.textContent = "Arrêter"; }, 3000); return; }
  agir("cl_arreter", {}, b);
});
$("quitter").addEventListener("click", async e => {
  const b = e.currentTarget;
  if (!b.dataset.sur) { b.dataset.sur = 1; b.textContent = "Vraiment ?"; setTimeout(() => { delete b.dataset.sur; b.textContent = "Quitter"; }, 3000); return; }
  actif = false; try { await rpc("cl_quitter", { p_code: code, p_jeton: jeton }); } catch {}
  garder(code, null); location.href = BASE + (TEST ? "?test" : "");
});

if (TEST) window.CLANS = { scene, frayeurs, sons, etat: () => etat };
if (!sb) toast("Connexion à la base impossible. Recharge la page.");
if (code && jeton) demarrer(); else accueil();
