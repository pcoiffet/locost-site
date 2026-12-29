// Damage bars game (mockup): stretch the friend's empty bar on the LoL client's post-game "Graphiques" screen.
// games.json holds the public side of each game (the target's damage is null). The server draws the ten games, checks
// every guess and counts the points: see lol-report/outils/barres/barres.sql.
"use strict";
{
const RACINE = "/qui-ma-troll/", MAX = 1000;
const $ = id => document.getElementById(id);
const el = (tag, cls, ...dedans) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...dedans); return e; };
const nb = n => Math.round(n).toLocaleString("fr-FR");
const lisible = c => c === "MonkeyKing" ? "Wukong" : c.replace(/([a-z])([A-Z])/g, "$1 $2");
const photo = (dossier, cle) => `${RACINE}devine/${dossier}/${cle}.webp`;
let planche = null;
// Champion icon: one tile of the champions.webp sprite.
const champ = c => {
  const i = planche.noms.indexOf(c === "FiddleSticks" ? "Fiddlesticks" : c), e = el("span", "icone"), k = planche.colonnes;
  e.setAttribute("role", "img"); e.setAttribute("aria-label", lisible(c)); e.title = lisible(c);
  if (i >= 0) { e.style.backgroundSize = `${k * 100}% ${planche.lignes * 100}%`; e.style.backgroundPosition = `${i % k / (k - 1) * 100}% ${Math.floor(i / k) / (planche.lignes - 1) * 100}%`; }
  return e;
};

let GAMES = [], GROUPE = [], cle = "", partie = [], n = 0, total = 0, mise = 0, etat = "", g = null, echelle = 1, vide = null, resultats = [];

// ---------- Server (Supabase, Discord login shared with the monthly vote) ----------
const cfg = window.TROLL_CONFIG || {};
const sb = cfg.supabaseUrl && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
const rpc = async (nom, args) => { try { return await sb.rpc(nom, args); } catch (error) { return { data: null, error }; } };
const signaler = t => { for (const e of document.querySelectorAll(".alerte")) e.textContent = t; };
let session = null, periode = "jour", minuterie = 0;
// A finished run waits here for the Discord login round trip.
const terminee = { lire() { try { return sessionStorage.getItem("barres-attente"); } catch (e) { return null; } },
                   ecrire(v) { try { v ? sessionStorage.setItem("barres-attente", v) : sessionStorage.removeItem("barres-attente"); } catch (e) { /* private mode */ } } };
async function reclamer() {
  const p = terminee.lire();
  if (!p || !session) return;
  const { error } = await rpc("barres_reclamer", { p_partie: p });
  if (!error) terminee.ecrire(null);
}
async function connexion() {
  // Discord only accepts the monthly vote's address, which sends the player back here.
  try { sessionStorage.setItem("connexion-retour", RACINE + "barres/"); } catch (e) { /* private mode */ }
  await sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + RACINE + "troll-du-mois/" } });
}
function place(r) {
  const a = el("span", "av");
  if (r.avatar && /^https:\/\/cdn\.discordapp\.com\/[^"\\)]*$/.test(r.avatar)) a.style.backgroundImage = `url("${r.avatar}")`;
  else a.textContent = (r.pseudo || "?")[0].toUpperCase();
  return el("li", r.moi ? "moi" : "", el("b", "", String(r.rang)), a,
    el("span", "", r.pseudo || "Anonyme", el("small", "", r.piles ? `${r.piles} au pixel` : "")), el("strong", "", nb(r.score)));
}
async function classement() {
  clearTimeout(minuterie);
  if (!sb || $("client").dataset.vue === "jeu") return;
  const voulue = periode, { data, error } = await rpc("classement_barres", { p_periode: voulue });
  if (voulue !== periode) return;
  for (const z of document.querySelectorAll(".classement")) {
    z.querySelectorAll("[data-periode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.periode === periode));
    z.querySelector("ol").replaceChildren(...(error ? [el("li", "rien", "Classement indisponible pour l'instant.")] : data.length ? data.map(place)
      : [el("li", "rien", periode === "jour" ? "Personne aujourd'hui. La place est libre." : "Personne encore.")]));
    z.querySelector(".discord").hidden = !!session;
  }
  clearTimeout(minuterie); minuterie = setTimeout(classement, 20000);
}
document.addEventListener("click", e => {
  const b = e.target.closest(".classement [data-periode]");
  if (b) { periode = b.dataset.periode; classement(); }
  if (e.target.closest(".discord")) connexion();
});
if (sb) sb.auth.onAuthStateChange((_, s) => { const avant = session; session = s; if (s && !avant) setTimeout(() => reclamer().then(classement)); });

const FILES = { 420: "Classé solo/duo", 440: "Classé flexible" };
const FILTRES = ["*Dégâts infligés aux champions", "Dégâts totaux aux champions", "Dégâts physiques aux champions", "Dégâts magiques aux champions", "Dégâts bruts aux champions",
  "*Total des dégâts infligés", "Dégâts physiques infligés", "Dégâts magiques infligés", "Dégâts bruts infligés", "Dégâts totaux aux tourelles", "Dégâts totaux aux objectifs",
  "*Dégâts subis et soignés", "PV soignés", "Soins sur les alliés", "Boucliers sur les alliés", "Dégâts subis", "Dégâts physiques subis", "Dégâts magiques subis", "Dégâts bruts subis"];
$("filtres").append(...FILTRES.map((f, i) => el("li", `${f[0] === "*" ? "tetiere" : ""} ${i < 2 ? "oui" : ""}`, f.replace("*", ""))));

const montrer = vue => { $("client").dataset.vue = vue; scrollTo(0, 0); };
const infos = (...t) => $("infos").replaceChildren(...t.map(x => el("span", "", x)));
const scores = () => { $("score").textContent = $("score-tel").textContent = nb(total); };
function onglet(nom) {
  for (const b of document.querySelectorAll("[data-onglet]")) b.setAttribute("aria-selected", b.dataset.onglet === nom);
  for (const v of ["stats", "graphiques", "runes"]) $(v).hidden = v !== nom;
  if (nom === "graphiques" && g) placer();
}

async function commencer(e) {
  const b = e.currentTarget, texte = b.textContent;
  b.disabled = true; b.textContent = "Chargement";
  const { data, error } = await rpc("barres_commencer");
  b.disabled = false; b.textContent = texte;
  if (error) { signaler(error.hint === "limite" ? "Trop de parties aujourd'hui, reviens demain." : "Le serveur ne répond pas. Réessaie dans une minute."); return; }
  signaler("");
  cle = data.partie;
  partie = data.games.map(i => GAMES.find(x => x.id === i)).map(x => ({ ...x, joueurs: x.joueurs.map(j => ({ ...j })) }));
  n = 0; total = 0; resultats = [];
  montrer("jeu"); manche();
}

function manche() {
  g = partie[n];
  const c = g.joueurs[g.cible];
  // Same rule for every game (35% above the best of the nine others), so the scale never gives the answer away.
  echelle = Math.max(...g.joueurs.filter((_, i) => i !== g.cible).map(j => j.deg)) * 1.35;
  etat = "neuf"; mise = 0;
  $("issue").textContent = g.victoire ? "Victoire" : "Défaite";
  infos(FILES[g.file], `${lisible(c.champ)} ${g.poste}`, c.kda.join(" / "), `${Math.floor(g.duree / 60)}:${String(g.duree % 60).padStart(2, "0")}`);
  scores();
  $("visage").src = photo("visage", g.cle);
  new Image().src = photo("pleure", g.cle);
  $("niveau").textContent = `${n + 1}/${partie.length}`;
  $("qui").textContent = g.nom;
  $("statut").textContent = "Dégâts inconnus";
  $("client").classList.remove("absent");
  const [majeur, mineur] = g.version.split(".");
  $("patch").textContent = `${+majeur + 10}.${mineur}`;   // Riot's data says 16.x where the client shows 26.x
  amis(false); tableau();
  $("verdict").textContent = "";
  $("valider").textContent = "Verrouiller"; $("valider").disabled = true;
  $("lignes").replaceChildren(...g.joueurs.flatMap((j, i) => i === 5 ? [el("i"), ligne(j, i)] : [ligne(j, i)]));
  onglet("graphiques");
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const l of document.querySelectorAll(".ligne:not(.vide)")) etirer(l, +l.dataset.deg);
  }));
}

// Friends list: the whole group, those in this game "En jeu", the one to guess on top.
function amis(fini) {
  const presents = new Set((g ? g.joueurs : []).filter(j => j.ami).map(j => j.nom));
  const rang = j => j.cle === g?.cle ? 0 : presents.has(j.nom) ? 1 : 2;
  const liste = [...GROUPE].sort((a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom));
  $("compte").textContent = `Disc (${liste.filter(j => rang(j) < 2).length}/${liste.length})`;
  $("amis").replaceChildren(...liste.map(j => {
    const i = el("img"), k = rang(j); i.alt = "";
    i.src = photo(fini && !k && g.honte ? "pleure" : "visage", j.cle);
    return el("li", `ami ${k < 2 ? "present" : ""} ${k ? "" : "vise"} ${fini && !k && g.honte ? "honte" : ""}`, i, el("span", "", j.nom, el("small", "", k === 2 ? "Hors ligne" : fini && !k && g.honte ? "Absent" : "En jeu")));
  }));
}

function tableau() {
  const t = el("table");
  g.joueurs.forEach((j, i) => t.append(el("tr", `e${j.equipe} ${i === g.cible ? "soi" : ""}`, el("td", "", champ(j.champ)), el("td", "", j.nom || lisible(j.champ)),
    el("td", "", j.kda.join(" / ")), el("td", "", i === g.cible && etat !== "fini" ? "?" : nb(j.deg)))));
  $("stats").replaceChildren(t);
}

// Axis like the client's: a graduation every 5000 or more, as many as the width allows.
function graduer() {
  const large = $("grille").clientWidth;
  const pas = [5000, 10000, 20000, 25000, 50000].find(p => large / (echelle / p) >= 52) || 50000;
  const v = []; for (let x = 0; x <= echelle; x += pas) v.push(x);
  const poser = (tag, x) => { const e = el(tag); e.style.left = `${x / echelle * 100}%`; return e; };
  $("grille").replaceChildren(...v.slice(1).map(x => poser("i", x)));
  $("axe").replaceChildren(...v.map(x => { const e = poser("span", x); e.textContent = x; return e; }));
}
function placer() {
  graduer();
  if (etat !== "neuf") etirer(vide, etat === "fini" ? g.joueurs[g.cible].deg : mise);
}

function ligne(j, i) {
  const cible = i === g.cible, l = el("div", `ligne e${j.equipe}`), piste = el("div", "piste", el("div", "barre"));
  const cercle = champ(j.champ), qui = j.nom && GROUPE.find(x => x.nom === j.nom);
  cercle.removeAttribute("title");
  // Hovering (or tapping) the circle tells who from the Discord was playing it.
  const carte = el("span", "carte", el("span", "", j.nom || lisible(j.champ), el("small", "", j.nom ? lisible(j.champ) : "Pas du Discord")));
  if (qui) { const f = el("img"); f.alt = ""; f.src = photo("visage", qui.cle); carte.prepend(f); }
  if (j.nom) carte.classList.add("pote");
  l.append(cercle, piste, carte);
  const nommer = () => { for (const x of document.querySelectorAll(".nomme, .survol")) x.classList.remove("nomme", "survol"); l.classList.add("nomme"); };
  cercle.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") nommer(); });
  cercle.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") l.classList.remove("nomme"); });
  cercle.addEventListener("pointerdown", e => { e.stopPropagation(); nommer(); });
  if (!cible) {
    l.dataset.deg = j.deg;
    // Like the client: hovering a bar shows its amount. On a touch screen, a tap shows it until the next tap.
    piste.append(el("span", "bulle", nb(j.deg)));
    const montrerMontant = () => { for (const x of document.querySelectorAll(".survol, .nomme")) x.classList.remove("survol", "nomme"); l.classList.add("survol"); };
    piste.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") montrerMontant(); });
    piste.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") l.classList.remove("survol"); });
    piste.addEventListener("pointerdown", montrerMontant);
    return l;
  }
  vide = l;
  l.classList.add("vide", "neuf");
  const p = el("div", "poignee"); p.style.left = "3px";
  piste.append(p, el("span", "bulle", "Étire la barre"));
  Object.entries({ role: "slider", tabindex: 0, "aria-label": `Dégâts de ${g.nom}`, "aria-valuemin": 0, "aria-valuemax": Math.round(echelle), "aria-valuenow": 0 }).forEach(([k, v]) => l.setAttribute(k, v));
  const suivre = e => { const r = piste.getBoundingClientRect(); miser((e.clientX - r.left) / r.width * echelle); };
  l.addEventListener("pointerdown", e => { if (etat === "fini" || etat === "attente") return; l.setPointerCapture(e.pointerId); l.classList.add("main"); suivre(e); });
  l.addEventListener("pointermove", e => { if (l.hasPointerCapture(e.pointerId)) suivre(e); });
  l.addEventListener("keydown", e => {
    const pas = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (pas) { e.preventDefault(); miser(mise + pas * echelle / 100); }
    if (e.key === "Enter" && etat === "pret") { e.preventDefault(); valider(); }
  });
  return l;
}

function etirer(l, deg) {
  l.querySelector(".barre").style.width = `${deg / echelle * 100}%`;
  const b = l.querySelector(".bulle");
  if (!b) return;
  // The number follows the bar's end, and flips inside when there's no room left.
  const large = l.querySelector(".piste").clientWidth, trait = mise / echelle * large;
  let x = deg / echelle * large;
  if (l === vide && etat === "fini" && trait > x && trait < x + b.offsetWidth + 14) x = trait;   // don't hide the guess line
  b.style.left = `${x + 10 + b.offsetWidth > large ? x - b.offsetWidth - 10 : x + 10}px`;
}

function miser(v) {
  if (etat === "fini" || etat === "attente") return;
  afficherMise(v);
  etat = "pret"; $("valider").disabled = false;
}
function afficherMise(v) {
  mise = Math.round(Math.max(0, Math.min(echelle, v)) / 100) * 100;
  vide.classList.remove("neuf");
  vide.querySelector(".bulle").textContent = nb(mise);
  vide.querySelector(".poignee").style.left = `${Math.min(100, mise / echelle * 100)}%`;
  vide.setAttribute("aria-valuenow", mise);
  etirer(vide, mise);
}

const PHRASES = {
  pile: ["Pile dessus. Soit c'est du talent, soit c'est de l'habitude.", "Au pixel près. Inquiétant."],
  trop: ["Trop d'espoir placé dans ce joueur.", "Même en étant gentil, c'était trop.", "La confiance se paie."],
  peu: ["Mieux que sa réputation.", "Un peu de respect, ça a tapé pour de vrai.", "Sous-estimé. Ça ne se reproduira pas."],
  bien: ["Pas loin.", "Le compte est presque bon."],
};
const auHasard = t => t[Math.floor(Math.random() * t.length)];

async function valider() {
  const partieEnCours = cle, manchette = n;
  etat = "attente";
  $("valider").disabled = true; $("valider").textContent = "Verrouillé"; $("verdict").textContent = "";
  vide.classList.remove("main");
  const { data, error } = await rpc("barres_miser", { p_partie: cle, p_manche: n + 1, p_mise: mise });
  if (cle !== partieEnCours || n !== manchette || !g) return;   // left in the meantime
  if (error) {
    etat = "pret"; $("valider").disabled = false; $("valider").textContent = "Verrouiller";
    $("verdict").textContent = "Le serveur ne répond pas. Verrouille à nouveau.";
    return;
  }
  const vrai = data.vrai, pts = data.points;
  if (data.mise !== mise) afficherMise(data.mise);   // answer already registered before a lost connection
  g.honte = data.honte; g.joueurs[g.cible].deg = vrai;
  const ecart = Math.abs(mise - vrai) / echelle;
  etat = "fini"; total = data.score;
  resultats.push({ g, mise, vrai, pts });
  vide.classList.add("fini"); vide.setAttribute("aria-disabled", "true");
  // The guess stays as a thin line; the real bar restarts from zero and climbs, with its number counting up.
  const barre = vide.querySelector(".barre"), val = vide.querySelector(".bulle");
  barre.style.transition = "none";
  const duree = matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 1500, t0 = performance.now();
  const monter = t => {
    if (cle !== partieEnCours || n !== manchette) return;
    const k = duree ? Math.min(1, Math.max(0, t - t0) / duree) : 1, v = vrai * (1 - (1 - k) ** 3);
    val.textContent = nb(v); etirer(vide, v);
    if (k < 1) requestAnimationFrame(monter); else reveler(pts, ecart, vrai);
  };
  requestAnimationFrame(monter);
}

function reveler(pts, ecart, vrai) {
  if (g.honte) $("visage").src = photo("pleure", g.cle);
  $("statut").textContent = `${nb(vrai)} dégâts`; $("client").classList.toggle("absent", g.honte);
  scores(); amis(true); tableau();
  const p = ecart <= .012 ? "pile" : ecart < .06 ? "bien" : mise > vrai ? "trop" : "peu";
  // "better than his reputation" would be false on a shameful game
  const texte = p === "peu" && g.honte ? "Encore pire dans la tête des gens que dans les stats." : auHasard(PHRASES[p]);
  $("verdict").replaceChildren(el("b", "", `+${nb(pts)}`), texte);
  $("valider").textContent = n + 1 < partie.length ? "Suivante" : "Résultat";
  $("valider").disabled = false; $("valider").focus({ preventScroll: true });
}

function bilan() {
  montrer("bilan");
  g = null;
  $("issue").textContent = `${nb(total)} points`; infos(`${partie.length} games`, "Fin de partie");
  const m = total / (MAX * partie.length);
  $("phrase").textContent = m > .85 ? "Connaître à ce point les dégâts de ses potes, c'est une forme de souffrance."
    : m > .6 ? "Solide. Quelques illusions restent à perdre." : "Le groupe surprend encore, et pas en bien.";
  terminee.ecrire(cle);
  reclamer().then(classement);
  $("liste").replaceChildren(...resultats.map(r => el("li", "", champ(r.g.joueurs[r.g.cible].champ),
    el("span", "", r.g.nom + " ", el("small", "", `misé ${nb(r.mise)}, réel ${nb(r.vrai)}`)), el("b", "", nb(r.pts)))));
}

$("jouer").addEventListener("click", commencer);
$("encore").addEventListener("click", commencer);
$("valider").addEventListener("click", () => {
  if (etat === "pret") valider();
  else if (etat === "fini") { n++; n < partie.length ? manche() : bilan(); }
});
$("fermer").addEventListener("click", () => { if ($("client").dataset.vue === "accueil") location.href = RACINE; else accueil(); });
for (const b of document.querySelectorAll("[data-onglet]")) b.addEventListener("click", () => onglet(b.dataset.onglet));
addEventListener("resize", () => { if (g && !$("graphiques").hidden) placer(); });
function accueil() { g = null; cle = ""; $("issue").textContent = "Barres de dégâts"; infos("Dix games classées du groupe"); if (GROUPE.length) amis(false); montrer("accueil"); classement(); }

accueil();
fetch(RACINE + "barres/games.json?v=2").then(r => r.json()).then(d => {
  GAMES = d.games; planche = d.planche;
  GROUPE = [...new Map(GAMES.map(x => [x.cle, { cle: x.cle, nom: x.nom }])).values()];
  amis(false);
  if (sb) $("jouer").disabled = false; else signaler("Le serveur des scores est injoignable. Recharge la page.");
}).catch(() => signaler("Les games n'ont pas pu être chargées. Recharge la page."));
}
