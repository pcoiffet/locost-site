// Undercover en ligne de locost.fr.
// Toute la logique (rôles, mots, ordre de parole, votes, victoire) vit dans la base Supabase (fonctions uc_*) :
// la page affiche l'état renvoyé par uc_etat et envoie les actions. Chaque joueur garde son jeton secret
// dans le localStorage, ce qui permet de recharger la page ou de revenir dans la salle sans rien perdre.
(() => {
  "use strict";

  const cfg = window.TROLL_CONFIG || {};
  const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
  const app = document.getElementById("app");
  const ligne = document.getElementById("etat-ligne");
  const barreDroite = document.getElementById("barre-droite");

  const ROLES = { civil: "Civil", undercover: "Undercover", white: "Mister White" };
  const ROLES_ARTICLE = { civil: "un civil", undercover: "l'undercover", white: "Mister White" };
  const PAQUETS = { classique: "Classiques", lol: "League of Legends", groupe: "Vannes du groupe" };
  const ERREURS = {
    salle_inconnue: "Cette salle n'existe pas, ou plus (elles s'effacent après deux jours sans partie).",
    joueur_inconnu: "Ta place dans cette salle a disparu. Rejoins-la à nouveau.",
    exclu: "Tu as quitté cette salle, ou l'hôte t'en a sorti.",
    pseudo_invalide: "Choisis un pseudo de 1 à 20 caractères.",
    pseudo_pris: "Ce pseudo est déjà pris dans la salle.",
    salle_pleine: "La salle est pleine (20 joueurs).",
    pas_hote: "Seul l'hôte peut faire ça.",
    partie_en_cours: "Une manche est en cours.",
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

  let toastMinuterie = 0;
  function toast(msg, type) {
    let t = document.querySelector(".uc-toast");
    if (!t) { t = el("div", { class: "uc-toast", role: "status", "aria-live": "polite" }); document.body.append(t); }
    t.textContent = msg;
    t.className = "uc-toast visible" + (type === "ok" ? " ok" : "");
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

  const lireJetons = () => { try { return JSON.parse(localStorage.getItem("uc-jetons")) || {}; } catch { return {}; } };
  const garderJeton = (c, j) => { const t = lireJetons(); t[c] = j; try { localStorage.setItem("uc-jetons", JSON.stringify(t)); } catch {} };
  const oublierJeton = c => { const t = lireJetons(); delete t[c]; try { localStorage.setItem("uc-jetons", JSON.stringify(t)); } catch {} };
  const pseudoMemo = () => { try { return localStorage.getItem("uc-pseudo") || ""; } catch { return ""; } };
  const garderPseudo = p => { try { localStorage.setItem("uc-pseudo", p); } catch {} };
  const lien = c => `${location.origin}/undercover/?s=${c}`;
  const nettoyerCode = s => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);

  // ---------- Accueil : créer ou rejoindre ----------

  let code = nettoyerCode(new URLSearchParams(location.search).get("s"));
  let jeton = code ? lireJetons()[code] : null;

  function regles() {
    return el("details", { class: "uc-regles" },
      el("summary", { text: "Règles" }),
      el("p", { text: "Tout le monde reçoit le même mot secret, sauf l'undercover, qui a un mot voisin (et ne le sait pas), et Mister White, qui n'a rien du tout." }),
      el("p", { text: "Chacun son tour, on donne un indice sur son mot, sans le dire. Puis on vote pour éliminer un suspect, qui révèle son rôle. En cas d'égalité, on revote entre les ex aequo." }),
      el("p", { text: "Les civils gagnent quand tous les imposteurs sont dehors. Les imposteurs gagnent s'il ne reste plus qu'un civil. Mister White éliminé a une dernière chance : s'il devine le mot des civils, il gagne seul." }),
      el("p", { class: "uc-dim", text: "Points : civils gagnants 2, undercover gagnant 10, Mister White 6." }));
  }

  function champPseudo(id) {
    return el("input", { id, class: "uc-champ", type: "text", maxlength: 20, placeholder: "ton pseudo", value: pseudoMemo(),
      autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": "Pseudo" });
  }

  function vueAccueil() {
    app.replaceChildren(
      el("div", { class: "eyebrow", text: "Jeu de bluff" }),
      el("h1", { class: "glitch", "data-text": "Undercover", text: "Undercover" }),
      el("p", { class: "uc-intro", text: "Un mot secret chacun, un intrus qui en a un presque pareil, un Mister White qui n'a rien. Crée une salle, colle le lien sur Discord, et accusez-vous." }),
      el("form", { class: "uc-bloc", onsubmit: creer },
        el("label", { class: "eyebrow", for: "pseudo-creer", text: "Créer une salle" }),
        champPseudo("pseudo-creer"),
        el("button", { class: "bouton", type: "submit", text: "Créer" })),
      el("form", { class: "uc-bloc", onsubmit: e => { e.preventDefault(); const c = nettoyerCode(document.getElementById("code-rejoindre").value); if (c.length === 5) location.search = "?s=" + c; else toast("Un code fait 5 caractères."); } },
        el("label", { class: "eyebrow", for: "code-rejoindre", text: "Ou rejoindre avec un code" }),
        el("input", { id: "code-rejoindre", class: "uc-champ uc-code-champ", type: "text", maxlength: 5, placeholder: "ABCDE", autocomplete: "off", autocapitalize: "characters", spellcheck: "false" }),
        el("button", { class: "bouton", type: "submit", text: "Rejoindre" })),
      regles());
  }

  function vueRejoindre(msg) {
    app.replaceChildren(
      el("div", { class: "eyebrow", text: "Invitation" }),
      el("h1", { class: "glitch", "data-text": "Salle " + code, text: "Salle " + code }),
      msg ? el("p", { class: "uc-alerte", text: msg }) : null,
      el("form", { class: "uc-bloc", onsubmit: rejoindre },
        el("label", { class: "eyebrow", for: "pseudo-rejoindre", text: "Ton pseudo" }),
        champPseudo("pseudo-rejoindre"),
        el("button", { class: "bouton", type: "submit", text: "Entrer dans la salle" })),
      el("a", { class: "uc-lien-discret", href: "/undercover/", text: "créer une autre salle" }),
      regles());
    setTimeout(() => document.getElementById("pseudo-rejoindre")?.focus(), 50);
  }

  async function creer(e) {
    e.preventDefault();
    const p = document.getElementById("pseudo-creer").value.trim();
    if (!p) return toast(ERREURS.pseudo_invalide);
    const b = e.submitter || e.target.querySelector("button");
    b.disabled = true;
    try {
      const r = await rpc("uc_creer", { p_pseudo: p });
      garderPseudo(p);
      code = r.code; jeton = r.jeton; garderJeton(code, jeton);
      history.replaceState(null, "", "/undercover/?s=" + code);
      demarrer();
    } catch (err) { toast(err.message); b.disabled = false; }
  }

  async function rejoindre(e) {
    e.preventDefault();
    const p = document.getElementById("pseudo-rejoindre").value.trim();
    if (!p) return toast(ERREURS.pseudo_invalide);
    const b = e.submitter || e.target.querySelector("button");
    b.disabled = true;
    try {
      const r = await rpc("uc_rejoindre", { p_code: code, p_pseudo: p });
      garderPseudo(p);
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
    app.replaceChildren(el("p", { class: "uc-dim", text: "connexion à la salle…" }));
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
      ligne.textContent = "en ligne";
      ligne.classList.remove("hs");
      const s = JSON.stringify(e);
      if (s !== signature) { signature = s; etat = e; rendre(); }
    } catch (err) {
      if (["salle_inconnue", "joueur_inconnu", "exclu"].includes(err.code)) {
        oublierJeton(code); jeton = null; demarre = false;
        enCours = false;
        return vueRejoindre(err.message);
      }
      ligne.textContent = "signal perdu";
      ligne.classList.add("hs");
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

  // replaceChildren écrirait « null » pour une branche vide : on filtre.
  const remplir = (zone, enfants) => zone.replaceChildren(...enfants.flat().filter(Boolean));

  function rendre() {
    if (carteManche !== etat.manche) { carteManche = etat.manche; carteVisible = false; }
    barreDroite.textContent = `salle ${etat.code} · ${etat.joueurs.filter(j => !j.parti).length} joueurs`;

    // Les zones sans champ de saisie sont reconstruites à chaque changement ;
    // la zone d'action ne l'est que si sa clé change, pour ne pas effacer un indice en cours de frappe.
    let zones = app.querySelector(".uc-salle");
    if (!zones) {
      zones = el("div", { class: "uc-salle" },
        el("section", { class: "uc-tete" }),
        el("section", { class: "uc-carte-zone" }),
        el("section", { class: "uc-annonce-zone", "aria-live": "polite" }),
        el("section", { class: "uc-action" }),
        el("section", { class: "uc-table" }),
        el("section", { class: "uc-scores-zone" }),
        el("section", { class: "uc-pied" }));
      app.replaceChildren(zones);
      cleAction = "";
    }
    remplir(zones.querySelector(".uc-tete"), tete());
    remplir(zones.querySelector(".uc-carte-zone"), carte());
    remplir(zones.querySelector(".uc-annonce-zone"), annonce());
    const cle = cleZoneAction();
    if (cle !== cleAction) { cleAction = cle; remplir(zones.querySelector(".uc-action"), action()); }
    else majAction(zones.querySelector(".uc-action"));
    remplir(zones.querySelector(".uc-table"), table());
    remplir(zones.querySelector(".uc-scores-zone"), scores());
    remplir(zones.querySelector(".uc-pied"), pied());
  }

  function tete() {
    const copier = el("button", { class: "uc-petit", type: "button", text: "Copier le lien", onclick: async () => {
      try { await navigator.clipboard.writeText(lien(etat.code)); toast("Lien copié, colle-le sur Discord.", "ok"); }
      catch { prompt("Copie ce lien :", lien(etat.code)); }
    } });
    const sous = { attente: "salle d'attente", indices: `manche ${etat.manche} · tour ${etat.tour} · indices`,
      vote: `manche ${etat.manche} · tour ${etat.tour} · vote${etat.scrutin === 2 ? " (second tour)" : ""}`,
      white: `manche ${etat.manche} · dernière chance`, fin: `manche ${etat.manche} · terminée` }[etat.etat];
    return [
      el("div", { class: "uc-tete-ligne" },
        el("div", {}, el("div", { class: "eyebrow", text: "Salle" }), el("div", { class: "uc-code", text: etat.code })),
        copier),
      el("div", { class: "uc-phase", text: sous }),
    ];
  }

  function carte() {
    const m = etat.moi;
    const joueurMoi = parId(m.id);
    if (etat.etat === "attente" || !joueurMoi?.en_jeu) {
      if (etat.etat !== "attente" && !joueurMoi?.en_jeu) return [el("p", { class: "uc-note", text: "Tu es arrivé en pleine manche : tu regardes celle-ci, tu joues la suivante." })];
      return [];
    }
    let contenu;
    if (m.role === "white" && !m.mot) {
      contenu = [el("div", { class: "eyebrow", text: "Tu es" }), el("div", { class: "uc-mot rouge", text: "Mister White" }),
        el("div", { class: "uc-dim", text: "Pas de mot. Écoute les autres et bluffe." })];
    } else {
      contenu = [el("div", { class: "eyebrow", text: "Ton mot" }), el("div", { class: "uc-mot", text: m.mot || "?" })];
      if (m.role && etat.etat === "fin") contenu.push(el("div", { class: "uc-dim", text: "Tu étais " + ROLES_ARTICLE[m.role] + "." }));
    }
    const c = el("button", { class: "uc-carte" + (carteVisible ? " ouverte" : ""), type: "button", "aria-pressed": String(carteVisible),
      onclick: () => { carteVisible = !carteVisible; c.classList.toggle("ouverte", carteVisible); c.setAttribute("aria-pressed", String(carteVisible)); } },
      el("div", { class: "uc-carte-dos" }, el("div", { class: "eyebrow", text: "Carte secrète" }), el("div", { class: "uc-dim", text: "touche pour la retourner" })),
      el("div", { class: "uc-carte-face" }, ...contenu, el("div", { class: "uc-carte-cacher", text: "touche pour cacher" })));
    return [c];
  }

  function annonce() {
    const d = etat.dernier;
    if (!d || d.manche !== etat.manche) return [];
    const blocs = [];
    if (d.egalite) {
      blocs.push(el("p", {}, "Égalité entre ", (d.candidats || []).map(nomDe).join(" et "), ". Second vote, entre eux seulement."));
    } else if (d.pseudo) {
      const roleCls = d.role === "civil" ? "" : " rouge";
      blocs.push(el("p", {}, el("strong", { text: d.pseudo }), d.parti ? " a quitté la partie. C'était " : " est éliminé. C'était ",
        el("strong", { class: roleCls.trim(), text: ROLES_ARTICLE[d.role] || "?" }), "."));
      if (d.hasard) blocs.push(el("p", { class: "uc-dim", text: "Encore une égalité : le sort a tranché." }));
      if (d.devine != null) blocs.push(el("p", {}, "Mister White a tenté « ", el("strong", { text: d.devine }), " » : ",
        el("strong", { class: d.juste ? "vert" : "rouge", text: d.juste ? "c'était ça." : "raté." })));
    }
    if (d.votes?.length) {
      blocs.push(el("p", { class: "uc-votes" }, d.votes.map(v => `${nomDe(v.de)} → ${nomDe(v.pour)}`).join(" · ")));
    }
    if (!blocs.length) return [];
    const cle = JSON.stringify(d);
    const neuf = cle !== annonceVue;
    annonceVue = cle;
    return [el("div", { class: "uc-annonce" + (neuf ? " neuve" : "") }, ...blocs)];
  }

  function cleZoneAction() {
    const base = [etat.etat, etat.manche, etat.tour, etat.scrutin, etat.parleur, etat.hote === etat.moi.id, etat.moi.vivant];
    if (etat.etat === "attente" || etat.etat === "fin")
      base.push(etat.nb_under, etat.nb_white, (etat.paquets || []).join(), etat.joueurs.filter(j => !j.parti).length, etat.gagnant);
    if (etat.etat === "vote") base.push(etat.mon_vote, vivants().map(j => j.id).join());
    if (etat.etat === "white") base.push(etat.dernier?.id);
    return JSON.stringify(base);
  }

  // Ce qui bouge sans reconstruire la zone d'action (compteur de votes).
  function majAction(zone) {
    const c = zone.querySelector(".uc-compte");
    if (c) c.textContent = compteVotes();
  }
  const compteVotes = () => { const v = vivants(); return `${v.filter(j => j.a_vote).length} / ${v.length} ont voté`; };

  function action() {
    const moi = etat.moi;
    const jm = parId(moi.id);
    switch (etat.etat) {
      case "attente": return [
        estHote() ? null : el("p", { class: "uc-note" }, "En attente de ", el("strong", { text: nomDe(etat.hote) }), ", l'hôte, qui lance quand tout le monde est là."),
        ...(estHote() ? reglages("Lancer la partie") : [])];

      case "indices": {
        if (etat.parleur === moi.id) {
          const champ = el("input", { class: "uc-champ", type: "text", maxlength: 40, placeholder: "ton indice", autocomplete: "off", spellcheck: "false", "aria-label": "Ton indice" });
          setTimeout(() => champ.focus(), 30);
          return [el("form", { class: "uc-bloc large", onsubmit: e => { e.preventDefault(); const t = champ.value.trim(); if (t) agir("uc_indice", { p_texte: t }, e.submitter); } },
            el("label", { class: "eyebrow vert", text: "À toi : un indice, un seul mot si possible" }), champ,
            el("button", { class: "bouton", type: "submit", text: "Envoyer" }))];
        }
        return [el("p", { class: "uc-note" }, "C'est à ", el("strong", { text: nomDe(etat.parleur) }), " de donner son indice."),
          estHote() ? el("button", { class: "uc-petit", type: "button", text: "Passer son tour", onclick: e => agir("uc_passer", null, e.currentTarget) }) : null];
      }

      case "vote": {
        const hote = estHote() ? el("button", { class: "uc-petit", type: "button", text: "Clore le vote maintenant", onclick: e => agir("uc_clore_vote", null, e.currentTarget) }) : null;
        if (!jm?.en_jeu || !moi.vivant) return [el("p", { class: "uc-note", text: "Tu ne votes pas : regarde-les s'accuser." }), el("p", { class: "uc-compte uc-dim", text: compteVotes() }), hote];
        const cibles = vivants().filter(j => j.id !== moi.id && (!etat.egalite || etat.egalite.includes(j.id)));
        return [
          el("div", { class: "eyebrow", text: etat.scrutin === 2 ? "Second vote : départagez-les" : "Qui est l'intrus ?" }),
          el("div", { class: "uc-choix" }, cibles.map(j => el("button", { class: "uc-cible" + (etat.mon_vote === j.id ? " choisie" : ""), type: "button",
            text: j.pseudo, onclick: e => agir("uc_voter", { p_cible: j.id }, e.currentTarget) }))),
          el("p", { class: "uc-compte uc-dim", text: compteVotes() }),
          el("p", { class: "uc-dim petit", text: "Tu peux changer d'avis tant que tout le monde n'a pas voté." }),
          hote];
      }

      case "white": {
        if (etat.dernier?.id === moi.id) {
          const champ = el("input", { class: "uc-champ", type: "text", maxlength: 40, placeholder: "le mot des civils", autocomplete: "off", spellcheck: "false" });
          setTimeout(() => champ.focus(), 30);
          return [el("form", { class: "uc-bloc large", onsubmit: async e => { e.preventDefault(); const t = champ.value.trim(); if (t) await agir("uc_deviner", { p_mot: t }, e.submitter); } },
            el("label", { class: "eyebrow rouge", text: "Démasqué. Dernière chance : quel est le mot des civils ?" }), champ,
            el("button", { class: "bouton", type: "submit", text: "Tenter" }))];
        }
        return [el("p", { class: "uc-note" }, el("strong", { text: etat.dernier?.pseudo || "Mister White" }), " cherche le mot des civils. S'il trouve, il gagne seul.")];
      }

      case "fin": {
        const titres = { civils: "Les civils gagnent.", imposteurs: "Les imposteurs gagnent.", white: "Mister White a trouvé le mot. Il gagne seul." };
        return [
          el("div", { class: "uc-fin" },
            el("div", { class: "uc-fin-titre" + (etat.gagnant === "civils" ? " vert" : " rouge"), text: titres[etat.gagnant] || "Fin de la manche." }),
            el("div", { class: "uc-mots" },
              el("div", {}, el("div", { class: "eyebrow", text: "Civils" }), el("div", { class: "uc-mot petit", text: etat.mots?.civil || "?" })),
              el("div", {}, el("div", { class: "eyebrow", text: "Undercover" }), el("div", { class: "uc-mot petit rouge", text: etat.mots?.undercover || "?" })))),
          estHote() ? null : el("p", { class: "uc-note" }, el("strong", { text: nomDe(etat.hote) }), " peut relancer une manche."),
          ...(estHote() ? reglages("Nouvelle manche") : [])];
      }
    }
    return [];
  }

  // Réglages de l'hôte : nombre d'imposteurs, paquets de mots, bouton de lancement.
  function reglages(libelle) {
    const n = etat.joueurs.filter(j => !j.parti).length;
    const u = etat.nb_under, w = etat.nb_white, civ = n - u - w;
    let souci = "";
    if (n < 3) souci = `Encore ${3 - n} joueur${3 - n > 1 ? "s" : ""} au minimum.`;
    else if (u + w < 1) souci = "Il faut au moins un imposteur.";
    else if (civ < 2 || civ <= u + w) souci = "Trop d'imposteurs pour " + n + " joueurs.";
    const paquets = new Set(etat.paquets || []);
    if (!paquets.size) souci = souci || "Choisis au moins un paquet de mots.";

    const envoyer = (nu, nw, pq) => agir("uc_config", { p_under: nu, p_white: nw, p_paquets: pq });
    const pas = (nom, val, min, max, f) => el("div", { class: "uc-pas" },
      el("span", { text: nom }),
      el("button", { class: "uc-petit", type: "button", "aria-label": "moins", text: "−", disabled: val <= min, onclick: () => f(val - 1) }),
      el("span", { class: "uc-val", text: String(val) }),
      el("button", { class: "uc-petit", type: "button", "aria-label": "plus", text: "+", disabled: val >= max, onclick: () => f(val + 1) }));

    return [el("div", { class: "uc-reglages" },
      el("div", { class: "eyebrow", text: "Réglages de l'hôte" }),
      pas("Undercover", u, 0, 4, v => envoyer(v, w, [...paquets])),
      pas("Mister White", w, 0, 2, v => envoyer(u, v, [...paquets])),
      el("div", { class: "uc-paquets" }, (etat.paquets_dispo || []).map(p => el("button", {
        class: "uc-paquet" + (paquets.has(p.paquet) ? " actif" : ""), type: "button", "aria-pressed": String(paquets.has(p.paquet)),
        onclick: () => { const s = new Set(paquets); s.has(p.paquet) ? s.delete(p.paquet) : s.add(p.paquet); envoyer(u, w, [...s]); } },
        PAQUETS[p.paquet] || p.paquet, el("span", { class: "uc-dim", text: " " + p.n })))),
      el("p", { class: "uc-dim petit", text: n >= 3 && !souci ? `${n} joueurs : ${civ} civils, ${u} undercover, ${w} Mister White.` : souci }),
      el("button", { class: "bouton", type: "button", text: libelle, disabled: !!souci, onclick: e => agir("uc_lancer", null, e.currentTarget) }))];
  }

  function table() {
    const enJeu = enPartie() || etat.etat === "fin";
    let liste;
    if (enJeu && etat.ordre?.length) {
      const vus = new Set(etat.ordre);
      liste = etat.ordre.map(parId).filter(Boolean).concat(etat.joueurs.filter(j => !vus.has(j.id)));
    } else liste = etat.joueurs.filter(j => !j.parti);

    const indicesDe = id => etat.indices.filter(i => i.joueur === id);
    const lignes = liste.map(j => {
      const parle = etat.etat === "indices" && etat.parleur === j.id;
      const ind = indicesDe(j.id);
      const etiquettes = [];
      if (j.id === etat.hote) etiquettes.push(el("span", { class: "uc-tag", text: "hôte" }));
      if (j.id === etat.moi.id) etiquettes.push(el("span", { class: "uc-tag", text: "toi" }));
      if (!j.en_jeu && enJeu) etiquettes.push(el("span", { class: "uc-tag", text: "spectateur" }));
      if (etat.etat === "vote" && j.en_jeu && j.vivant && j.a_vote) etiquettes.push(el("span", { class: "uc-tag vert", text: "a voté" }));
      if (j.role && (!j.vivant || etat.etat === "fin")) etiquettes.push(el("span", { class: "uc-tag" + (j.role === "civil" ? "" : " rouge"), text: ROLES[j.role] }));
      if (etat.etat === "fin" && j.mot) etiquettes.push(el("span", { class: "uc-tag", text: j.mot }));
      if (j.parti) etiquettes.push(el("span", { class: "uc-tag", text: "parti" }));

      const kick = estHote() && j.id !== etat.moi.id && !j.parti ? el("button", { class: "uc-exclure", type: "button", text: "×", "aria-label": "Exclure " + j.pseudo,
        onclick: e => {
          const b = e.currentTarget;
          if (b.dataset.arme) return agir("uc_exclure", { p_joueur: j.id }, b);
          b.dataset.arme = "1"; b.textContent = "exclure ?";
          setTimeout(() => { if (b.isConnected) { delete b.dataset.arme; b.textContent = "×"; } }, 3000);
        } }) : null;

      return el("li", { class: "uc-joueur" + (parle ? " parle" : "") + (j.en_jeu && !j.vivant && enJeu ? " mort" : "") + (j.en_ligne ? "" : " absent") },
        el("div", { class: "uc-joueur-ligne" },
          el("span", { class: "uc-pastille", title: j.en_ligne ? "en ligne" : "hors ligne" }),
          el("span", { class: "uc-nom", text: j.pseudo }),
          ...etiquettes, kick),
        ind.length ? el("div", { class: "uc-indices" }, ind.map(i => el("span", { class: "uc-indice", title: "tour " + i.tour, text: i.texte }))) : null);
    });
    return [el("div", { class: "eyebrow", text: enJeu ? "Ordre de parole" : "Joueurs" }), el("ol", { class: "uc-liste" }, lignes)];
  }

  function scores() {
    if (!etat.manche || !etat.joueurs.some(j => j.score > 0)) return [];
    const tri = etat.joueurs.filter(j => !j.parti || j.score > 0).slice().sort((a, b) => b.score - a.score);
    return [el("details", { class: "uc-scores", open: etat.etat === "fin" },
      el("summary", { text: "Scores de la salle" }),
      el("ol", {}, tri.map(j => el("li", {}, el("span", { text: j.pseudo }), el("span", { class: "uc-val", text: String(j.score) })))))];
  }

  function pied() {
    return [
      regles(),
      el("button", { class: "uc-lien-discret", type: "button", text: "quitter la salle", onclick: async e => {
        const b = e.currentTarget;
        if (!b.dataset.arme) { b.dataset.arme = "1"; b.textContent = "sûr ? touche encore pour quitter"; return setTimeout(() => { if (b.isConnected) { delete b.dataset.arme; b.textContent = "quitter la salle"; } }, 3000); }
        try { await rpc("uc_quitter", { p_code: code, p_jeton: jeton }); } catch {}
        oublierJeton(code); location.href = "/undercover/";
      } })];
  }

  // ---------- Démarrage ----------

  if (!sb) app.replaceChildren(el("p", { class: "uc-alerte", text: "Connexion à la base impossible. Recharge la page." }));
  else if (code && jeton) demarrer();
  else if (code) vueRejoindre();
  else vueAccueil();
})();
