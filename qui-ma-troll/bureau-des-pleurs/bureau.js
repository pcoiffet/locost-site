// Le Bureau des pleurs : dépôt et suivi des demandes. Même base Supabase et même connexion Discord que Troll du mois.
// La table est fermée : la page n'appelle que deposer_pleur, mes_pleurs et registre_pleurs (voir le SQL du projet).
"use strict";
{
const RACINE = "/qui-ma-troll/", RELAIS = RACINE + "troll-du-mois/";   // the only return address Discord login accepts
const $ = id => document.getElementById(id);
const el = (tag, cls, ...dedans) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...dedans.filter(x => x != null && x !== "")); return e; };
const s = (n, mot) => `${n} ${mot}${n >= 2 ? "s" : ""}`;
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
const TYPES = {
  plainte: { mot: "Me plaindre d'un joueur", titre: "Plainte", texte: "Les faits", ex: "Il a pris mon buff, puis mon kill, puis il a ping." },
  champion: { mot: "Dénoncer un champion", titre: "Champion dénoncé", texte: "Pourquoi il mérite sa fiche", ex: "Trois fois qu'il le sort, trois fois qu'on perd avant 20 minutes." },
  idee: { mot: "Proposer une idée", titre: "Idée", texte: "L'idée", ex: "Un trophée pour celui qui flash dans le mur." },
  avis: { mot: "Donner un avis", titre: "Avis", texte: "L'avis", ex: "Ce qui est bien, ce qui est illisible, ce qui est faux." },
  autre: { mot: "Autre chose", titre: "Autre", texte: "Le message", ex: "" },
};
const STATUTS = { recu: "Reçu", retenu: "Retenu", fait: "Fait", classe: "Classé sans suite" };
const memoire = {
  lire(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
  ecrire(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};
const cfg = window.TROLL_CONFIG || {};
const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
let session = null, ouvert = false, enCours = false, D = { joueurs: [] }, depose = null;

const type = () => document.querySelector("[name=type]:checked").value;
const cible = () => { const c = document.querySelector("[name=cible]:checked"); return c ? D.joueurs[+c.value] : null; };
const vise = () => ["plainte", "champion"].includes(type());

// ---------- Formulaire ----------
function visage(j) {
  if (!j.av) return el("span", "tete-j", j.nom[0].toUpperCase());
  const e = el("span", "tete-j"); e.style.backgroundImage = `url(${RACINE}visages/${j.cle}.webp)`; return e;
}
function option(nom, valeur, coche, ...dedans) {
  const i = el("input"); i.type = "radio"; i.name = nom; i.value = valeur; i.checked = coche;
  return el("label", "", i, ...dedans);
}
function rendre() {
  const t = TYPES[type()], j = vise() ? cible() : null;
  $("bloc-cible").hidden = !vise(); $("bloc-champion").hidden = type() !== "champion";
  $("l-cible").textContent = type() === "champion" ? "Qui le joue\u00a0?" : "Contre qui\u00a0?";
  $("l-texte").textContent = t.texte; $("texte").placeholder = t.ex;
  $("reste").textContent = `${s(600 - $("texte").value.length, "caractère")} restants`.replace(/(caractère) restants/, "$1 restant");
  $("champions").replaceChildren(...Object.entries(j?.champs || {}).map(([c, [n]]) => { const o = el("option"); o.value = c; o.label = s(n, "game"); return o; }));
  $("deposer").disabled = !ouvert || enCours;
  $("deposer").textContent = enCours ? "Dépôt…" : ouvert && !session ? "Se connecter avec Discord et déposer" : "Déposer";
  rendreAccuse(j);
  memoire.ecrire("bureau", { type: type(), cible: cible()?.cle, champion: $("champion").value, texte: $("texte").value, anonyme: $("anonyme").checked });
}
let affiche = null;
function rendreAccuse(j) {
  const a = $("accuse"), qui = j || D.joueurs.find(x => x.cle === D.troll), champ = type() === "champion" && j ? $("champion").value.trim() : "";
  const cle = [qui?.cle, j ? 1 : 0, champ, depose].join("|");
  if (cle === affiche) return;
  affiche = cle; a.replaceChildren(); a.hidden = !qui;
  if (!qui) return;
  const p = el("div", "portrait"); p.style.setProperty("--halo", qui.halo);
  if (qui.pied) { const i = el("img"); i.alt = ""; i.src = `${RACINE}${j ? "pleurs" : "persos"}/${qui.cle}.webp`; p.append(i); } else p.append(el("span", "initiale", qui.nom[0].toUpperCase()));
  if (depose) p.append(el("span", "tampon" + (calme ? "" : " frappe"), `Dossier n° ${depose}`));
  a.append(p, el("h2", "", qui.nom));
  if (!j) { a.append(el("p", "", "Au guichet cette semaine, en sa qualité de dernier troll en titre.")); return; }
  a.append(el("p", "", `${s(j.n, "game")} de groupe, ${s(j.v, "victoire")}, ${j.titres ? s(j.titres, "titre") + " de troll" : "casier vierge"}.`));
  const x = Object.entries(j.champs).find(([c]) => c.toLowerCase() === champ.toLowerCase());
  if (x) { const [n, v, ...kda] = x[1]; a.append(el("p", "preuve", el("b", "", kda.join("/")), `${x[0]} : ${s(n, "game")}, ${s(v, "victoire")}`)); }
  else if (champ.length > 2) a.append(el("p", "", "Aucune game de groupe trouvée avec ce champion."));
}
const erreur = (t, ou) => { $("erreur").textContent = t; $("erreur").hidden = !t; if (ou) ou.focus(); };

// ---------- Connexion ----------
async function connexion() {
  memoire.ecrire("bureau-retour", 1);   // troll-du-mois/index.html sends the visitor straight back here
  const { error } = await sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + RELAIS } });
  if (error) { memoire.ecrire("bureau-retour", null); erreur("La connexion Discord ne répond pas, réessayer dans un instant."); }
}
function rendreCompte() {
  const c = $("compte"); c.replaceChildren();
  if (!session) return;
  const u = session.user.user_metadata || {}, b = el("button", "", "Déconnexion"); b.type = "button";
  b.addEventListener("click", () => sb.auth.signOut());
  c.append(`Connecté : ${u.custom_claims?.global_name || u.full_name || u.name || "compte Discord"}. `, b);
}

// ---------- Dossiers ----------
function piece(d) {
  const j = D.joueurs.find(x => x.nom === d.cible), quand = new Date(d.cree).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" });
  const titre = d.cible ? `${d.type === "champion" ? `${d.champion} par` : "Contre"} ${j ? j.nom : d.cible}` : TYPES[d.type].titre;
  const signe = "auteur" in d ? `Déposé par ${d.auteur || "un anonyme"}` : [d.anonyme ? "Anonyme" : "", d.publie ? "Visible dans le registre" : ""].filter(Boolean).join(". ");
  return el("article", "piece", el("header", "", el("span", "", `N° ${d.id}, le ${quand}`), el("b", d.statut, STATUTS[d.statut])),
    el("h3", "", titre), el("p", "", d.texte), d.reponse ? el("p", "reponse", d.reponse) : null, signe ? el("small", "", signe) : null);
}
async function lister(fonction, section) {
  const { data, error } = await sb.rpc(fonction);
  $("liste-" + section).replaceChildren(...(data || []).map(piece));
  $(section).hidden = !data?.length;
  return error;
}
const mesDossiers = () => session ? lister("mes_pleurs", "miens") : ($("miens").hidden = true);

async function deposer(e) {
  e?.preventDefault();
  if (!ouvert || enCours) return;
  erreur("");
  const j = vise() ? cible() : null, texte = $("texte").value.trim(), saisi = $("champion").value.trim();
  const champion = Object.keys(j?.champs || {}).find(c => c.toLowerCase() === saisi.toLowerCase()) || saisi;   // "yasuo" is filed under Yasuo
  if (vise() && !j) return erreur("Il manque le nom de l'accusé.", document.querySelector("[name=cible]"));
  if (type() === "champion" && !champion) return erreur("Il manque le champion.", $("champion"));
  if (texte.length < 3) return erreur("Il manque le texte. Même une plainte a besoin d'un motif.", $("texte"));
  if (!session) { memoire.ecrire("bureau-envoi", 1); return connexion(); }
  enCours = true; rendre();
  const { data, error } = await sb.rpc("deposer_pleur", { p_type: type(), p_texte: texte, p_cible: j?.nom ?? null, p_champion: type() === "champion" ? champion : null, p_anonyme: $("anonyme").checked });
  enCours = false;
  if (error) {
    rendre();
    return erreur(error.hint === "limite" ? "Dix dossiers aujourd'hui, le guichet ferme pour la journée. Revenir demain." : "Le dossier n'est pas parti, réessayer dans un instant. Le texte est gardé.");
  }
  depose = data; $("texte").value = ""; $("champion").value = ""; rendre(); mesDossiers();
  $("etat").textContent = `Dossier n° ${data} déposé. Sa suite s'affichera plus bas, dans Mes dossiers.`; $("etat").hidden = false;
  $(innerWidth <= 900 ? "etat" : "accuse").scrollIntoView({ block: "center", behavior: calme ? "auto" : "smooth" });
}

// ---------- Démarrage ----------
async function demarrer() {
  try { D = await (await fetch(RACINE + "donnees/dossiers.json", { cache: "no-cache" })).json(); } catch (e) { /* the form still takes ideas and opinions */ }
  const q = new URLSearchParams(location.search), b = memoire.lire("bureau") || {};
  const t0 = [q.get("type"), q.has("champion") ? "champion" : q.has("contre") ? "plainte" : null, b.type, "plainte"].find(t => TYPES[t]), c0 = q.get("contre") || b.cible;
  $("types").append(...Object.entries(TYPES).map(([k, t]) => option("type", k, k === t0, t.mot)));
  $("cibles").append(...D.joueurs.map((j, i) => option("cible", i, j.cle === c0, visage(j), j.nom)));
  $("champion").value = q.get("champion") || b.champion || ""; $("texte").value = b.texte || ""; $("anonyme").checked = !!b.anonyme;
  $("depot").addEventListener("input", () => { depose = null; erreur(""); rendre(); });
  $("depot").addEventListener("submit", deposer);
  rendre();
  const coche = document.querySelector("[name=cible]:checked")?.parentElement;   // on a phone the players scroll sideways: show the chosen one
  if (coche) $("cibles").scrollLeft = coche.offsetLeft - ($("cibles").clientWidth - coche.offsetWidth) / 2;
  const refus = /[#?&]error=/.test(location.hash + location.search);
  const ferme = t => { $("etat").textContent = t; $("etat").hidden = false; };
  if (!sb) return ferme("Le guichet ne répond pas. Réessayer plus tard.");
  session = (await sb.auth.getSession()).data.session;
  sb.auth.onAuthStateChange((ev, x) => { const avant = session?.user?.id; session = x; if (x?.user?.id !== avant) { rendreCompte(); rendre(); if (ouvert) setTimeout(mesDossiers); } });
  const pb = await lister("registre_pleurs", "registre");
  if (pb) return ferme(pb.code === "PGRST202" ? "Le guichet n'est pas encore ouvert. Revenir bientôt, les mouchoirs arrivent." : "Le guichet ne répond pas. Réessayer plus tard.");
  ouvert = true; rendreCompte(); rendre(); mesDossiers();
  const envoi = memoire.lire("bureau-envoi"); memoire.ecrire("bureau-envoi", null);
  if (refus) { history.replaceState(null, "", location.pathname); erreur("La connexion Discord n'a pas abouti, rien n'est parti."); }
  else if (envoi && session) deposer();   // login was one step of "se connecter et déposer"
}
demarrer();
}
