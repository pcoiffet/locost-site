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

// The total: a cartoon bubble drifting left and right along the top of the screen, bigger as the score climbs.
const bulle = { x: 0, vx: 45, t: 0 };
function placerBulle() {
  bulle.x = innerWidth * (.3 + Math.random() * .4); bulle.vx = (Math.random() < .5 ? -1 : 1) * 45;
}
function majScore(gain) {
  $("points").textContent = total.toLocaleString("fr-FR");
  $("score").style.setProperty("--taille", (1 + Math.min(1.4, Math.sqrt(total / 9000))).toFixed(3));
  if (gain) { const s = $("score"); s.classList.remove("dv-gonfle"); void s.offsetWidth; s.classList.add("dv-gonfle"); }
}
function derive(now) {
  if (!jeu.hidden) {
    const dt = Math.min(.05, (now - (bulle.t || now)) / 1000), s = $("score"), w = s.offsetWidth, h = s.offsetHeight;
    bulle.x += bulle.vx * dt;
    // top strip only, between the suspect chip (left) and the corner buttons (right), never through the middle
    const gauche = $("suspect").hidden ? 14 : $("suspect").getBoundingClientRect().right + 14;
    const minX = gauche + w / 2, maxX = innerWidth - 120 - w / 2;
    if (bulle.x < minX || bulle.x > maxX) { bulle.vx *= -1; bulle.x = Math.max(minX, Math.min(maxX, bulle.x)); }
    const y = Math.max(14, parseFloat(getComputedStyle(jeu).getPropertyValue("--haut")) || 14) + Math.sin(now / 700) * 4;
    s.style.translate = `${Math.round(bulle.x - w / 2)}px ${Math.round(y)}px`;
    s.style.rotate = `${(Math.sin(now / 900) * 6).toFixed(2)}deg`;
  }
  bulle.t = now;
  requestAnimationFrame(derive);
}
requestAnimationFrame(derive);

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
  video.src = clip.src; fond.src = clip.src;
  jouerClip();
  debut = performance.now();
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
  majScore(gain);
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
  $("score").hidden = false; placerBulle(); majScore(0);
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
}

function sortir() {
  jeu.hidden = true; document.body.classList.remove("dv-en-jeu");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  accueil();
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
    CLIPS = c.clips.filter(x => JOUEURS[x.victime]).map(x => ({ ...x, src: `${new URL(x.src, base).href}?v=${VERSION_CLIPS}` }));
    accueil();
    if (!CLIPS.length) $("jouer").disabled = true;
  } catch (e) {
    $("info-accueil").textContent = "Les morts n'ont pas pu être chargées. Recharge la page.";
    $("jouer").disabled = true;
  }
})();
}
