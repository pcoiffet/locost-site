// Undercover en ligne de locost.fr.
// Toute la logique (rôles, mots, ordre de parole, votes, victoire) vit dans la base Supabase (fonctions uc_*) :
// la page affiche l'état renvoyé par uc_etat et envoie les actions. Chaque joueur garde son jeton secret
// dans le localStorage, ce qui permet de recharger la page ou de revenir dans la salle sans rien perdre.
(() => {
  "use strict";

  const cfg = window.TROLL_CONFIG || {};
  const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
  const AV = window.AVATARS;
  const app = document.getElementById("app");
  const reseau = document.getElementById("etat-ligne");
  const barreDroite = document.getElementById("barre-droite");

  const ROLES = { civil: "Civil", undercover: "Undercover", white: "Mister White" };
  const ROLES_ARTICLE = { civil: "un civil", undercover: "l'undercover", white: "Mister White" };
  const PAQUETS = { classique: "Classiques", lol: "League of Legends", groupe: "Vannes du groupe", anime: "Animés" };
  const ERREURS = {
    salle_inconnue: "Cette salle n'existe pas, ou plus (elles s'effacent après deux jours sans partie).",
    joueur_inconnu: "Ta place dans cette salle a disparu. Rejoins-la à nouveau.",
    exclu: "Tu as quitté cette salle, ou l'hôte t'en a sorti.",
    pseudo_invalide: "Choisis un pseudo de 1 à 20 caractères.",
    pseudo_pris: "Ce pseudo est déjà pris dans la salle.",
    salle_pleine: "La salle est pleine (20 joueurs).",
    pas_hote: "Seul l'hôte peut faire ça.",
    partie_en_cours: "Une manche est en cours.",
    pas_de_manche: "Aucune manche en cours.",
    pas_assez: "Il faut au moins 3 joueurs.",
    trop_d_imposteurs: "Trop d'imposteurs pour ce nombre de joueurs.",
    aucun_mot: "Aucun mot dans les paquets choisis.",
    pas_ton_tour: "Ce n'est pas ton tour.",
    indice_invalide: "Un indice de 1 à 40 caractères.",
    mot_interdit: "Tu ne peux pas donner ton propre mot, petit malin.",
    pas_de_vote: "Le vote est fermé.",
    elimine: "Tu es éliminé : plus le droit de voter.",
    pas_soi: "Pas toi-même.",
    cible_invalide: "On ne peut pas voter pour ce joueur.",
    pas_a_toi: "Ce n'est pas à toi de deviner.",
    trop_de_salles: "Trop de salles créées en ce moment, réessaie plus tard.",
  };

  // ---------- Petits outils ----------

  // Crée un élément ; les textes passent toujours par des nœuds texte (pseudos et indices viennent des joueurs).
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

  // Mode test (/undercover/test/) : chaque onglet est un joueur différent (jetons dans sessionStorage),
  // pour tester une partie seul en ouvrant plusieurs onglets.
  const TEST = !!window.UC_TEST;
  const BASE = TEST ? "/undercover/test/" : "/undercover/";
  const stock = () => (TEST ? sessionStorage : localStorage);
  const lire = (k, d) => { try { return stock().getItem(k) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { stock().setItem(k, v); } catch {} };
  const lireJetons = () => { try { return JSON.parse(lire("uc-jetons", "{}")) || {}; } catch { return {}; } };
  const garderJeton = (c, j) => { const t = lireJetons(); t[c] = j; ecrire("uc-jetons", JSON.stringify(t)); };
  const oublierJeton = c => { const t = lireJetons(); delete t[c]; ecrire("uc-jetons", JSON.stringify(t)); };
  const lien = c => `${location.origin}${BASE}?s=${c}`;
  const nettoyerCode = s => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);

  // ---------- Accueil : créer ou rejoindre ----------

  let code = nettoyerCode(new URLSearchParams(location.search).get("s"));
  let jeton = code ? lireJetons()[code] : null;
  let monAvatar = Number(lire("uc-avatar", String(AV.hasard()))) || 0;


  // Le bonhomme : un gros avatar à toucher, qui ouvre la fenêtre de personnalisation.
  function perso(surValide) {
    const tete = el("button", { class: "perso", type: "button", "aria-label": "Personnaliser mon bonhomme",
      onclick: () => personnaliser(n => { tete.replaceChildren(avatar(n, "grand pop"), el("span", { class: "crayon", text: "✎" })); if (surValide) surValide(n); }) },
      avatar(monAvatar, "grand"), el("span", { class: "crayon", text: "✎" }));
    return tete;
  }

  // Fenêtre de personnalisation : couleur, yeux, bouche, chapeau ; chaque choix est montré sur le bonhomme lui-même.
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
        monAvatar = AV.coder(choix); ecrire("uc-avatar", String(monAvatar)); fermer(); surValide(monAvatar);
      } })));
    dessiner();
    document.body.append(fond);
  }

  function champPseudo(id) {
    return el("input", { id, class: "champ", type: "text", maxlength: 20, placeholder: "Ton pseudo", value: lire("uc-pseudo", ""),
      autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Pseudo" });
  }

  function logo() {
    return el("h1", { class: "logo" }, el("span", { text: "Under" }), el("span", { text: "cover" }));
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
            if (c.length === 5) location.search = "?s=" + c; else toast("Un code fait 5 caractères.");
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
        el("a", { class: "discret", href: BASE, text: "Créer une autre salle" }))));
    setTimeout(() => document.getElementById("pseudo-rejoindre")?.focus(), 50);
  }

  async function creer(e) {
    e.preventDefault();
    const p = document.getElementById("pseudo-creer").value.trim();
    if (!p) return toast(ERREURS.pseudo_invalide);
    const b = e.submitter || e.target.querySelector("button[type=submit]");
    b.disabled = true;
    try {
      const r = await rpc("uc_creer", { p_pseudo: p, p_avatar: monAvatar });
      ecrire("uc-pseudo", p);
      code = r.code; jeton = r.jeton; garderJeton(code, jeton);
      history.replaceState(null, "", BASE + "?s=" + code);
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
      const r = await rpc("uc_rejoindre", { p_code: code, p_pseudo: p, p_avatar: monAvatar });
      ecrire("uc-pseudo", p);
      jeton = r.jeton; garderJeton(code, jeton);
      demarrer();
    } catch (err) {
      if (err.code === "salle_inconnue") return vueRejoindre(err.message);
      toast(err.message); b.disabled = false;
    }
  }

  // ---------- Salle : synchronisation ----------

  let etat = null, signature = "", minuterie = 0, enCours = false, demarre = false;
  let carteVisible = false, carteManche = 0, cleAction = "", annonceVue = "";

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
      const e = await rpc("uc_etat", { p_code: code, p_jeton: jeton });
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

  // Action d'un joueur : on bloque le bouton, on envoie, puis on relit l'état tout de suite.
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
  const vivants = () => etat.joueurs.filter(j => j.en_jeu && j.vivant);
  const estHote = () => etat.hote === etat.moi.id;
  const enPartie = () => ["indices", "vote", "white"].includes(etat.etat);

  // Best score of the room wears the crown (ties share it).
  const meneurs = () => {
    const max = Math.max(0, ...etat.joueurs.map(j => j.score || 0));
    return new Set(max > 0 ? etat.joueurs.filter(j => j.score === max).map(j => j.id) : []);
  };
  // Player's face reacts to the game: K.O. once out, sweating during the vote, crowned if leading.
  function bonhomme(j, cls = "") {
    if (!j) return avatar(0, cls);
    const enJeu = enPartie() || etat.etat === "fin";
    const ko = enJeu && j.en_jeu && (!j.vivant || j.parti);
    const sueur = etat.etat === "vote" && j.en_jeu && j.vivant;
    const accuse = sueur && etat.mon_vote === j.id;
    const c = [cls, ko ? "ko" : "", sueur ? (accuse ? "accuse" : "inquiet") : ""].filter(Boolean).join(" ");
    return avatar(j.avatar, c, { ko, sueur, couronne: meneurs().has(j.id) });
  }
  const remplir = (zone, enfants) => zone.replaceChildren(...enfants.flat().filter(Boolean));

  function rendre() {
    if (carteManche !== etat.manche) { carteManche = etat.manche; carteVisible = false; }
    barreDroite.textContent = `salle ${etat.code}`;
    document.body.dataset.etat = etat.etat;

    // Les zones sans champ de saisie sont reconstruites à chaque changement ;
    // la zone d'action ne l'est que si sa clé change, pour ne pas effacer un indice en cours de frappe.
    let zones = app.querySelector(".salle");
    if (!zones) {
      zones = el("div", { class: "salle" },
        el("div", { class: "col-jeu" },
          el("section", { class: "z-tete" }),
          el("section", { class: "z-carte" }),
          el("section", { class: "z-annonce", "aria-live": "polite" }),
          el("section", { class: "z-action" })),
        el("div", { class: "col-table" },
          el("section", { class: "z-table" }),
          el("section", { class: "z-scores" }),
          el("section", { class: "z-pied" })));
      app.replaceChildren(zones);
      cleAction = "";
    }
    remplir(zones.querySelector(".z-tete"), tete());
    remplir(zones.querySelector(".z-carte"), carte());
    remplir(zones.querySelector(".z-annonce"), annonce());
    const cle = cleZoneAction();
    if (cle !== cleAction) { cleAction = cle; remplir(zones.querySelector(".z-action"), action()); }
    else majAction(zones.querySelector(".z-action"));
    remplir(zones.querySelector(".z-table"), table());
    remplir(zones.querySelector(".z-scores"), scores());
    remplir(zones.querySelector(".z-pied"), pied());
  }

  function tete() {
    const copier = el("button", { class: "petit", type: "button", text: "Copier le lien", onclick: async () => {
      try { await navigator.clipboard.writeText(lien(etat.code)); toast("Lien copié, colle-le sur Discord.", "ok"); }
      catch { prompt("Copie ce lien :", lien(etat.code)); }
    } });
    const etapes = { attente: "Salle d'attente", indices: "Indices", vote: etat.scrutin === 2 ? "Second vote" : "Vote", white: "Dernière chance", fin: "Résultats" };
    return [el("div", { class: "tete" },
      el("div", {},
        el("div", { class: "etiquette", text: "Code de la salle" }),
        el("div", { class: "code-salle", text: etat.code })),
      el("div", { class: "tete-boutons" },
        etat.etat === "attente" || etat.etat === "fin" ? el("button", { class: "petit", type: "button", text: "Changer de tête", onclick: () => {
          monAvatar = parId(etat.moi.id)?.avatar ?? monAvatar;
          personnaliser(n => agir("uc_avatar", { p_avatar: n }));
        } }) : null,
        copier)),
      el("div", { class: "phase" },
        el("span", { class: "pastille-phase " + etat.etat, text: etapes[etat.etat] }),
        etat.manche ? el("span", { class: "doux", text: `manche ${etat.manche}${enPartie() ? ` · tour ${etat.tour}` : ""}` }) : null)];
  }

  function carte() {
    const m = etat.moi;
    const jm = parId(m.id);
    if (etat.etat === "attente") return [];
    if (!jm?.en_jeu) return [el("p", { class: "note", text: "Tu es arrivé en pleine manche : tu regardes celle-ci, tu joues la suivante." })];
    const white = m.role === "white" && !m.mot;
    const face = white
      ? [el("span", { class: "etiquette", text: "Tu es" }), el("span", { class: "mot", text: "Mister White" })]
      : [el("span", { class: "etiquette", text: "Ton mot secret" }), el("span", { class: "mot", text: m.mot || "?" }),
         m.role && etat.etat === "fin" ? el("span", { class: "doux", text: "Tu étais " + ROLES_ARTICLE[m.role] + "." }) : null];
    const c = el("button", { class: "carte-secrete" + (carteVisible ? " ouverte" : "") + (white ? " blanche" : ""), type: "button", "aria-pressed": String(carteVisible),
      onclick: () => { carteVisible = !carteVisible; c.classList.toggle("ouverte", carteVisible); c.setAttribute("aria-pressed", String(carteVisible)); } },
      el("span", { class: "dos" }, el("span", { class: "dos-motif" }), el("span", { class: "dos-texte", text: "Touche pour voir ton mot" })),
      el("span", { class: "face" }, ...face, el("span", { class: "cacher", text: "touche pour cacher" })));
    return [c, estHote() && enPartie() ? changerMot() : null];
  }

  // Host only: drop this word and start a new round right away (no points given).
  let motArme = 0;
  function changerMot() {
    const arme = Date.now() - motArme < 3000;
    return el("button", { class: "petit changer-mot" + (arme ? " arme" : ""), type: "button",
      text: arme ? "Sûr ? Touche encore" : "Changer de mot",
      onclick: e => {
        if (Date.now() - motArme < 3000) { motArme = 0; return agir("uc_changer_mot", null, e.currentTarget); }
        motArme = Date.now();
        const b = e.currentTarget;
        b.classList.add("arme"); b.textContent = "Sûr ? Touche encore";
        setTimeout(() => { if (b.isConnected && Date.now() - motArme >= 3000) { b.classList.remove("arme"); b.textContent = "Changer de mot"; } }, 3050);
      } });
  }

  function annonce() {
    const d = etat.dernier;
    if (!d || d.manche !== etat.manche) return [];
    const blocs = [];
    let visuel = null;
    if (d.change) {
      if (etat.etat !== "indices" || etat.tour !== 1) return [];
      blocs.push(el("p", { class: "annonce-titre", text: "Nouveau mot !" }),
        el("p", {}, nomDe(etat.hote), " a zappé « ", el("b", { text: d.civil || "?" }), " » / « ", el("b", { text: d.undercover || "?" }), " »."));
    } else if (d.egalite) {
      blocs.push(el("p", { class: "annonce-titre", text: "Égalité !" }),
        el("p", {}, (d.candidats || []).map(nomDe).join(" et "), " sont à égalité. Second vote, entre eux seulement."));
    } else if (d.pseudo) {
      visuel = avatar(parId(d.id)?.avatar ?? 0, "taille-m ko", { ko: true });
      blocs.push(el("p", { class: "annonce-titre" }, d.pseudo, d.parti ? " est parti" : " est éliminé"),
        el("p", {}, "C'était ", el("span", { class: "role " + d.role, text: ROLES_ARTICLE[d.role] || "?" }), "."));
      if (d.hasard) blocs.push(el("p", { class: "doux", text: "Encore une égalité : le sort a tranché." }));
      if (d.devine != null) blocs.push(el("p", {}, "Mister White a tenté « ", el("b", { text: d.devine }), " » : ",
        el("b", { class: d.juste ? "vert" : "rouge", text: d.juste ? "c'était ça !" : "raté." })));
    }
    if (d.votes?.length) blocs.push(el("p", { class: "votes" }, d.votes.map(v => `${nomDe(v.de)} → ${nomDe(v.pour)}`).join("   ·   ")));
    if (!blocs.length) return [];
    const cle = JSON.stringify(d);
    const neuf = cle !== annonceVue;
    annonceVue = cle;
    return [el("div", { class: "annonce" + (neuf ? " neuve" : "") }, visuel, el("div", {}, ...blocs))];
  }

  function cleZoneAction() {
    const base = [etat.etat, etat.manche, etat.tour, etat.scrutin, etat.parleur, etat.hote === etat.moi.id, etat.moi.vivant];
    if (etat.etat === "attente" || etat.etat === "fin")
      base.push(etat.nb_under, etat.nb_white, (etat.paquets || []).join(), etat.joueurs.filter(j => !j.parti).length, etat.gagnant);
    if (etat.etat === "indices") base.push(parId(etat.parleur)?.avatar);
    if (etat.etat === "vote") base.push(etat.mon_vote, vivants().map(j => j.id + j.avatar).join());
    if (etat.etat === "white") base.push(etat.dernier?.id);
    return JSON.stringify(base);
  }

  // Ce qui bouge sans reconstruire la zone d'action (compteur de votes).
  function majAction(zone) {
    const c = zone.querySelector(".compte");
    if (c) c.textContent = compteVotes();
  }
  const compteVotes = () => { const v = vivants(); return `${v.filter(j => j.a_vote).length} / ${v.length} ont voté`; };

  function action() {
    const moi = etat.moi;
    const jm = parId(moi.id);
    switch (etat.etat) {
      case "attente": return estHote() ? reglages("Lancer la partie") : [el("div", { class: "carte action" },
        el("p", { class: "action-titre" }, "On attend ", el("span", { class: "surligne", text: nomDe(etat.hote) })))];

      case "indices": {
        if (etat.parleur === moi.id) {
          const champ = el("input", { class: "champ", type: "text", maxlength: 40, placeholder: "Ton indice", autocomplete: "off", spellcheck: "false", "aria-label": "Ton indice" });
          setTimeout(() => champ.focus(), 30);
          return [el("form", { class: "carte action a-toi", onsubmit: e => { e.preventDefault(); const t = champ.value.trim(); if (t) agir("uc_indice", { p_texte: t }, e.submitter); } },
            el("p", { class: "action-titre", text: "À toi de parler !" }),
            el("p", { class: "doux", text: "Par pitié, sois pas trop OBVIOUS." }),
            el("div", { class: "ligne-code" }, champ, el("button", { class: "moyen", type: "submit", text: "Envoyer" })))];
        }
        const p = parId(etat.parleur);
        return [el("div", { class: "carte action" },
          el("div", { class: "au-micro" }, bonhomme(p, "taille-m parle"),
            el("div", {}, el("div", { class: "etiquette", text: "Au micro" }), el("div", { class: "action-titre", text: p?.pseudo ?? "?" }))))];
      }

      case "vote": {
        const hote = estHote() ? el("button", { class: "petit", type: "button", text: "Clore le vote", onclick: e => agir("uc_clore_vote", null, e.currentTarget) }) : null;
        if (!jm?.en_jeu || !moi.vivant) return [el("div", { class: "carte action" },
          el("p", { class: "action-titre", text: "Regarde-les s'accuser" }), el("p", { class: "compte doux", text: compteVotes() }), hote)];
        const cibles = vivants().filter(j => j.id !== moi.id && (!etat.egalite || etat.egalite.includes(j.id)));
        return [el("div", { class: "carte action" },
          el("p", { class: "action-titre", text: etat.scrutin === 2 ? "Départagez-les !" : "Qui est l'intrus ?" }),
          el("div", { class: "cibles" }, cibles.map(j => el("button", { class: "cible" + (etat.mon_vote === j.id ? " choisie" : ""), type: "button",
            onclick: e => agir("uc_voter", { p_cible: j.id }, e.currentTarget) }, bonhomme(j), el("span", { text: j.pseudo })))),
          el("div", { class: "bas-action" }, el("span", { class: "compte doux", text: compteVotes() }), hote))];
      }

      case "white": {
        if (etat.dernier?.id === moi.id) {
          const champ = el("input", { class: "champ", type: "text", maxlength: 40, placeholder: "Le mot des civils", autocomplete: "off", spellcheck: "false" });
          setTimeout(() => champ.focus(), 30);
          return [el("form", { class: "carte action a-toi", onsubmit: async e => { e.preventDefault(); const t = champ.value.trim(); if (t) await agir("uc_deviner", { p_mot: t }, e.submitter); } },
            el("p", { class: "action-titre", text: "Démasqué ! Dernière chance" }),
            el("div", { class: "ligne-code" }, champ, el("button", { class: "moyen", type: "submit", text: "Tenter" })))];
        }
        return [el("div", { class: "carte action" },
          el("p", { class: "action-titre" }, el("span", { class: "surligne", text: etat.dernier?.pseudo || "Mister White" }), " tente sa chance…"))];
      }

      case "fin": {
        const titres = { civils: "Les civils gagnent !", imposteurs: "Les imposteurs gagnent !", white: "Mister White a trouvé !" };
        const gagnants = etat.joueurs.filter(j => j.en_jeu && (etat.gagnant === "civils" ? j.role === "civil" : etat.gagnant === "white" ? j.role === "white" : j.role !== "civil"));
        return [
          el("div", { class: "carte fin " + etat.gagnant },
            el("p", { class: "fin-titre", text: titres[etat.gagnant] || "Fin de la manche" }),
            el("div", { class: "podium" }, gagnants.map(j => el("div", { class: "gagnant" }, bonhomme(j, "taille-m saute"), el("span", { text: j.pseudo })))),
            el("div", { class: "mots" },
              el("div", { class: "mot-fin civil" }, el("span", { class: "etiquette", text: "Mot des civils" }), el("b", { text: etat.mots?.civil || "?" })),
              el("div", { class: "mot-fin undercover" }, el("span", { class: "etiquette", text: "Mot de l'undercover" }), el("b", { text: etat.mots?.undercover || "?" })))),
          estHote() ? reglages("Nouvelle manche") : el("p", { class: "note" }, el("b", { text: nomDe(etat.hote) }), " peut relancer une manche.")];
      }
    }
    return [];
  }

  // Réglages de l'hôte : nombre d'imposteurs, paquets de mots, bouton de lancement.
  function reglages(libelle) {
    const n = etat.joueurs.filter(j => !j.parti).length;
    const u = etat.nb_under, w = etat.nb_white, civ = n - u - w;
    let souci = "";
    if (n < 3) souci = `Encore ${3 - n} joueur${3 - n > 1 ? "s" : ""} au minimum. Envoie le lien !`;
    else if (u + w < 1) souci = "Il faut au moins un imposteur.";
    else if (civ < 2 || civ <= u + w) souci = "Trop d'imposteurs pour " + n + " joueurs.";
    const paquets = new Set(etat.paquets || []);
    if (!paquets.size) souci = souci || "Choisis au moins un paquet de mots.";

    const envoyer = (nu, nw, pq) => agir("uc_config", { p_under: nu, p_white: nw, p_paquets: pq });
    const pas = (nom, cls, val, min, max, f) => el("div", { class: "pas" },
      el("span", { class: "role " + cls, text: nom }),
      el("div", { class: "compteur" },
        el("button", { type: "button", "aria-label": "moins", text: "−", disabled: val <= min, onclick: () => f(val - 1) }),
        el("b", { text: String(val) }),
        el("button", { type: "button", "aria-label": "plus", text: "+", disabled: val >= max, onclick: () => f(val + 1) })));

    return [el("div", { class: "carte action reglages" },
      el("p", { class: "action-titre", text: "Réglages" }),
      pas("Undercover", "undercover", u, 0, 4, v => envoyer(v, w, [...paquets])),
      pas("Mister White", "white", w, 0, 2, v => envoyer(u, v, [...paquets])),
      el("div", { class: "etiquette", text: "Paquets de mots" }),
      el("div", { class: "paquets" }, (etat.paquets_dispo || []).map(p => el("button", {
        class: "paquet" + (paquets.has(p.paquet) ? " actif" : ""), type: "button", "aria-pressed": String(paquets.has(p.paquet)),
        onclick: () => { const s = new Set(paquets); s.has(p.paquet) ? s.delete(p.paquet) : s.add(p.paquet); envoyer(u, w, [...s]); } },
        PAQUETS[p.paquet] || p.paquet, el("small", { text: String(p.n) })))),
      el("p", { class: "doux resume", text: n >= 3 && !souci ? `${n} joueurs : ${civ} civils, ${u} undercover, ${w} Mister White.` : souci }),
      el("button", { class: "gros", type: "button", text: libelle, disabled: !!souci, onclick: e => agir("uc_lancer", null, e.currentTarget) }))];
  }

  function table() {
    const enJeu = enPartie() || etat.etat === "fin";
    let liste;
    if (enJeu && etat.ordre?.length) {
      const vus = new Set(etat.ordre);
      liste = etat.ordre.map(parId).filter(Boolean).concat(etat.joueurs.filter(j => !vus.has(j.id)));
    } else liste = etat.joueurs.filter(j => !j.parti);

    const tuiles = liste.map((j, k) => {
      const parle = etat.etat === "indices" && etat.parleur === j.id;
      const mort = j.en_jeu && !j.vivant && enJeu;
      const ind = etat.indices.filter(i => i.joueur === j.id);
      const badges = [];
      if (j.id === etat.hote) badges.push(el("span", { class: "badge hote", text: "hôte" }));
      if (!j.en_jeu && enJeu) badges.push(el("span", { class: "badge", text: "spectateur" }));
      if (etat.etat === "vote" && j.en_jeu && j.vivant && j.a_vote) badges.push(el("span", { class: "badge vote", text: "a voté" }));
      if (j.role && (!j.vivant || etat.etat === "fin")) badges.push(el("span", { class: "badge role " + j.role, text: ROLES[j.role] }));
      if (j.parti) badges.push(el("span", { class: "badge", text: "parti" }));

      const kick = estHote() && j.id !== etat.moi.id && !j.parti ? el("button", { class: "exclure", type: "button", text: "×", "aria-label": "Exclure " + j.pseudo,
        onclick: e => {
          const b = e.currentTarget;
          if (b.dataset.arme) return agir("uc_exclure", { p_joueur: j.id }, b);
          b.dataset.arme = "1"; b.textContent = "exclure ?";
          setTimeout(() => { if (b.isConnected) { delete b.dataset.arme; b.textContent = "×"; } }, 3000);
        } }) : null;

      return el("li", { class: "joueur" + (parle ? " parle" : "") + (mort ? " mort" : "") + (j.en_ligne ? "" : " absent") },
        el("div", { class: "joueur-haut" },
          bonhomme(j, parle ? "parle" : ""),
          el("div", { class: "joueur-infos" },
            el("div", { class: "nom" }, enJeu ? el("small", { text: String(k + 1) }) : null, j.pseudo),
            badges.length ? el("div", { class: "badges" }, badges) : null,
            etat.etat === "fin" && j.mot ? el("div", { class: "doux petit-texte", text: "mot : " + j.mot }) : null),
          kick),
        ind.length || parle ? el("div", { class: "bulles" },
          ind.map(i => el("span", { class: "bulle", title: "tour " + i.tour, text: i.texte })),
          parle ? el("span", { class: "bulle attente" }, el("i"), el("i"), el("i")) : null) : null);
    });
    return [el("div", { class: "titre-section" }, el("span", { text: enJeu ? "Ordre de parole" : "Dans la salle" }), el("small", { text: String(liste.filter(j => !j.parti).length) })),
      el("ol", { class: "joueurs" }, tuiles)];
  }

  function scores() {
    if (!etat.manche || !etat.joueurs.some(j => j.score > 0)) return [];
    const tri = etat.joueurs.filter(j => !j.parti || j.score > 0).slice().sort((a, b) => b.score - a.score);
    return [el("details", { class: "carte douce scores", open: etat.etat === "fin" },
      el("summary", { text: "Scores de la salle" }),
      el("ol", {}, tri.map(j => el("li", {}, bonhomme(j, "mini"), el("span", { text: j.pseudo }), el("b", { text: String(j.score) })))))];
  }

  function pied() {
    return [
      TEST ? el("button", { class: "petit test", type: "button", text: "+ Ouvrir un joueur de plus (onglet)", onclick: () => window.open(lien(etat.code), "_blank", "noopener") }) : null,
      el("button", { class: "discret", type: "button", text: "Quitter la salle", onclick: async e => {
        const b = e.currentTarget;
        if (!b.dataset.arme) { b.dataset.arme = "1"; b.textContent = "Sûr ? Touche encore pour quitter"; return setTimeout(() => { if (b.isConnected) { delete b.dataset.arme; b.textContent = "Quitter la salle"; } }, 3000); }
        try { await rpc("uc_quitter", { p_code: code, p_jeton: jeton }); } catch {}
        oublierJeton(code); location.href = BASE;
      } })];
  }

  // ---------- Démarrage ----------

  if (!sb) app.replaceChildren(el("p", { class: "alerte", text: "Connexion à la base impossible. Recharge la page." }));
  else if (code && jeton) demarrer();
  else if (code) vueRejoindre();
  else vueAccueil();
})();
