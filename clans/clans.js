// Le jeu des clans de locost.fr.
// Chaque équipe a une carte « clan » secrète (« Les persos qui ont perdu un bras »). À son tour, une équipe propose
// un perso à une équipe adverse, qui répond oui / non / ça se discute, ou tente de nommer son clan.
// Toute la logique vit dans la base Supabase (fonctions cl_*) : la page affiche l'état renvoyé par cl_etat et envoie
// les actions. Chaque joueur garde son jeton secret dans le localStorage (sessionStorage avec ?test : un onglet = un joueur).
(() => {
  "use strict";

  const cfg = window.TROLL_CONFIG || {};
  const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
  const AV = window.AVATARS;
  const app = document.getElementById("app");
  const reseau = document.getElementById("etat-ligne");
  const barreDroite = document.getElementById("barre-droite");

  // Les équipes : un nom, une couleur (classe CSS eq1..eq4).
  const EQUIPES = { 1: "Renards", 2: "Corbeaux", 3: "Tortues", 4: "Dragons" };
  const PAQUETS = { classique: "Classiques", deep: "Deep", meta: "Méta" };
  const REPONSES = { oui: "oui", non: "non", bof: "ça se discute", juste: "c'est ça !", faux: "raté", absent: "pas de réponse" };
  const ERREURS = {
    salle_inconnue: "Cette salle n'existe pas, ou plus (elles s'effacent après deux jours sans partie).",
    joueur_inconnu: "Ta place dans cette salle a disparu. Rejoins-la à nouveau.",
    exclu: "Tu as quitté cette salle, ou l'hôte t'en a sorti.",
    pseudo_invalide: "Choisis un pseudo de 1 à 20 caractères.",
    pseudo_pris: "Ce pseudo est déjà pris dans la salle.",
    salle_pleine: "La salle est pleine (16 joueurs).",
    pas_hote: "Seul l'hôte peut faire ça.",
    partie_en_cours: "Une manche est en cours.",
    pas_de_manche: "Aucune manche en cours.",
    pas_assez: "Il faut au moins deux équipes avec du monde dedans.",
    aucune_carte: "Aucune carte dans les paquets choisis.",
    pas_ton_tour: "Ce n'est pas au tour de ton équipe.",
    texte_invalide: "Écris quelque chose (pas un roman).",
    pas_soi: "Pas ta propre équipe.",
    cible_invalide: "Cette équipe n'est plus en jeu.",
    pas_a_toi: "Ce n'est pas à ton équipe de répondre.",
    reponse_invalide: "Réponse invalide.",
    plus_de_changement: "Trois cartes changées, ça suffit.",
    deja_interroge: "Trop tard : on vous a déjà interrogés sur cette carte.",
    equipe_invalide: "Cette équipe n'existe pas.",
    trop_de_salles: "Trop de salles créées en ce moment, réessaie plus tard.",
  };

  // ---------- Petits outils ----------

  // Crée un élément ; les textes passent toujours par des nœuds texte (pseudos, persos et clans viennent des joueurs).
  function el(tag, attrs, ...enfants) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : v);
    }
    for (const e of enfants.flat()) if (e != null && e !== false) n.append(e instanceof Node ? e : document.createTextNode(String(e)));
    return n;
  }

  // Avatar : le SVG est fabriqué par avatars.js à partir d'un simple numéro, jamais à partir d'un texte de joueur.
  function avatar(n, cls, o) {
    const d = el("span", { class: "avatar" + (cls ? " " + cls : "") });
    d.innerHTML = AV.svg(n, o);
    return d;
  }

  let toastMinuterie = 0;
  function toast(msg, type) {
    let t = document.querySelector(".toast");
    if (!t) { t = el("div", { class: "toast", role: "status", "aria-live": "polite" }); document.body.append(t); }
    t.textContent = msg;
    t.className = "toast visible" + (type === "ok" ? " ok" : "");
    clearTimeout(toastMinuterie);
    toastMinuterie = setTimeout(() => t.classList.remove("visible"), 3200);
  }

  async function rpc(nom, args) {
    if (!sb) throw new Error("Connexion à la base impossible.");
    const { data, error } = await sb.rpc(nom, args);
    if (error) {
      const m = (error.message || "").trim();
      const e = new Error(ERREURS[m] || "Erreur réseau, réessaie.");
      e.code = m;
      throw e;
    }
    return data;
  }

  const params = new URLSearchParams(location.search);
  const TEST = params.has("test");
  const BASE = "/clans/";
  const stock = () => (TEST ? sessionStorage : localStorage);
  const lire = (k, d) => { try { return stock().getItem(k) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { stock().setItem(k, v); } catch {} };
  const lireJetons = () => { try { return JSON.parse(lire("cl-jetons", "{}")) || {}; } catch { return {}; } };
  const garderJeton = (c, j) => { const t = lireJetons(); t[c] = j; ecrire("cl-jetons", JSON.stringify(t)); };
  const oublierJeton = c => { const t = lireJetons(); delete t[c]; ecrire("cl-jetons", JSON.stringify(t)); };
  const suffixe = TEST ? "&test" : "";
  const lien = c => `${location.origin}${BASE}?s=${c}`;
  const nettoyerCode = s => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);

  // ---------- Accueil : créer ou rejoindre ----------

  let code = nettoyerCode(params.get("s"));
  let jeton = code ? lireJetons()[code] : null;
  // Le bonhomme est partagé avec l'Undercover (même clé), pour ne pas le refaire.
  let monAvatar = Number(localStorage.getItem("uc-avatar") ?? AV.hasard()) || 0;

  function perso() {
    const tete = el("button", { class: "perso", type: "button", "aria-label": "Personnaliser mon bonhomme",
      onclick: () => personnaliser(n => tete.replaceChildren(avatar(n, "grand pop"), el("span", { class: "crayon", text: "✎" }))) },
      avatar(monAvatar, "grand"), el("span", { class: "crayon", text: "✎" }));
    return tete;
  }

  // Fenêtre de personnalisation : couleur, yeux, bouche, chapeau.
  function personnaliser(surValide) {
    let choix = AV.decoder(monAvatar);
    const fond = el("div", { class: "voile", onclick: e => { if (e.target === fond) fermer(); } });
    const apercu = el("div", { class: "perso-apercu" });
    const rangees = el("div", { class: "perso-rangees" });
    const RANGEES = [["c", "Couleur"], ["y", "Yeux"], ["b", "Bouche"], ["a", "Chapeau"]];
    const dessiner = () => {
      apercu.replaceChildren(avatar(AV.coder(choix), "grand pop"));
      rangees.replaceChildren(...RANGEES.map(([k, titre]) => el("div", { class: "perso-rangee" },
        el("div", { class: "etiquette", text: titre }),
        el("div", { class: "perso-options" }, AV.parties[k].map((v, i) => {
          const actif = choix[k] === i;
          const b = k === "c"
            ? el("button", { class: "pastille-couleur" + (actif ? " actif" : ""), type: "button", style: "background:" + v, "aria-label": "Couleur " + (i + 1) })
            : el("button", { class: "option" + (actif ? " actif" : ""), type: "button", title: v, "aria-label": v }, avatar(AV.coder({ ...choix, [k]: i }), "option-tete"));
          b.addEventListener("click", () => { choix = { ...choix, [k]: i }; dessiner(); });
          return b;
        })))));
    };
    const fermer = () => { fond.remove(); document.removeEventListener("keydown", echap); };
    const echap = e => { if (e.key === "Escape") fermer(); };
    document.addEventListener("keydown", echap);
    fond.append(el("div", { class: "fenetre", role: "dialog", "aria-modal": "true", "aria-label": "Personnaliser mon bonhomme" },
      el("div", { class: "fenetre-haut" }, apercu,
        el("button", { class: "petit", type: "button", text: "Au hasard", onclick: () => { choix = AV.decoder(AV.hasard()); dessiner(); } })),
      rangees,
      el("button", { class: "gros", type: "button", text: "C'est moi !", onclick: () => {
        monAvatar = AV.coder(choix);
        try { localStorage.setItem("uc-avatar", String(monAvatar)); } catch {}
        fermer(); surValide(monAvatar);
      } })));
    dessiner();
    document.body.append(fond);
  }

  function champPseudo(id) {
    return el("input", { id, class: "champ", type: "text", maxlength: 20, placeholder: "Ton pseudo", value: lire("cl-pseudo", "") || localStorage.getItem("uc-pseudo") || "",
      autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Pseudo" });
  }

  function logo() {
    return el("h1", { class: "logo logo-clans" }, el("span", { text: "Le jeu des" }), el("span", { text: "clans" }));
  }

  function vueAccueil() {
    barreDroite.textContent = "";
    app.replaceChildren(el("div", { class: "accueil" },
      el("div", { class: "accueil-titre" }, logo()),
      el("form", { class: "carte entree", onsubmit: creer },
        perso(),
        champPseudo("pseudo-creer"),
        el("button", { class: "gros", type: "submit", text: "Créer une salle" }),
        el("div", { class: "ou" }, el("span", { text: "ou rejoindre avec un code" })),
        el("div", { class: "ligne-code" },
          el("input", { id: "code-rejoindre", class: "champ code", type: "text", maxlength: 5, placeholder: "ABCDE", autocomplete: "off", autocapitalize: "characters", spellcheck: "false", "aria-label": "Code de la salle" }),
          el("button", { class: "moyen", type: "button", text: "Go", onclick: () => {
            const c = nettoyerCode(document.getElementById("code-rejoindre").value);
            if (c.length === 5) location.search = "?s=" + c + suffixe; else toast("Un code fait 5 caractères.");
          } })))));
  }

  function vueRejoindre(msg) {
    barreDroite.textContent = "salle " + code;
    app.replaceChildren(el("div", { class: "accueil" },
      el("div", { class: "accueil-titre" }, logo(),
        el("p", { class: "accroche" }, "On t'attend dans la salle ", el("b", { text: code }), ".")),
      el("form", { class: "carte entree", onsubmit: rejoindre },
        msg ? el("p", { class: "alerte", text: msg }) : null,
        perso(),
        champPseudo("pseudo-rejoindre"),
        el("button", { class: "gros", type: "submit", text: "Entrer dans la salle" }),
        el("a", { class: "discret", href: BASE + (TEST ? "?test" : ""), text: "Créer une autre salle" }))));
    setTimeout(() => document.getElementById("pseudo-rejoindre")?.focus(), 50);
  }

  async function creer(e) {
    e.preventDefault();
    const p = document.getElementById("pseudo-creer").value.trim();
    if (!p) return toast(ERREURS.pseudo_invalide);
    const b = e.submitter || e.target.querySelector("button[type=submit]");
    b.disabled = true;
    try {
      const r = await rpc("cl_creer", { p_pseudo: p, p_avatar: monAvatar });
      ecrire("cl-pseudo", p);
      code = r.code; jeton = r.jeton; garderJeton(code, jeton);
      history.replaceState(null, "", BASE + "?s=" + code + suffixe);
      demarrer();
    } catch (err) { toast(err.message); b.disabled = false; }
  }

  async function rejoindre(e) {
    e.preventDefault();
    const p = document.getElementById("pseudo-rejoindre").value.trim();
    if (!p) return toast(ERREURS.pseudo_invalide);
    const b = e.submitter || e.target.querySelector("button[type=submit]");
    b.disabled = true;
    try {
      const r = await rpc("cl_rejoindre", { p_code: code, p_pseudo: p, p_avatar: monAvatar });
      ecrire("cl-pseudo", p);
      jeton = r.jeton; garderJeton(code, jeton);
      demarrer();
    } catch (err) {
      if (err.code === "salle_inconnue") return vueRejoindre(err.message);
      toast(err.message); b.disabled = false;
    }
  }

  // ---------- Salle : synchronisation ----------

  let etat = null, signature = "", minuterie = 0, enCours = false, demarre = false;
  let carteVisible = false, carteCle = "", cleAction = "", modeClan = false, cibleChoisie = null;

  function demarrer() {
    demarre = true;
    signature = ""; cleAction = "";
    app.replaceChildren(el("p", { class: "note centre", text: "Connexion à la salle…" }));
    tick();
  }

  function planifier() {
    clearTimeout(minuterie);
    minuterie = setTimeout(tick, document.hidden ? 6000 : 1500);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && demarre) tick(); });

  async function tick() {
    if (enCours) return;
    enCours = true;
    try {
      const e = await rpc("cl_etat", { p_code: code, p_jeton: jeton });
      reseau.className = "reseau ok";
      reseau.title = "connecté";
      const s = JSON.stringify(e);
      if (s !== signature) { signature = s; etat = e; rendre(); }
    } catch (err) {
      if (["salle_inconnue", "joueur_inconnu", "exclu"].includes(err.code)) {
        oublierJeton(code); jeton = null; demarre = false;
        enCours = false;
        return vueRejoindre(err.message);
      }
      reseau.className = "reseau hs";
      reseau.title = "connexion perdue";
    }
    enCours = false;
    planifier();
  }

  async function agir(nom, args, bouton) {
    if (bouton) bouton.disabled = true;
    try {
      const r = await rpc(nom, Object.assign({ p_code: code, p_jeton: jeton }, args || {}));
      await tick();
      return r;
    } catch (err) {
      toast(err.message);
      if (bouton) bouton.disabled = false;
      return undefined;
    }
  }

  // ---------- Salle : affichage ----------

  const parId = id => etat.joueurs.find(j => j.id === id);
  const nomDe = id => parId(id)?.pseudo ?? "?";
  const estHote = () => etat.hote === etat.moi.id;
  const monEquipe = () => (etat.moi.en_jeu || etat.etat === "attente" ? etat.moi.equipe : null);
  const membres = e => etat.joueurs.filter(j => j.equipe === e && !j.parti && (etat.etat === "attente" || j.en_jeu));
  const enLice = () => (etat.ordre || []).filter(e => membres(e).length);
  const pastilleEquipe = (e, cls = "") => el("span", { class: `eq eq${e} ${cls}`.trim(), text: EQUIPES[e] });

  // Best score of the room wears the crown (ties share it).
  const meneurs = () => {
    const max = Math.max(0, ...etat.joueurs.map(j => j.score || 0));
    return new Set(max > 0 ? etat.joueurs.filter(j => j.score === max).map(j => j.id) : []);
  };
  // Faces react: the team being questioned sweats, the one that lost at the end is K.O.
  function bonhomme(j, cls = "") {
    if (!j) return avatar(0, cls);
    const interroge = etat.etat === "jeu" && etat.coup && etat.coup.a === j.equipe && j.en_jeu;
    const ko = etat.etat === "fin" && etat.gagnant && j.en_jeu && j.equipe !== etat.gagnant;
    const c = [cls, ko ? "ko" : "", interroge ? (etat.coup.genre === "clan" ? "accuse" : "inquiet") : ""].filter(Boolean).join(" ");
    return avatar(j.avatar, c, { ko, sueur: interroge, couronne: meneurs().has(j.id) });
  }
  const remplir = (zone, enfants) => zone.replaceChildren(...enfants.flat().filter(Boolean));

  function rendre() {
    const cc = etat.manche + ":" + (etat.moi.carte?.texte || "");
    if (carteCle !== cc) { carteCle = cc; carteVisible = false; }
    barreDroite.textContent = `salle ${etat.code}`;
    document.body.dataset.etat = etat.etat;

    let zones = app.querySelector(".salle");
    if (!zones) {
      zones = el("div", { class: "salle" },
        el("div", { class: "col-jeu" },
          el("section", { class: "z-tete" }),
          el("section", { class: "z-carte" }),
          el("section", { class: "z-action" }),
          el("section", { class: "z-enquete" })),
        el("div", { class: "col-table" },
          el("section", { class: "z-table" }),
          el("section", { class: "z-scores" }),
          el("section", { class: "z-pied" })));
      app.replaceChildren(zones);
      cleAction = "";
    }
    remplir(zones.querySelector(".z-tete"), tete());
    remplir(zones.querySelector(".z-carte"), carte());
    // La zone d'action n'est reconstruite que si sa clé change, pour ne pas effacer un perso en cours de frappe.
    const cle = cleZoneAction();
    if (cle !== cleAction) { cleAction = cle; remplir(zones.querySelector(".z-action"), action()); }
    remplir(zones.querySelector(".z-enquete"), enquete());
    remplir(zones.querySelector(".z-table"), table());
    remplir(zones.querySelector(".z-scores"), scores());
    remplir(zones.querySelector(".z-pied"), pied());
  }

  function tete() {
    const copier = el("button", { class: "petit", type: "button", text: "Copier le lien", onclick: async () => {
      try { await navigator.clipboard.writeText(lien(etat.code)); toast("Lien copié, colle-le sur Discord.", "ok"); }
      catch { prompt("Copie ce lien :", lien(etat.code)); }
    } });
    const etapes = { attente: "Salle d'attente", jeu: "Enquête", fin: "Résultats" };
    return [el("div", { class: "tete" },
      el("div", {},
        el("div", { class: "etiquette", text: "Code de la salle" }),
        el("div", { class: "code-salle", text: etat.code })),
      el("div", { class: "tete-boutons" },
        etat.etat !== "jeu" ? el("button", { class: "petit", type: "button", text: "Changer de tête", onclick: () => {
          monAvatar = parId(etat.moi.id)?.avatar ?? monAvatar;
          personnaliser(n => agir("cl_avatar", { p_avatar: n }));
        } }) : null,
        copier)),
      el("div", { class: "phase" },
        el("span", { class: "pastille-phase " + (etat.etat === "jeu" ? "indices" : etat.etat), text: etapes[etat.etat] }),
        etat.manche ? el("span", { class: "doux", text: `manche ${etat.manche}` }) : null,
        monEquipe() ? el("span", { class: "doux" }, "tu joues avec les ", pastilleEquipe(monEquipe(), "petite")) : null)];
  }

  // La carte du clan de mon équipe, à retourner d'un toucher (pratique en partage d'écran).
  function carte() {
    if (etat.etat === "attente") return [];
    const m = etat.moi;
    if (!m.en_jeu) return [el("p", { class: "note", text: "Tu es arrivé en pleine manche : tu regardes celle-ci, tu joues la suivante." })];
    const k = m.carte;
    if (!k) return [];
    const c = el("button", { class: "carte-secrete carte-clan eq-bord" + m.equipe + (carteVisible ? " ouverte" : ""), type: "button", "aria-pressed": String(carteVisible),
      onclick: () => { carteVisible = !carteVisible; c.classList.toggle("ouverte", carteVisible); c.setAttribute("aria-pressed", String(carteVisible)); } },
      el("span", { class: "dos" }, el("span", { class: "dos-motif" }), el("span", { class: "dos-texte", text: "Touche pour voir votre clan" })),
      el("span", { class: "face" },
        el("span", { class: "etiquette", text: "Le clan secret des " + EQUIPES[m.equipe] }),
        el("span", { class: "clan", text: k.texte }),
        k.exemples?.length ? el("span", { class: "exemples" }, "par exemple : ", k.exemples.join(", ")) : null,
        el("span", { class: "cacher", text: "touche pour cacher" })));
    const changer = m.peut_changer && etat.etat === "jeu" ? el("button", { class: "petit changer-mot", type: "button", text: "On connaît pas, autre carte",
      onclick: e => { carteVisible = true; agir("cl_changer_carte", null, e.currentTarget); } }) : null;
    return [c, changer];
  }

  function cleZoneAction() {
    const base = [etat.etat, etat.manche, etat.phase, etat.trait, etat.coup?.id, estHote(), monEquipe(), etat.moi.en_jeu];
    if (etat.etat !== "jeu") base.push(etat.nb_equipes, (etat.paquets || []).join(), etat.gagnant,
      etat.joueurs.map(j => j.id + j.equipe + j.avatar).join());
    if (etat.etat === "jeu") base.push(enLice().join());
    return JSON.stringify(base);
  }

  function action() {
    const moi = etat.moi, me = monEquipe();
    if (etat.etat === "attente") return [choixEquipe(), estHote() ? reglages("Lancer la partie")
      : el("div", { class: "carte action" }, el("p", { class: "action-titre" }, "On attend ", el("span", { class: "surligne", text: nomDe(etat.hote) })))];

    if (etat.etat === "fin") return [finManche(), estHote() ? [choixEquipe(), reglages("Nouvelle manche")]
      : [choixEquipe(), el("p", { class: "note" }, el("b", { text: nomDe(etat.hote) }), " peut relancer une manche.")]];

    const arret = estHote() ? el("button", { class: "petit", type: "button", text: "Arrêter la manche", onclick: e => {
      const b = e.currentTarget;
      if (b.dataset.arme) return agir("cl_arreter", null, b);
      b.dataset.arme = "1"; b.textContent = "Sûr ? Touche encore";
      setTimeout(() => { if (b.isConnected) { delete b.dataset.arme; b.textContent = "Arrêter la manche"; } }, 3000);
    } }) : null;
    const c = etat.coup;

    // Notre tour : proposer un perso, ou tenter le clan, à une équipe adverse.
    if (etat.phase === "question" && me && me === etat.trait && moi.en_jeu) {
      const adverses = enLice().filter(e => e !== me);
      if (!adverses.includes(cibleChoisie)) cibleChoisie = adverses[0];
      const champ = el("input", { class: "champ", type: "text", maxlength: modeClan ? 80 : 40, autocomplete: "off", spellcheck: "false",
        placeholder: modeClan ? "Leur clan, selon vous" : "Un perso (ex. Zoro)", "aria-label": modeClan ? "Le clan" : "Un perso" });
      const bascule = (v) => { modeClan = v; cleAction = ""; rendre(); };
      setTimeout(() => champ.focus(), 30);
      return [el("form", { class: "carte action a-toi", onsubmit: e => { e.preventDefault(); const t = champ.value.trim(); if (t) agir("cl_demander", { p_a: cibleChoisie, p_texte: t, p_clan: modeClan }, e.submitter); } },
        el("p", { class: "action-titre", text: "À vous de jouer !" }),
        adverses.length > 1 ? el("div", { class: "choix-cible" }, el("span", { class: "etiquette", text: "On interroge" }),
          el("div", { class: "paquets" }, adverses.map(e => el("button", { class: `paquet eq-choix eq${e}` + (e === cibleChoisie ? " actif" : ""), type: "button",
            onclick: () => { cibleChoisie = e; cleAction = ""; rendre(); } }, EQUIPES[e])))) : null,
        el("div", { class: "onglets" },
          el("button", { class: "onglet" + (!modeClan ? " actif" : ""), type: "button", text: "Proposer un perso", onclick: () => bascule(false) }),
          el("button", { class: "onglet" + (modeClan ? " actif" : ""), type: "button", text: "Deviner leur clan", onclick: () => bascule(true) })),
        modeClan ? el("p", { class: "doux petit-texte", text: "Raté = votre tour est perdu." }) : null,
        el("div", { class: "ligne-code" }, champ, el("button", { class: "moyen", type: "submit", text: modeClan ? "Tenter" : "Demander" })),
        arret)];
    }

    // On nous interroge : on répond selon notre carte.
    if ((etat.phase === "reponse" || etat.phase === "verdict") && me && c?.a === me && moi.en_jeu) {
      const rep = (r, cls, txt) => el("button", { class: "rep " + cls, type: "button", text: txt, onclick: e => agir("cl_repondre", { p_reponse: r }, e.currentTarget) });
      const qui = el("span", { class: "doux" }, nomDe(c.joueur), " (", pastilleEquipe(c.de, "petite"), ")");
      const rappel = moi.carte ? el("p", { class: "rappel" }, el("span", { class: "etiquette", text: "Votre clan" }), el("b", { text: moi.carte.texte })) : null;
      if (etat.phase === "reponse") return [el("div", { class: "carte action a-toi" },
        el("p", { class: "etiquette" }, "On vous demande"),
        el("p", { class: "question" }, el("b", { text: c.texte }), " ?"),
        el("p", { class: "petit-texte" }, qui, " veut savoir si ce perso est dans votre clan."), rappel,
        el("div", { class: "reps" }, rep("oui", "oui", "Oui"), rep("non", "non", "Non"), rep("bof", "bof", "Ça se discute")), arret)];
      return [el("div", { class: "carte action a-toi verdict" },
        el("p", { class: "etiquette" }, "Ils tentent leur chance"),
        el("p", { class: "question" }, "« ", el("b", { text: c.texte }), " »"),
        el("p", { class: "petit-texte" }, qui, " pense que c'est votre clan. Soyez fair-play."), rappel,
        el("div", { class: "reps" }, rep("juste", "oui", "C'est ça !"), rep("faux", "non", "Raté")), arret)];
    }

    // Sinon on regarde.
    let titre;
    if (etat.phase === "question") titre = ["Les ", pastilleEquipe(etat.trait), " réfléchissent…"];
    else if (etat.phase === "reponse") titre = ["Les ", pastilleEquipe(c.de), " demandent ", el("b", { text: c.texte }), " aux ", pastilleEquipe(c.a)];
    else titre = ["Les ", pastilleEquipe(c.de), " pensent que le clan des ", pastilleEquipe(c.a), " c'est « ", el("b", { text: c.texte }), " »"];
    const qui = etat.phase === "question" ? membres(etat.trait) : membres(c.a);
    return [el("div", { class: "carte action" },
      el("p", { class: "action-titre spectateur" }, ...titre),
      el("div", { class: "au-micro" }, qui.map(j => bonhomme(j, "taille-m parle"))),
      arret)];
  }

  function finManche() {
    const g = etat.gagnant;
    const gagnants = g ? membres(g) : [];
    const dernier = [...(etat.coups || [])].reverse().find(k => k.reponse === "juste");
    return el("div", { class: "carte fin" + (g ? " eq-haut" + g : "") },
      el("p", { class: "fin-titre" }, g ? [pastilleEquipe(g), " gagnent !"] : "Manche arrêtée"),
      g ? el("div", { class: "podium" }, gagnants.map(j => el("div", { class: "gagnant" }, bonhomme(j, "taille-m saute"), el("span", { text: j.pseudo })))) : null,
      dernier ? el("p", { class: "doux" }, "Ils ont trouvé le clan des ", pastilleEquipe(dernier.a, "petite"), " : « ", el("b", { text: dernier.texte }), " »") : null,
      el("div", { class: "cartes-fin" }, (etat.ordre || []).map(e => el("div", { class: `mot-fin eq-fond${e}` },
        el("span", { class: "etiquette", text: "Clan des " + EQUIPES[e] }),
        el("b", { text: etat.cartes?.[e] || "?" })))));
  }

  // Tout le monde choisit son équipe en dehors des manches.
  function choixEquipe() {
    const me = etat.moi.equipe;
    return el("div", { class: "carte action" },
      el("p", { class: "action-titre", text: "Les équipes" }),
      el("div", { class: "equipes" }, Array.from({ length: etat.nb_equipes }, (_, i) => i + 1).map(e => {
        const m = etat.joueurs.filter(j => j.equipe === e && !j.parti);
        return el("button", { class: `equipe eq-bord${e}` + (e === me ? " mienne" : ""), type: "button", "aria-pressed": String(e === me),
          onclick: e === me ? null : ev => agir("cl_equipe", { p_equipe: e }, ev.currentTarget) },
          pastilleEquipe(e),
          el("span", { class: "equipe-tetes" }, m.length ? m.map(j => avatar(j.avatar, "mini")) : el("span", { class: "doux petit-texte", text: "personne" })),
          el("span", { class: "doux petit-texte", text: e === me ? "ton équipe" : "rejoindre" }));
      })));
  }

  // Réglages de l'hôte : nombre d'équipes, paquets de cartes, mélange, lancement.
  function reglages(libelle) {
    const remplies = new Set(etat.joueurs.filter(j => !j.parti && j.equipe <= etat.nb_equipes).map(j => j.equipe)).size;
    const paquets = new Set(etat.paquets || []);
    let souci = "";
    if (remplies < 2) souci = etat.joueurs.filter(j => !j.parti).length < 2 ? "Il faut au moins deux joueurs. Envoie le lien !" : "Toutes les équipes ne peuvent pas être vides… sauf une. Répartissez-vous.";
    if (!paquets.size) souci = souci || "Choisis au moins un paquet de cartes.";
    const envoyer = (n, pq) => agir("cl_config", { p_equipes: n, p_paquets: pq });
    const n = etat.nb_equipes;
    return el("div", { class: "carte action reglages" },
      el("p", { class: "action-titre", text: "Réglages" }),
      el("div", { class: "pas" }, el("span", { class: "doux", text: "Nombre d'équipes" }),
        el("div", { class: "compteur" },
          el("button", { type: "button", "aria-label": "moins", text: "−", disabled: n <= 2, onclick: () => envoyer(n - 1, [...paquets]) }),
          el("b", { text: String(n) }),
          el("button", { type: "button", "aria-label": "plus", text: "+", disabled: n >= 4, onclick: () => envoyer(n + 1, [...paquets]) }))),
      el("div", { class: "etiquette", text: "Paquets de cartes" }),
      el("div", { class: "paquets" }, (etat.paquets_dispo || []).map(p => el("button", {
        class: "paquet" + (paquets.has(p.paquet) ? " actif" : ""), type: "button", "aria-pressed": String(paquets.has(p.paquet)),
        onclick: () => { const s = new Set(paquets); s.has(p.paquet) ? s.delete(p.paquet) : s.add(p.paquet); envoyer(n, [...s]); } },
        PAQUETS[p.paquet] || p.paquet, el("small", { text: String(p.n) })))),
      el("button", { class: "petit", type: "button", text: "Mélanger les équipes", onclick: e => agir("cl_melanger", null, e.currentTarget) }),
      souci ? el("p", { class: "doux resume", text: souci }) : null,
      el("button", { class: "gros", type: "button", text: libelle, disabled: !!souci, onclick: e => agir("cl_lancer", null, e.currentTarget) }));
  }

  // Le carnet d'enquête : pour chaque équipe, les persos proposés et ce qu'elle a répondu.
  function enquete() {
    if (etat.etat === "attente") return [];
    const coups = etat.coups || [];
    const fiches = (etat.ordre || []).map(e => {
      const sur = coups.filter(k => k.a === e && k.genre !== "passe");
      const attente = etat.coup && etat.coup.a === e ? etat.coup : null;
      const moi = e === monEquipe();
      return el("div", { class: `carte fiche eq-haut${e}` },
        el("div", { class: "fiche-titre" }, el("span", {}, "Le clan des ", pastilleEquipe(e)), moi ? el("span", { class: "badge moi", text: "vous" }) : null,
          etat.etat === "fin" && etat.cartes?.[e] ? el("span", { class: "doux petit-texte fiche-carte", text: etat.cartes[e] }) : null),
        sur.length ? el("ul", { class: "indices" }, sur.map(k => el("li", { class: `indice genre-${k.genre} ${k.reponse || "attente"}` },
          k.genre === "clan" ? el("span", { class: "tag-clan", text: "clan ?" }) : null,
          el("span", { class: "indice-texte", text: k.texte }),
          el("span", { class: "indice-rep", text: k.reponse ? REPONSES[k.reponse] : "…" })))) : el("p", { class: "doux petit-texte", text: moi ? "Personne ne vous a encore cuisinés." : "Aucune question pour l'instant." }));
    });
    return [el("div", { class: "titre-section" }, el("span", { text: "Carnet d'enquête" })), ...fiches];
  }

  function table() {
    const enJeu = etat.etat !== "attente";
    const liste = etat.joueurs.filter(j => !j.parti || (enJeu && j.en_jeu));
    const groupes = enJeu ? (etat.ordre || []) : Array.from({ length: etat.nb_equipes }, (_, i) => i + 1);
    const tuile = j => {
      const badges = [];
      if (j.id === etat.hote) badges.push(el("span", { class: "badge hote", text: "hôte" }));
      if (enJeu && !j.en_jeu) badges.push(el("span", { class: "badge", text: "spectateur" }));
      if (j.parti) badges.push(el("span", { class: "badge", text: "parti" }));
      const kick = estHote() && j.id !== etat.moi.id && !j.parti ? el("button", { class: "exclure", type: "button", text: "×", "aria-label": "Exclure " + j.pseudo,
        onclick: e => {
          const b = e.currentTarget;
          if (b.dataset.arme) return agir("cl_exclure", { p_joueur: j.id }, b);
          b.dataset.arme = "1"; b.textContent = "exclure ?";
          setTimeout(() => { if (b.isConnected) { delete b.dataset.arme; b.textContent = "×"; } }, 3000);
        } }) : null;
      return el("li", { class: "joueur" + (j.en_ligne ? "" : " absent") + (j.parti ? " mort" : "") },
        el("div", { class: "joueur-haut" }, bonhomme(j),
          el("div", { class: "joueur-infos" }, el("div", { class: "nom", text: j.pseudo }), badges.length ? el("div", { class: "badges" }, badges) : null),
          kick));
    };
    const blocs = groupes.map(e => {
      const m = liste.filter(j => j.equipe === e && (!enJeu || j.en_jeu));
      const trait = etat.etat === "jeu" && (etat.phase === "question" ? etat.trait === e : etat.coup?.a === e);
      return el("div", { class: "groupe" + (trait ? " a-la-main" : "") },
        el("div", { class: "groupe-titre" }, pastilleEquipe(e), trait ? el("span", { class: "doux petit-texte", text: etat.phase === "question" ? "a la main" : "répond" }) : null),
        m.length ? el("ol", { class: "joueurs" }, m.map(tuile)) : el("p", { class: "doux petit-texte", text: "personne" }));
    });
    const spect = enJeu ? liste.filter(j => !j.en_jeu) : [];
    return [el("div", { class: "titre-section" }, el("span", { text: "Dans la salle" }), el("small", { text: String(etat.joueurs.filter(j => !j.parti).length) })),
      ...blocs, spect.length ? el("ol", { class: "joueurs" }, spect.map(tuile)) : null];
  }

  function scores() {
    if (!etat.manche || !etat.joueurs.some(j => j.score > 0)) return [];
    const tri = etat.joueurs.filter(j => !j.parti || j.score > 0).slice().sort((a, b) => b.score - a.score);
    return [el("details", { class: "carte douce scores", open: etat.etat === "fin" },
      el("summary", { text: "Clans trouvés" }),
      el("ol", {}, tri.map(j => el("li", {}, bonhomme(j, "mini"), el("span", { text: j.pseudo }), el("b", { text: String(j.score) })))))];
  }

  function pied() {
    return [
      TEST ? el("button", { class: "petit test", type: "button", text: "+ Ouvrir un joueur de plus (onglet)", onclick: () => window.open(lien(etat.code) + "&test", "_blank", "noopener") }) : null,
      el("button", { class: "discret", type: "button", text: "Quitter la salle", onclick: async e => {
        const b = e.currentTarget;
        if (!b.dataset.arme) { b.dataset.arme = "1"; b.textContent = "Sûr ? Touche encore pour quitter"; return setTimeout(() => { if (b.isConnected) { delete b.dataset.arme; b.textContent = "Quitter la salle"; } }, 3000); }
        try { await rpc("cl_quitter", { p_code: code, p_jeton: jeton }); } catch {}
        oublierJeton(code); location.href = BASE + (TEST ? "?test" : "");
      } })];
  }

  // ---------- Démarrage ----------

  if (!sb) app.replaceChildren(el("p", { class: "alerte", text: "Connexion à la base impossible. Recharge la page." }));
  else if (code && jeton) demarrer();
  else if (code) vueRejoindre();
  else vueAccueil();
})();
