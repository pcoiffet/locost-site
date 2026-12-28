// « À qui cette mort ? » : endless guessing game. A real death clip from the group's games plays full screen,
// the player opens the vote drawer and picks the victim among the Mortys. Then the next random death, forever.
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
const minute = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const nomDe = j => j.discord || j.nom;   // Discord pseudo when clips.json provides it, LoL name otherwise
const memoire = { lire: k => { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } },
                  ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };

let CLIPS = [], JOUEURS = {}, sac = [], clip = null, total = 0, serie = 0, debut = 0, repondu = true, minuteur = null;
const video = $("clip"), fond = $("fond"), jeu = $("jeu");

// Shuffle bag: every clip comes once before any repeats, and never the same one twice in a row.
function tirer() {
  if (!sac.length) { sac = melange(CLIPS); if (clip && sac.length > 1 && sac[0] === clip) sac.push(sac.shift()); }
  return sac.shift();
}

function pointsMaintenant() {
  const ecoule = (performance.now() - debut) / 1000;
  return Math.round(MAX - (MAX - MIN) * Math.min(1, ecoule / DECOMPTE));
}

function tic() {
  if (repondu) return;
  const p = pointsMaintenant(), s = (performance.now() - debut) / 1000, vus = $("indices").children.length;
  $("enjeu").textContent = `${p} pts`;
  $("jauge").style.width = `${((p - MIN) / (MAX - MIN)) * 100}%`;
  if (s > 5 && vus < 1) $("indices").append(el("li", null, `Tué par ${clip.tueur}`));
  if (s > 10 && vus < 2) $("indices").append(el("li", null, `À ${minute(clip.t)}, ${clip.file} du ${clip.date}`));
  minuteur = requestAnimationFrame(tic);
}

function jouerClip() {
  video.currentTime = 0; video.play().catch(() => {});
  fond.currentTime = 0; fond.play().catch(() => {});
}

// Fullscreen toggle: some browsers refuse it or never answer, the fixed layer covers the page anyway.
function pleinEcran() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else { const p = (jeu.requestFullscreen || jeu.webkitRequestFullscreen).call(jeu); if (p && p.catch) p.catch(() => {}); }
  } catch (e) { /* not available here */ }
}

function suspects() {
  const presents = (clip.presents || []).filter(c => c !== clip.victime && JOUEURS[c]);
  const autres = melange(Object.keys(JOUEURS).filter(c => c !== clip.victime && !presents.includes(c)));
  return melange([clip.victime, ...melange(presents), ...autres].slice(0, NB_SUSPECTS));
}

function morty(cle) {
  const j = JOUEURS[cle], b = el("button", "dv-morty");
  b.type = "button"; b.dataset.cle = cle;
  if (j.av) { const i = el("img"); i.alt = ""; i.src = `${RACINE}persos/${j.cle}.webp`; b.append(i); }
  else b.append(el("span", "dv-initiale", j.nom[0].toUpperCase()));
  b.append(el("span", "dv-pseudo", nomDe(j)));
  b.addEventListener("click", () => repondre(cle));
  return b;
}

function mortSuivante() {
  clip = tirer();
  repondu = false;
  $("indices").replaceChildren();
  $("verdict").hidden = true; $("tiroir").hidden = true; $("bas").hidden = false;
  $("mortys").replaceChildren(...suspects().map(morty));
  video.src = clip.src; fond.src = clip.src;
  jouerClip();
  debut = performance.now();
  cancelAnimationFrame(minuteur); minuteur = requestAnimationFrame(tic);
  // warm up the next clip so the chain feels instant
  if (sac.length) { const l = document.createElement("link"); l.rel = "preload"; l.as = "video"; l.href = sac[0].src; document.head.append(l); }
}

function repondre(cle) {
  if (repondu) return;
  repondu = true;
  cancelAnimationFrame(minuteur);
  const bon = cle === clip.victime, gain = bon ? pointsMaintenant() : 0, j = JOUEURS[clip.victime];
  total += gain; serie = bon ? serie + 1 : 0;
  memoire.ecrire("devine-record", Math.max(total, memoire.lire("devine-record")));
  memoire.ecrire("devine-serie", Math.max(serie, memoire.lire("devine-serie")));
  compteurs();
  $("tiroir").hidden = true; $("bas").hidden = true; $("indices").replaceChildren();
  $("pleure").src = j.av ? `${RACINE}pleurs/${j.cle}.webp` : "";
  $("pleure").hidden = !j.av;
  $("gain").textContent = bon ? `+${gain}` : `Raté, c'était ${nomDe(j)}`;
  $("gain").classList.toggle("dv-rate", !bon);
  $("detail").textContent = `${clip.champion} de ${nomDe(j)}, tué par ${clip.tueur} à ${minute(clip.t)}.`;
  $("verdict").hidden = false;
  $("suivant").focus();
}

function compteurs() {
  $("total").textContent = `${total} pts`;
  $("serie").textContent = serie >= 2 ? `Série ×${serie}` : "";
}

function entrer() {
  total = 0; serie = 0; compteurs();
  jeu.hidden = false;
  document.body.classList.add("dv-en-jeu");
  mortSuivante();   // start the clip inside the click, before anything async, so autoplay is allowed
  pleinEcran();     // never awaited: some browsers leave the promise pending
}

function sortir() {
  repondu = true; cancelAnimationFrame(minuteur); video.pause(); fond.pause();
  jeu.hidden = true; document.body.classList.remove("dv-en-jeu");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  accueil();
}

function accueil() {
  const r = memoire.lire("devine-record"), s = memoire.lire("devine-serie");
  $("info-accueil").textContent = `${CLIPS.length} morts en stock.` + (r ? ` Ton record : ${r} pts, meilleure série ×${s}.` : "");
}

$("jouer").addEventListener("click", entrer);
$("quitter").addEventListener("click", sortir);
$("plein").addEventListener("click", pleinEcran);
$("voter").addEventListener("click", () => { $("tiroir").hidden = false; $("bas").hidden = true; });
$("fermer").addEventListener("click", () => { $("tiroir").hidden = true; $("bas").hidden = false; jouerClip(); });
$("revoir").addEventListener("click", jouerClip);
$("revoir2").addEventListener("click", jouerClip);
$("suivant").addEventListener("click", mortSuivante);
document.addEventListener("keydown", e => {
  if (jeu.hidden) return;
  if (e.key === "Escape" && !document.fullscreenElement) sortir();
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
})();
}
