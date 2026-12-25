// Troll du mois (locost.fr) : révélation dès le 1er et historique. Le vote se fait dans le trou noir du rapport (/qui-ma-troll/#vote).
// Les stats de chaque mois sont figées à l'ouverture du vote (donnees/AAAA-MM.json, exportées par lol-report/troll_du_mois.py).
// Les votes vivent dans Supabase (table votes) ; les règles côté serveur font foi pour la fenêtre de vote et la visibilité.
"use strict";

const BASE = "/qui-ma-troll/troll-du-mois/";
const MOIS_FR = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const fmt = (x, d = 1) => Number(x).toFixed(d).replace(".", ",");
const memoire = {
  lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  ecrire(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sans mémoire locale */ } },
};

// ---------- Heure de Paris (même calendrier que les règles Supabase) ----------
function decalageParis(date) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(date).map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - date.getTime();
}
function minuitParis(annee, mois0, jour) {
  const t = Date.UTC(annee, mois0, jour);
  return new Date(t - decalageParis(new Date(t)));
}
const decouper = m => m.split("-").map(Number);
const finVote = m => { const [a, mo] = decouper(m); return minuitParis(a, mo, 1); };           // 1er du mois suivant
const debutVote = m => { const [a, mo] = decouper(m); return minuitParis(a, mo, 1 - 7); };     // 7 derniers jours
function moisParis(date) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit" });
  return f.format(date).slice(0, 7);
}
const titreMois = m => { const [a, mo] = decouper(m); return `${MOIS_FR[mo - 1]} ${a}`; };
const de = t => (/^[aeiouéèh]/i.test(t) ? "d'" : "de ") + t;   // « d'octobre », « de novembre »
const dateCourte = d => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" });

// ---------- État ----------
const cfg = window.TROLL_CONFIG || {};
const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
let session = null, nbVotants = null;
let M = moisParis(new Date());       // mois en cours (heure de Paris)
let indexMois = [];
const cacheMois = {}, cacheVotes = {};

async function donneesMois(m) {
  if (!(m in cacheMois)) {
    cacheMois[m] = fetch(`${BASE}donnees/${m}.json`, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
  }
  return cacheMois[m];
}
async function votesMois(m) {
  if (!sb) return null;
  if (!(m in cacheVotes)) {
    cacheVotes[m] = sb.from("votes").select("votant, votant_nom, cible, motif").eq("mois", m)
      .then(({ data, error }) => error ? null : data).catch(() => null);
  }
  return cacheVotes[m];
}
const enVote = () => Date.now() >= debutVote(M).getTime() && Date.now() < finVote(M).getTime();
const moiId = () => session?.user?.id || null;
const monNom = () => { const u = session?.user?.user_metadata || {}; return u.custom_claims?.global_name || u.full_name || u.name || "toi"; };

// ---------- Pluie de sel (révélation du gagnant) ----------
const toile = $("sel"), ctx = toile.getContext("2d");
let grains = [], sources = [], boucle = null;
function taille() { const r = devicePixelRatio || 1; toile.width = innerWidth * r; toile.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
addEventListener("resize", taille); taille();
function verser(x, y, largeur, ms, debit) {
  if (calme) return;
  sources.push({ x, y, largeur, debit, fin: performance.now() + ms });
  if (!boucle) boucle = requestAnimationFrame(tic);
}
function tic(t) {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  sources = sources.filter(s => t < s.fin);
  for (const s of sources) for (let k = 0; k < s.debit; k++)
    grains.push({ x: s.x + (Math.random() - .5) * s.largeur, y: -10 - Math.random() * 260, vx: (Math.random() - .5) * 1.4,
      vy: Math.random() * 4 + .5, r: Math.random() * 2 + .8, a: .55 + Math.random() * .45 });
  for (const g of grains) { g.vy += .14; g.x += g.vx; g.y += g.vy; }
  grains = grains.filter(g => g.y < innerHeight + 10);
  for (const g of grains) { ctx.fillStyle = `rgba(246, 249, 252, ${g.a})`; ctx.fillRect(g.x, g.y, g.r, g.r); }
  boucle = grains.length || sources.length ? requestAnimationFrame(tic) : null;
}
function arreterSel() { sources = []; }

// ---------- Connexion Discord ----------
const LOGO_DISCORD = '<svg viewBox="0 0 71 55" aria-hidden="true"><path fill="currentColor" d="M60.1 4.9A58.5 58.5 0 0 0 45.6.4a40 40 0 0 0-1.8 3.7 54 54 0 0 0-16.2 0A40 40 0 0 0 25.8.4 58.4 58.4 0 0 0 11.3 4.9C2.1 18.6-.4 32 .8 45.2a58.9 58.9 0 0 0 18 9.1 43 43 0 0 0 3.8-6.2 38 38 0 0 1-6-2.9l1.5-1.1a42 42 0 0 0 35.8 0l1.5 1.1a38 38 0 0 1-6 2.9 43 43 0 0 0 3.8 6.2 58.7 58.7 0 0 0 18-9.1c1.5-15.3-2.5-28.6-10.6-40.3ZM23.7 37.1c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2Zm23.6 0c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.3 6.4 7.2c0 4-2.8 7.2-6.4 7.2Z"/></svg>';
async function connexion() {
  if (!sb) return;
  await sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + location.pathname } });
}
function rendreCompte() {
  const c = $("compte"); c.replaceChildren();
  if (!sb) return;
  if (session) {
    const q = el("span", "qui"); q.append("Connecté : ", el("b", null, monNom()));
    const s = el("button", "lien-discret", "Déconnexion"); s.type = "button";
    s.addEventListener("click", async () => { await sb.auth.signOut(); });
    c.append(q, s);
  } else {
    const b = el("button", "bouton-discord"); b.type = "button"; b.innerHTML = LOGO_DISCORD; b.append("Se connecter avec Discord");
    b.addEventListener("click", connexion); c.append(b);
  }
}

// ---------- Bandeau : compte à rebours et bouton de révélation ----------
function decompte(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const j = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), mn = Math.floor(s % 3600 / 60), sec = s % 60;
  const out = el("span", "decompte");
  const bout = (n, u) => { out.append(String(n).padStart(2, "0")); out.append(el("small", null, u)); };
  if (j) bout(j, "j"); bout(h, "h"); bout(mn, "min"); if (!j) bout(sec, "s");
  return out;
}
let modePrecedent = null;
function rendreBandeau() {
  const b = $("bandeau"); b.replaceChildren();
  const gauche = el("div");
  if (enVote()) {
    const n = nbVotants;
    gauche.append(el("div", "etiquette", `Vote ouvert · ${n == null ? "" : `${n} votant${n > 1 ? "s" : ""} · `}révélation dans`), decompte(finVote(M) - Date.now()));
    const r = el("a", "reveler", "Voter"); r.href = "/qui-ma-troll/#vote";   // on vote dans le trou noir de la première page
    b.append(gauche, r);
  } else {
    gauche.append(el("div", "etiquette", `Prochain vote, ${titreMois(M)}, dans`), decompte(debutVote(M) - Date.now()));
    b.append(gauche);   // la révélation du mois écoulé est dans la vue « dernier Troll »
  }
}
setInterval(() => {
  M = moisParis(new Date());
  const mode = enVote();
  if (modePrecedent !== null && mode !== modePrecedent) { location.reload(); return; }  // ouverture ou clôture pendant la visite
  modePrecedent = mode;
  rendreBandeau();
}, 1000);

// ---------- Un joueur dans son halo ----------
function scene(stage, j) {
  const w = el("div", "joueur");
  const t = el("div", "tilt"), f = el("div", "flotte");
  if (j.avatar) { const img = el("img"); img.src = j.pleure || j.avatar; img.alt = j.nom; img.draggable = false; f.append(img); }
  else f.append(el("span", "initiale", j.nom[0].toUpperCase()));
  t.append(f);
  w.append(el("div", "aura"), t, el("div", "ombre"));
  stage.replaceChildren(w);
  $("app").style.setProperty("--halo", j.halo || "#d9b873");
}
// Légère inclinaison qui suit la souris
{
  const st = $("stage-dernier");
  st.addEventListener("pointermove", e => {
    if (calme || e.pointerType !== "mouse") return;
    const r = st.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
    const t = st.querySelector(".joueur:not(.sort) .tilt");
    if (t) { t.style.setProperty("--ry", (px * 18) + "deg"); t.style.setProperty("--rx", (-py * 12) + "deg"); }
  });
  st.addEventListener("pointerleave", () => {
    const t = st.querySelector(".joueur:not(.sort) .tilt");
    if (t) { t.style.setProperty("--ry", "0deg"); t.style.setProperty("--rx", "0deg"); }
  });
}
addEventListener("keydown", e => {
  if ($("revelation").hidden) return;
  if (["ArrowRight", " ", "Enter"].includes(e.key) && !$("rev-actions").hidden) { suite(); e.preventDefault(); }
  if (e.key === "Escape") fermerRevelation();
});

async function compterVotants() {
  if (!sb) return;
  const { data, error } = await sb.rpc("nb_votants", { m: M });
  if (!error) { nbVotants = data; rendreBandeau(); }
}

// ---------- Dépouillement et révélation ----------
function depouiller(d, votes) {
  const c = {}, qui = {};
  for (const v of votes || []) {
    if (!d.joueurs.some(j => j.cle === v.cible)) continue;
    c[v.cible] = (c[v.cible] || 0) + 1; (qui[v.cible] ||= []).push(v);
  }
  const tri = d.joueurs.filter(j => c[j.cle]).sort((a, b) => c[b.cle] - c[a.cle] || b.score - a.score);
  return { c, qui, tri, n: Object.values(c).reduce((a, b) => a + b, 0) };
}
const nomVotant = v => v.votant === moiId() ? "toi" : (v.votant_nom || "un anonyme");

let etapes = [], etape = 0, moisRevele = null;
async function lancerRevelation(m) {
  const [d, votes] = await Promise.all([donneesMois(m), votesMois(m)]);
  if (!d || !votes) { erreur("Impossible de charger les votes pour l'instant."); return; }
  const { c, qui, tri } = depouiller(d, votes);
  if (!tri.length) { erreur(`Personne n'a voté en ${titreMois(m)}.`); return; }
  const podium = tri.slice(0, 3);
  etapes = podium.slice(1).reverse().map((j, k, l) => ({ type: "place", j, rang: l.length - k + 1 }));
  etapes.push({ type: "roulement" }, { type: "gagnant", j: podium[0] });
  etapes.forEach(e => { if (e.j) { e.votes = c[e.j.cle]; e.qui = qui[e.j.cle]; } });
  etapes.d = d;
  etape = 0; moisRevele = m;
  $("revelation").hidden = false; document.body.style.overflow = "hidden";
  memoire.ecrire("revelation-" + m, "vue");
  afficherEtape();
}
function afficherEtape() {
  const o = $("revelation"), e = etapes[etape], corps = $("rev-corps"), d = etapes.d;
  arreterSel(); corps.replaceChildren();
  $("rev-fermer").hidden = false; $("rev-actions").hidden = e.type === "roulement";
  o.classList.toggle("gagnant", e.type === "gagnant");
  const bloc = el("div", "rev-etape"); corps.append(bloc);
  if (e.type === "roulement") {
    o.style.setProperty("--halo", "#d9b873");
    bloc.append(el("p", "rev-place", "Roulement de tambour"), el("p", "rev-roulement", `Et le Troll ${de(d.titre)} est…`), el("p", "rev-points", "• • •"));
    setTimeout(() => { if (etapes[etape] === e) suite(); }, calme ? 1500 : 5200);
    return;
  }
  const j = e.j;
  o.style.setProperty("--halo", e.type === "gagnant" ? "#f4594a" : (j.halo || "#d9b873"));
  bloc.append(el("p", "rev-place", e.type === "gagnant" ? "Troll du mois" : `${e.rang}e place`));
  const perso = el("div", "rev-perso");
  if (j.avatar) { const img = el("img"); img.src = e.type === "gagnant" && j.pleure ? j.pleure : j.avatar; img.alt = j.nom; perso.append(img); }
  else perso.append(el("span", "initiale", j.nom[0].toUpperCase()));
  bloc.append(perso, el("p", "rev-nom", j.nom), el("p", "rev-votes", `${e.votes} vote${e.votes > 1 ? "s" : ""}`));
  const ul = el("ul", "rev-motifs");
  for (const v of e.qui) if (v.motif) ul.append(el("li", null, `« ${v.motif} » — ${nomVotant(v)}`));
  if (ul.children.length) bloc.append(ul);
  if (e.type === "gagnant") {
    const f = d.joueurs.find(x => x.rang === 1);
    bloc.append(el("p", "rev-formule", f && f.cle === j.cle ? "(et pour une fois, la formule est d'accord)" : `(alors que c'est ${f ? f.nom : "quelqu'un d'autre"}, on le sait tous)`));
    $("rev-suite").textContent = "Fermer"; $("rev-fermer").hidden = true;
    setTimeout(() => { if (etapes[etape] === e) verser(innerWidth / 2, -10, innerWidth, 1e9, 4); }, calme ? 0 : 900);
  } else $("rev-suite").textContent = "Suivant";
}
function suite() { if (etape < etapes.length - 1) { etape++; afficherEtape(); } else fermerRevelation(); }
function fermerRevelation() {
  arreterSel(); $("revelation").hidden = true; document.body.style.overflow = "";
  rendreDernier(); rendreHistorique();
}
$("rev-suite").addEventListener("click", suite);
$("rev-fermer").addEventListener("click", fermerRevelation);

// ---------- Hors vote : le dernier Troll du mois ----------
async function rendreDernier() {
  const m = indexMois.find(x => finVote(x).getTime() <= Date.now());
  const v = $("vue-dernier"), t = $("texte-dernier"), st = $("stage-dernier");
  if (!m) { v.hidden = true; return; }
  v.hidden = false; t.replaceChildren();
  const [d, votes] = await Promise.all([donneesMois(m), votesMois(m)]);
  const res = d && votes ? depouiller(d, votes) : null;
  const vu = memoire.lire("revelation-" + m) === "vue";
  t.append(el("p", "surtitre", `Troll ${de(titreMois(m))}`));
  if (!res || !res.tri.length) {
    st.replaceChildren(el("div", "mystere-perso", "?"));
    t.append(el("h2", "mystere", res ? "Personne n'a voté" : "Résultat indisponible"));
    return;
  }
  if (!vu) {
    st.replaceChildren(el("div", "mystere-perso", "?"));
    t.append(el("h2", "mystere", "Qui est-ce ?"), el("p", null, `${res.n} vote${res.n > 1 ? "s" : ""}. L'enveloppe attend d'être ouverte.`));
    const b = el("button", "reveler", "Révéler"); b.type = "button"; b.addEventListener("click", () => lancerRevelation(m)); t.append(b);
    return;
  }
  const g = res.tri[0];
  scene(st, g);
  const f = d.joueurs.find(x => x.rang === 1);
  t.append(el("h2", null, g.nom), el("p", null, `${res.c[g.cle]} vote${res.c[g.cle] > 1 ? "s" : ""} sur ${res.n}` +
    (f && f.cle !== g.cle ? ` (alors que c'est ${f.nom}, on le sait tous)` : "")));
  const b = el("button", "lien-discret", "Revoir la révélation"); b.type = "button"; b.addEventListener("click", () => lancerRevelation(m)); t.append(b);
}

// ---------- Historique ----------
async function rendreHistorique() {
  const ol = $("liste-histo"); ol.replaceChildren();
  const clos = indexMois.filter(m => finVote(m).getTime() <= Date.now());
  if (!clos.length) { ol.append(el("li", "rien", "Le premier Troll du mois sera révélé le 1er novembre.")); return; }
  for (const m of clos) {
    const li = el("li", "carte-mois"); ol.append(li);
    const [d, votes] = await Promise.all([donneesMois(m), votesMois(m)]);
    const res = d && votes ? depouiller(d, votes) : null;
    const vu = memoire.lire("revelation-" + m) === "vue";
    const g = res?.tri[0];
    if (g && vu && g.avatar) { const img = el("img"); img.src = g.pleure || g.avatar; img.alt = ""; li.append(img); }
    else li.append(el("span", "vide", "?"));
    li.append(el("span", "m", titreMois(m)), el("b", null, !res ? "Résultat indisponible" : !g ? "Personne n'a voté" : vu ? g.nom : "Pas encore révélé"));
    if (g) {
      const b = el("button", "lien-discret", vu ? `${res.c[g.cle]} vote${res.c[g.cle] > 1 ? "s" : ""} sur ${res.n} · revoir` : "Révéler");
      b.type = "button"; b.addEventListener("click", () => lancerRevelation(m)); li.append(b);
    }
  }
}

// ---------- Démarrage ----------
async function demarrer() {
  try { indexMois = (await (await fetch(`${BASE}donnees/mois.json`, { cache: "no-cache" })).json()).mois || []; } catch (e) { indexMois = []; }
  if (sb) {
    session = (await sb.auth.getSession()).data.session;
    sb.auth.onAuthStateChange((ev, s) => {
      session = s; rendreCompte();
    });
  }
  rendreCompte();
  modePrecedent = enVote();
  rendreBandeau();
  $("mois").textContent = titreMois(enVote() ? M : (indexMois.find(x => finVote(x).getTime() <= Date.now()) || M));
  if (enVote()) { compterVotants(); setInterval(compterVotants, 60000); }
  await rendreDernier();
  rendreHistorique();
}
demarrer();

// ---------- Ciel étoilé, le même que derrière le rapport (rapport.js) ----------
(function ciel() {
  const toile = $("etoiles"), c = toile.getContext("2d"), hasard = (a, b) => a + Math.random() * (b - a);
  let etoiles = [], filante = null, prochaine = hasard(7, 16), avant = 0, large = 0, haut = 0, impair = false;
  function semer() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    large = innerWidth; haut = Math.max(innerHeight, screen.height || 0);
    toile.width = large * dpr; toile.height = haut * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    etoiles = Array.from({ length: Math.round(large * haut / 5200) }, () => [hasard(0, large), hasard(0, haut), hasard(.3, 1.4), hasard(0, 6.3)]);
  }
  function dessiner(t) {
    const dt = Math.min(.07, t - avant); avant = t;
    c.clearRect(0, 0, large, haut); c.fillStyle = "#dfe6f5";
    for (const [x, y, r, p] of etoiles) { c.globalAlpha = Math.max(0, .28 + .3 * Math.sin(t * .8 + p)); c.fillRect(x, y, r, r); }
    c.globalAlpha = 1;
    if (calme) return;
    if (!filante && t > prochaine) {
      const sens = Math.random() < .5 ? 1 : -1, angle = hasard(.15, .55), v = hasard(900, 1400);
      filante = { x: sens > 0 ? hasard(0, large * .5) : hasard(large * .5, large), y: hasard(-40, innerHeight * .35), dx: sens * Math.cos(angle), dy: Math.sin(angle), v, age: 0, vie: hasard(.6, 1.1), queue: hasard(90, 170) };
    }
    if (!filante) return;
    const f = filante; f.age += dt; f.x += f.dx * f.v * dt; f.y += f.dy * f.v * dt;
    if (f.age >= f.vie) { filante = null; prochaine = t + hasard(7, 16); return; }
    const fondu = Math.max(0, Math.min(1, f.age / .12, (f.vie - f.age) / .35)), qx = f.x - f.dx * f.queue, qy = f.y - f.dy * f.queue;
    const g = c.createLinearGradient(f.x, f.y, qx, qy);
    g.addColorStop(0, `rgba(255, 255, 255, ${.9 * fondu})`); g.addColorStop(1, "rgba(255, 255, 255, 0)");
    c.strokeStyle = g; c.lineWidth = 1.6; c.lineCap = "round"; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(qx, qy); c.stroke();
  }
  semer(); dessiner(1);
  addEventListener("resize", () => { if (innerWidth !== large || innerHeight > haut) { semer(); dessiner(avant); } });
  if (!calme) requestAnimationFrame(function image(ms) { impair = !impair; if (impair) dessiner(ms / 1000); requestAnimationFrame(image); });
})();
