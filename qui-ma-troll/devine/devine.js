// « À qui cette mort ? » : endless guessing game. A real death clip from the group's games loops full screen,
// one translucent arrow opens "Voter" / "Revoir", the player picks the victim among the Mortys, then the next
// random death, forever. Points and combos pop like LoL damage numbers; the total only shows when the player stops.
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
  video.currentTime = 0; video.play().catch(() => {});
  fond.currentTime = 0; fond.play().catch(() => {});
}

function pleinEcran() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const p = (jeu.requestFullscreen || jeu.webkitRequestFullscreen).call(jeu); if (p && p.catch) p.catch(() => {}); }
  } catch (e) { /* not available here */ }
}

// Floating numbers, LoL damage style: they pop, rise and fade on their own.
function degat(texte, genre) {
  const d = el("span", `dv-pop ${genre}`, texte);
  d.style.setProperty("--x", `${Math.round(Math.random() * 120 - 60)}px`);
  $("degats").append(d);
  d.addEventListener("animationend", () => d.remove());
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

function menu(ouvert) {
  $("menu").hidden = !ouvert;
  $("fleche").classList.toggle("dv-ouverte", ouvert);
  $("fleche").setAttribute("aria-expanded", ouvert);
}

function mortSuivante() {
  clip = tirer();
  repondu = false;
  $("verdict").hidden = true; $("tiroir").hidden = true; $("bas").hidden = false; menu(false);
  jeu.dataset.format = clip.format || "portrait";
  const champ = DDRAGON[clip.champion] || clip.champion;
  $("champion").hidden = !version;
  if (version) $("champion").src = `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${champ}.png`;
  $("mortys").replaceChildren(...suspects().map(morty));
  video.src = clip.src; fond.src = clip.src;
  jouerClip();
  debut = performance.now();
  if (sac.length) { const l = document.createElement("link"); l.rel = "preload"; l.as = "video"; l.href = sac[0].src; document.head.append(l); }
}

function repondre(cle) {
  if (repondu) return;
  repondu = true;
  const bon = cle === clip.victime, gain = bon ? pointsMaintenant() : 0, j = JOUEURS[clip.victime];
  joues++; total += gain;
  if (bon) { trouves++; serie++; meilleure = Math.max(meilleure, serie); } else serie = 0;
  $("tiroir").hidden = true; $("bas").hidden = true;
  if (bon) {
    degat(`+${gain}`, "dv-or");
    if (serie >= 2) setTimeout(() => degat(`COMBO ×${serie}`, "dv-combo"), 180);
  } else degat("RATÉ", "dv-rouge");
  $("pleure").src = j.av ? `${RACINE}pleurs/${j.cle}.webp` : "";
  $("pleure").hidden = !j.av;
  $("qui").textContent = `${nomDe(j)} · ${lisible(clip.champion)}`;
  $("verdict").hidden = false;
  $("suivant").focus();
}

function entrer() {
  total = 0; serie = 0; meilleure = 0; trouves = 0; joues = 0;
  $("bilan").hidden = true;
  jeu.hidden = false;
  document.body.classList.add("dv-en-jeu");
  mortSuivante();   // start the clip inside the click so autoplay is allowed
  pleinEcran();     // never awaited: some browsers leave the promise pending
}

// Stop: the score only shows now.
function terminer() {
  repondu = true; video.pause(); fond.pause();
  $("verdict").hidden = true; $("tiroir").hidden = true; $("bas").hidden = true;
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
$("fleche").addEventListener("click", () => menu($("menu").hidden));
$("voter").addEventListener("click", () => { menu(false); $("tiroir").hidden = false; $("bas").hidden = true; });
$("revoir").addEventListener("click", () => { menu(false); jouerClip(); });
$("fermer").addEventListener("click", () => { $("tiroir").hidden = true; $("bas").hidden = false; jouerClip(); });
$("suivant").addEventListener("click", mortSuivante);
document.addEventListener("keydown", e => {
  if (jeu.hidden) return;
  if (e.key === "Escape" && !document.fullscreenElement) $("bilan").hidden ? terminer() : sortir();
  if (e.key === "r" || e.key === "R") jouerClip();
});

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
  // champion portraits come from Riot's Data Dragon; the game works without them
  try { version = (await fetch("https://ddragon.leagueoflegends.com/api/versions.json").then(r => r.json()))[0]; } catch (e) { version = ""; }
})();
}
