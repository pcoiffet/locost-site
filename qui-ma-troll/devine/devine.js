// « À qui cette mort ? » : endless guessing game. A real death clip from the group's games plays full screen,
// a replay button shows in the middle when it ends, one translucent arrow opens the Mortys, the player picks the
// victim, then the next random death, forever. Points and combos pop like LoL damage numbers, and the running
// total floats around the screen like a cartoon bubble that grows with the score.
// Clips are listed in clips.json on Cloudflare R2 (written by recolte.py); players come from donnees/dossiers.json.
"use strict";
{
const RACINE = "/qui-ma-troll/";
const SOURCE = "https://pub-248838650d0040ecb630299f542e6ee4.r2.dev/clips.json";
const VERSION_CLIPS = 2;   // bump when clips are re-filmed under the same name: R2 serves them with a 1-year cache
const NB_SUSPECTS = 6, MAX = 1000, MIN = 200, DECOMPTE = 20;   // points fall from MAX to MIN over DECOMPTE seconds
const $ = id => document.getElementById(id);
const el = (tag, cls, ...dedans) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...dedans.filter(x => x != null && x !== "")); return e; };
const melange = t => { const a = [...t]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const nomDe = j => j.discord || j.nom;   // Discord pseudo when clips.json provides it, report name otherwise
const lisible = c => c.replace(/([a-z])([A-Z])/g, "$1 $2");   // "LeeSin" -> "Lee Sin"
const memoire = { lire: k => { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } },
                  ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
const DDRAGON = { FiddleSticks: "Fiddlesticks" };   // Riot's championName vs Data Dragon file name

let CLIPS = [], JOUEURS = {}, sac = [], clip = null, debut = 0, repondu = true, version = "";

let total = 0, serie = 0, meilleure = 0, trouves = 0, joues = 0;
const video = $("clip"), fond = $("fond"), jeu = $("jeu");

// Shuffle bag: every clip comes once before any repeats, and never the same one twice in a row.
function tirer() {
  if (!sac.length) { sac = melange(CLIPS); if (clip && sac.length > 1 && sac[0] === clip) sac.push(sac.shift()); }
  return sac.shift();
}
const pointsMaintenant = () => Math.round(MAX - (MAX - MIN) * Math.min(1, (performance.now() - debut) / 1000 / DECOMPTE));

// Sound: only clips filmed with audio ("son": true in clips.json) show the volume control; the level is remembered.
const VOLUME = "devine-volume";
function appliquerSon() {
  const v = Math.max(0, Math.min(1, +$("volume").value));
  video.volume = v; video.muted = !clip?.son || v === 0;
  $("muet").textContent = v === 0 ? "🔇" : v < .5 ? "🔉" : "🔊";
  $("muet").setAttribute("aria-label", v === 0 ? "Remettre le son" : "Couper le son");
  $("son").hidden = !clip?.son;
}
try { const v = localStorage.getItem(VOLUME); if (v !== null) $("volume").value = v; } catch (e) { /* private mode */ }
let avantMuet = .6;
$("volume").addEventListener("input", () => { try { localStorage.setItem(VOLUME, $("volume").value); } catch (e) { /* private mode */ } appliquerSon(); });
$("muet").addEventListener("click", () => {
  const v = +$("volume").value;
  if (v > 0) { avantMuet = v; $("volume").value = 0; } else $("volume").value = avantMuet || .6;
  $("volume").dispatchEvent(new Event("input"));
});

function jouerClip() {
  $("rejouer").hidden = true;
  video.currentTime = 0; video.play().catch(() => {});
  fond.currentTime = 0; fond.play().catch(() => {});
}
// the clip plays once; at the end a replay button waits in the middle
video.addEventListener("ended", () => { fond.pause(); if (!jeu.hidden && !repondu && $("tiroir").hidden) $("rejouer").hidden = false; });

function pleinEcran() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const p = (jeu.requestFullscreen || jeu.webkitRequestFullscreen).call(jeu); if (p && p.catch) p.catch(() => {}); }
  } catch (e) { /* not available here */ }
}

// Floating numbers, LoL damage style: they pop, rise and fade on their own.
function degat(texte, genre, retard = 0) {
  setTimeout(() => {
    const d = el("span", `dv-pop ${genre}`, texte);
    d.style.setProperty("--x", `${Math.round(Math.random() * 160 - 80)}px`);
    $("degats").append(d);
    d.addEventListener("animationend", () => d.remove());
  }, retard);
}

// Particle fire behind the score: additive blending, particles cool from white to yellow, orange, red, then fade.
const brasier = (() => {
  const c = $("feu"), ctx = c.getContext("2d"), P = [], calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DEBIT = [0, 70, 160, 300], HAUT = [0, .6, .9, 1.35], GROS = [1, .7, .9, 1.15];   // particles per second and flame height per heat level
  let w = 0, h = 0, avant = 0, tourne = false, reste = 0;
  let n = 0;
  const o = {
    get niveau() { return n; }, set niveau(v) { n = v; lancer(); },
    gerbe(k) { if (calme) return; taille(); for (let i = 0; i < k; i++) naitre(1.5); lancer(); },
    fumee() { if (calme) return; taille(); for (let i = 0; i < 14; i++) naitre(.5, true); lancer(); },
  };
  function taille() {
    const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (Math.round(r.width * d) !== c.width || Math.round(r.height * d) !== c.height) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
    w = r.width; h = r.height; ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  function naitre(force = 1, fumee = false) {
    // the canvas overflows the pill by 60 px on each side and 50 px below: flames are born behind the pill, never at an edge
    const ph = $("score").offsetHeight, haut = h - 50 - ph, marge = 60 + ph * .35;
    P.push({ x: marge + Math.random() * (w - 2 * marge), y: haut + ph * (.15 + Math.random() * .3),
             vx: (Math.random() - .5) * 24, vy: -(70 + Math.random() * 90) * force * (HAUT[o.niveau] || .8),
             r: (12 + Math.random() * 12) * (GROS[o.niveau] || 1) * (fumee ? 1.2 : 1), vie: 0, duree: .5 + Math.random() * .5, fumee, phase: Math.random() * 6 });
    if (!fumee && o.niveau >= 3 && Math.random() < .12)   // sparks
      P.push({ x: marge + Math.random() * (w - 2 * marge), y: haut + 4, vx: (Math.random() - .5) * 80, vy: -(160 + Math.random() * 120), r: 1.6, vie: 0, duree: .7, etincelle: true, phase: 0 });
  }
  function couleur(p, k) {
    if (p.fumee) return `rgba(150,150,150,${.35 * (1 - k)})`;
    if (p.etincelle) return `rgba(255,230,150,${1 - k})`;
    const a = .75 * (1 - k) ** 1.2;
    if (k < .15) return `rgba(255,236,170,${a})`;
    if (k < .5) return `rgba(255,${Math.round(170 - (k - .15) * 260)},30,${a})`;
    return `rgba(${Math.round(240 - (k - .5) * 160)},${Math.round(60 - (k - .5) * 100)},8,${a * .7})`;
  }
  function image(now) {
    const dt = Math.min(.05, (now - (avant || now)) / 1000); avant = now;
    taille();
    reste += DEBIT[o.niveau] * dt;
    while (reste >= 1) { naitre(); reste--; }
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.vie += dt;
      const k = p.vie / p.duree;
      if (k >= 1) { P.splice(i, 1); continue; }
      p.x += (p.vx + Math.sin(now / 120 + p.phase) * 14) * dt; p.y += p.vy * dt;
      p.vx *= .97; if (!p.etincelle) p.vx += (w / 2 - p.x) * .9 * dt;   // flames lean toward the middle
      const r = p.etincelle ? p.r : p.r * (1 - k * .6);
      ctx.globalCompositeOperation = p.fumee ? "source-over" : "lighter";
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, couleur(p, k)); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
    if (o.niveau || P.length) requestAnimationFrame(image); else { tourne = false; avant = 0; ctx.clearRect(0, 0, w, h); }
  }
  function lancer() { if (!tourne && !calme && !$("score").hidden) { tourne = true; requestAnimationFrame(image); } }
  return o;
})();

// The total: fixed at the top, it counts up, pops on every gain and catches fire as the streak grows.
let affiche = 0, compteur = 0;
function majScore(gain) {
  const s = $("score"), depart = affiche, arrivee = total, t0 = performance.now(), duree = gain ? 700 : 0;
  cancelAnimationFrame(compteur);
  const pas = now => {
    const k = duree ? Math.min(1, (now - t0) / duree) : 1;
    affiche = Math.round(depart + (arrivee - depart) * (1 - (1 - k) ** 3));
    $("points").textContent = affiche.toLocaleString("fr-FR");
    if (k < 1) compteur = requestAnimationFrame(pas);
  };
  pas(t0);
  // heat: 0 cold, 1 warm (×2), 2 burning (×3-4), 3 on fire (×5+)
  const feu = serie >= 5 ? 3 : serie >= 3 ? 2 : serie >= 2 ? 1 : 0;
  s.dataset.feu = feu;
  brasier.niveau = feu;
  if (gain) brasier.gerbe(18 + feu * 22); else if (gain === 0) brasier.fumee();
  $("serie").textContent = serie >= 2 ? `×${serie}` : "";
  s.classList.remove("dv-gonfle", "dv-eteint");
  void s.offsetWidth;
  if (gain) s.classList.add("dv-gonfle");
  else if (gain === 0) s.classList.add("dv-eteint");
}

function suspects() {
  const presents = (clip.presents || []).filter(c => c !== clip.victime && JOUEURS[c]);
  const autres = melange(Object.keys(JOUEURS).filter(c => c !== clip.victime && !presents.includes(c)));
  return melange([clip.victime, ...melange(presents), ...autres].slice(0, NB_SUSPECTS));
}

function morty(cle) {
  const j = JOUEURS[cle], b = el("button", "dv-morty");
  b.type = "button";
  if (j.av) { const i = el("img"); i.alt = ""; i.src = `${RACINE}persos/${j.cle}.webp`; b.append(i); }
  else b.append(el("span", "dv-initiale", j.nom[0].toUpperCase()));
  b.append(el("span", "dv-pseudo", nomDe(j)));
  b.addEventListener("click", () => repondre(cle));
  return b;
}

function tiroir(ouvert) {
  $("tiroir").hidden = !ouvert; $("bas").hidden = ouvert;
  $("rejouer").hidden = ouvert || !video.ended;
}

// The champion to watch, top left: Data Dragon portrait when available, name always.
function suspectChampion() {
  if (!clip) return;
  const champ = DDRAGON[clip.champion] || clip.champion;
  $("nom-champion").textContent = lisible(clip.champion);
  $("champion").hidden = !version;
  if (version) $("champion").src = `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champ}.png`;
}

function mortSuivante() {
  clip = tirer();
  repondu = false;
  $("verdict").hidden = true; $("suspect").hidden = false; tiroir(false);
  jeu.dataset.format = clip.format || "portrait";
  suspectChampion();
  $("mortys").replaceChildren(...suspects().map(morty));
  const jv = JOUEURS[clip.victime];   // warm the cache so the verdict picture shows at once
  if (jv.av) for (const d of ["visages/", "devine/pleure/"]) new Image().src = `${RACINE}${d}${jv.cle}.webp`;
  video.poster = clip.poster || ""; fond.poster = clip.poster || "";   // preview image while the clip loads
  video.src = clip.src; fond.src = clip.src;
  appliquerSon();
  jouerClip();
  debut = performance.now();
  if (sac[0]?.poster) new Image().src = sac[0].poster;
  if (sac.length) { const l = document.createElement("link"); l.rel = "preload"; l.as = "video"; l.href = sac[0].src; document.head.append(l); }
}

function repondre(cle) {
  if (repondu) return;
  repondu = true;
  const bon = cle === clip.victime, gain = bon ? pointsMaintenant() : 0, j = JOUEURS[clip.victime], perdue = serie;
  joues++; total += gain;
  if (bon) { trouves++; serie++; meilleure = Math.max(meilleure, serie); } else serie = 0;
  $("tiroir").hidden = true; $("bas").hidden = true; $("rejouer").hidden = true; $("suspect").hidden = true;
  if (bon) {
    degat(`+${gain}`, "dv-or");
    if (serie >= 2) degat(`COMBO ×${serie}`, "dv-combo", 220);
  } else if (perdue >= 2) degat(`COMBO ×${perdue} PERDU`, "dv-rouge");
  majScore(bon ? gain : 0);
  // only the victim's picture: normal face when found, crying face when missed
  const v = $("visage");
  v.hidden = true; v.removeAttribute("src");   // never flash the previous player's picture
  if (j.av) { v.onload = () => { v.hidden = false; }; v.src = bon ? `${RACINE}visages/${j.cle}.webp` : `${RACINE}devine/pleure/${j.cle}.webp`; }
  $("pp").dataset.initiale = j.av ? "" : j.nom[0].toUpperCase();
  $("pp").className = `dv-pp ${bon ? "dv-reussi" : "dv-rate"}`;
  $("sceau").className = `dv-sceau ${bon ? "dv-reussi" : "dv-rate"}`;
  $("sceau").textContent = bon ? "Réussi" : "Raté";
  $("verdict").hidden = false;
  $("suivant").focus();
}

function entrer() {
  total = 0; serie = 0; meilleure = 0; trouves = 0; joues = 0;
  $("bilan").hidden = true;
  jeu.hidden = false;
  document.body.classList.add("dv-en-jeu");
  affiche = 0; $("score").hidden = false; majScore(null);
  mortSuivante();   // start the clip inside the click so autoplay is allowed
  pleinEcran();     // never awaited: some browsers leave the promise pending
}

// Stop: the score only shows now.
function terminer() {
  repondu = true; video.pause(); fond.pause();
  $("verdict").hidden = true; $("tiroir").hidden = true; $("bas").hidden = true; $("rejouer").hidden = true; $("score").hidden = true; $("suspect").hidden = true;
  const record = Math.max(total, memoire.lire("devine-record"));
  memoire.ecrire("devine-record", record);
  memoire.ecrire("devine-serie", Math.max(meilleure, memoire.lire("devine-serie")));
  $("total").textContent = `${total} pts`;
  $("resume").textContent = `${trouves} trouvé${trouves > 1 ? "s" : ""} sur ${joues}` + (meilleure >= 2 ? `, meilleur combo ×${meilleure}` : "") + `. Record : ${record} pts.`;
  $("bilan").hidden = false;
  if (joues) partie = { p_score: total, p_trouves: trouves, p_joues: joues, p_combo: meilleure };
  envoyer().then(() => classement());
}

// ---------- Live leaderboard (Supabase, Discord login shared with the monthly vote) ----------
const cfg = window.TROLL_CONFIG || {};
const sb = cfg.supabaseUrl && cfg.supabaseCle && window.supabase ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle) : null;
const ATTENTE = "devine-attente";   // a finished session waiting for the Discord login round trip
let session = null, partie = null, periode = "jour", minuterie = 0;
const attente = { lire() { try { return JSON.parse(sessionStorage.getItem(ATTENTE)); } catch (e) { return null; } },
                  ecrire(v) { try { v ? sessionStorage.setItem(ATTENTE, JSON.stringify(v)) : sessionStorage.removeItem(ATTENTE); } catch (e) { /* private mode */ } } };

async function envoyer() {
  const p = partie || attente.lire();
  if (!p || !sb) return;
  if (!session) { attente.ecrire(p); partie = null; return; }
  partie = null; attente.ecrire(null);
  const { error } = await sb.rpc("envoyer_score_devine", p);
  $("etat-classement").textContent = error ? (error.hint === "limite" ? "Trop de parties aujourd'hui, ce score ne compte pas." : "Le score n'a pas pu être envoyé.") : "";
}

async function connexion() {
  try { sessionStorage.setItem("connexion-retour", "/qui-ma-troll/devine/"); } catch (e) { /* private mode */ }
  await sb.auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + "/qui-ma-troll/troll-du-mois/" } });
}

function ligne(r) {
  const li = el("li", r.moi ? "dv-moi" : "");
  const a = el("span", "dv-av");
  if (r.avatar && /^https:\/\/cdn\.discordapp\.com\//.test(r.avatar)) a.style.backgroundImage = `url("${r.avatar}")`;
  else a.textContent = (r.pseudo || "?")[0].toUpperCase();
  li.append(el("b", "dv-rang", String(r.rang)), a, el("span", "dv-qui", r.pseudo || "Anonyme"),
            el("span", "dv-pts", `${r.score.toLocaleString("fr-FR")} pts`), el("small", "", `${r.trouves}/${r.joues}` + (r.combo >= 2 ? ` · ×${r.combo}` : "")));
  return li;
}

async function classement() {
  clearTimeout(minuterie);
  const zones = [...document.querySelectorAll(".dv-classement")].filter(z => z.offsetParent);
  if (!sb || !zones.length) return;
  const { data, error } = await sb.rpc("classement_devine", { p_periode: periode });
  for (const z of zones) {
    z.querySelectorAll("[data-periode]").forEach(b => b.setAttribute("aria-pressed", b.dataset.periode === periode));
    const ol = z.querySelector("ol");
    if (error) ol.replaceChildren(el("li", "dv-vide", "Classement indisponible pour l'instant."));
    else ol.replaceChildren(...(data.length ? data.map(ligne) : [el("li", "dv-vide", periode === "jour" ? "Personne aujourd'hui. La place est chaude." : "Personne encore.")]));
    z.querySelector(".dv-connexion").hidden = !!session;
  }
  minuterie = setTimeout(classement, 15000);   // live enough for a queue: refresh every 15 s while it's on screen
}

document.addEventListener("click", e => {
  const b = e.target.closest(".dv-classement [data-periode]");
  if (b) { periode = b.dataset.periode; classement(); }
  if (e.target.closest(".dv-connexion")) connexion();
});
if (sb) sb.auth.onAuthStateChange((_, s) => {
  const avant = session; session = s;
  if (s && !avant) envoyer().then(() => classement());
});

function sortir() {
  jeu.hidden = true; document.body.classList.remove("dv-en-jeu");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  accueil();
  classement();
}

function accueil() {
  const r = memoire.lire("devine-record"), s = memoire.lire("devine-serie");
  $("info-accueil").textContent = `${CLIPS.length} morts en stock.` + (r ? ` Ton record : ${r} pts, meilleur combo ×${s}.` : "");
}

$("jouer").addEventListener("click", entrer);
$("encore").addEventListener("click", entrer);
$("sortir").addEventListener("click", sortir);
$("quitter").addEventListener("click", () => $("bilan").hidden ? terminer() : sortir());
$("plein").addEventListener("click", pleinEcran);
$("fleche").addEventListener("click", () => tiroir(true));
$("fermer").addEventListener("click", () => tiroir(false));
$("rejouer").addEventListener("click", jouerClip);
$("suivant").addEventListener("click", mortSuivante);
document.addEventListener("keydown", e => {
  if (jeu.hidden) return;
  if (e.key === "Escape" && !document.fullscreenElement) $("bilan").hidden ? terminer() : sortir();
  if (e.key === "r" || e.key === "R") jouerClip();
  if ((e.key === "m" || e.key === "M") && clip?.son) $("muet").click();
  if (!$("tiroir").hidden && /^[1-9]$/.test(e.key)) $("mortys").children[+e.key - 1]?.click();
  if (e.key === "ArrowUp" && !$("bas").hidden) tiroir(true);
  if (e.key === "ArrowRight" && !$("verdict").hidden) mortSuivante();
});

// champion portraits come from Riot's Data Dragon; fetched in parallel, the game works without them
fetch("https://ddragon.leagueoflegends.com/api/versions.json").then(r => r.json()).then(v => { version = v[0]; suspectChampion(); }).catch(() => {});

(async () => {
  try {
    const [c, d] = await Promise.all([
      fetch(SOURCE, { cache: "no-cache" }).then(r => r.json()),
      fetch(RACINE + "donnees/dossiers.json", { cache: "no-cache" }).then(r => r.json()),
    ]);
    const discord = c.joueurs || {}, base = new URL(SOURCE);
    for (const j of d.joueurs) if (j.cle && j.cle !== "?") JOUEURS[j.cle] = { ...j, discord: discord[j.cle] };
    CLIPS = c.clips.filter(x => JOUEURS[x.victime]).map(x => ({ ...x, src: `${new URL(x.src, base).href}?v=${VERSION_CLIPS}`, poster: x.poster ? new URL(x.poster, base).href : "" }));
    accueil();
    classement();
    if (!CLIPS.length) $("jouer").disabled = true;
  } catch (e) {
    $("info-accueil").textContent = "Les morts n'ont pas pu être chargées. Recharge la page.";
    $("jouer").disabled = true;
  }
})();
}
