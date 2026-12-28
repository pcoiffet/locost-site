// « À qui cette mort ? » : a real death clip from the group's games plays, the player clicks the victim.
// Clips are listed in clips.json; players (names, avatars) come from the report's donnees/dossiers.json.
"use strict";
{
const RACINE = "/qui-ma-troll/", ICI = RACINE + "devine/";
// The clip list lives next to the videos on Cloudflare R2, written by recolte.py on BetifyBlackjack's PC.
const SOURCE = "https://pub-248838650d0040ecb630299f542e6ee4.r2.dev/clips.json";   // empty = local clips.json
const MANCHES = 5, NB_SUSPECTS = 6, MAX = 1000, MIN = 200;
const $ = id => document.getElementById(id);
const el = (tag, cls, ...dedans) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...dedans.filter(x => x != null && x !== "")); return e; };
const melange = t => { const a = [...t]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const minute = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const nomDe = j => j.discord || j.nom;   // Discord pseudo once the mapping exists, LoL name until then

let CLIPS = [], JOUEURS = {}, partie = [], n = 0, total = 0, trouves = 0, debut = 0, repondu = false, minuteur = null;
const video = $("clip");

function visage(j) {
  const e = el("span", "dv-visage");
  if (j.av) e.style.backgroundImage = `url(${RACINE}visages/${j.cle}.webp)`; else e.textContent = j.nom[0].toUpperCase();
  return e;
}

// Points fall from MAX to MIN over the clip, so a fast answer is worth more.
function pointsMaintenant() {
  const duree = video.duration || 12, ecoule = (performance.now() - debut) / 1000;
  return Math.round(MAX - (MAX - MIN) * Math.min(1, ecoule / duree));
}

function suspects(clip) {
  const autres = Object.keys(JOUEURS).filter(c => c !== clip.victime);
  const presents = (clip.presents || []).filter(c => c !== clip.victime && JOUEURS[c]);
  const reste = melange(autres.filter(c => !presents.includes(c)));
  return melange([clip.victime, ...presents, ...reste].slice(0, NB_SUSPECTS));
}

function indice(texte) { $("indices").append(el("li", null, texte)); }

function tic() {
  if (repondu) return;
  const p = pointsMaintenant(), clip = partie[n];
  $("points-manche").textContent = `${p} pts en jeu`;
  $("jauge").style.width = `${((p - MIN) / (MAX - MIN)) * 100}%`;
  const s = (performance.now() - debut) / 1000, vus = $("indices").children.length;
  if (s > 4 && vus < 1) indice(`Tué par ${clip.tueur}`);
  if (s > 8 && vus < 2) indice(`À ${minute(clip.t)}, ${clip.file} du ${clip.date}`);
  minuteur = requestAnimationFrame(tic);
}

function manche() {
  const clip = partie[n];
  repondu = false;
  $("numero").textContent = `Mort ${n + 1} / ${partie.length}`;
  $("total").textContent = `${total} pts`;
  $("indices").replaceChildren();
  $("verdict").hidden = true;
  $("suivant").hidden = true;
  const zone = $("suspects");
  zone.replaceChildren(...suspects(clip).map(cle => {
    const j = JOUEURS[cle], b = el("button", "dv-suspect", visage(j), el("span", "dv-nom", nomDe(j)));
    b.type = "button"; b.dataset.cle = cle;
    b.addEventListener("click", () => repondre(cle, b));
    return b;
  }));
  video.src = clip.src;
  video.currentTime = 0;
  const lancer = () => { debut = performance.now(); cancelAnimationFrame(minuteur); minuteur = requestAnimationFrame(tic); };
  video.play().then(lancer).catch(lancer);   // muted + playsinline: autoplay is allowed on phones
}

function repondre(cle, bouton) {
  if (repondu) return;
  repondu = true;
  cancelAnimationFrame(minuteur);
  const clip = partie[n], bon = cle === clip.victime, gain = bon ? pointsMaintenant() : 0, j = JOUEURS[clip.victime];
  total += gain; if (bon) trouves++;
  for (const b of $("suspects").children) {
    b.disabled = true;
    if (b.dataset.cle === clip.victime) b.classList.add("dv-coupable");
  }
  if (!bon) bouton.classList.add("dv-rate");
  $("indices").replaceChildren();
  const portrait = el("img"); portrait.alt = ""; portrait.src = j.av ? `${RACINE}pleurs/${j.cle}.webp` : "";
  if (!j.av) portrait.hidden = true;
  $("verdict").replaceChildren(
    portrait,
    el("div", null,
      el("p", "dv-sentence", bon ? `+${gain} pts` : "Raté"),
      el("p", null, `${clip.champion} de ${nomDe(j)}, tué par ${clip.tueur} à ${minute(clip.t)}.`)));
  $("verdict").hidden = false;
  $("total").textContent = `${total} pts`;
  $("points-manche").textContent = "";
  $("suivant").hidden = false;
  $("suivant").textContent = n + 1 < partie.length ? "Mort suivante" : "Voir le score";
  $("suivant").focus();
}

function titre(ratio) {
  if (ratio >= .8) return "Tu les connais trop bien. C'est suspect.";
  if (ratio >= .55) return "Œil de coach. Personne ne t'a rien demandé.";
  if (ratio >= .3) return "Moyen. Comme leurs games.";
  return "Tu ne regardes jamais leurs morts. Tu as bien raison.";
}

function fin() {
  $("manche").hidden = true; $("fin").hidden = false;
  video.pause();
  const max = partie.length * MAX, record = Math.max(total, +localStorage.getItem("devine-record") || 0);
  try { localStorage.setItem("devine-record", record); } catch (e) { /* private mode */ }
  $("titre-fin").textContent = titre(total / max);
  $("score-fin").textContent = `${total} pts`;
  $("detail-fin").textContent = `${trouves} coupable${trouves > 1 ? "s" : ""} trouvé${trouves > 1 ? "s" : ""} sur ${partie.length}. Record : ${record} pts.`;
}

function nouvellePartie() {
  partie = melange(CLIPS).slice(0, MANCHES); n = 0; total = 0; trouves = 0;
  $("accueil").hidden = true; $("fin").hidden = true; $("manche").hidden = false;
  manche();
}

$("jouer").addEventListener("click", nouvellePartie);
$("rejouer").addEventListener("click", nouvellePartie);
$("suivant").addEventListener("click", () => { n++; n < partie.length ? manche() : fin(); });

(async () => {
  try {
    const [c, d] = await Promise.all([
      fetch(SOURCE || ICI + "clips.json", { cache: "no-cache" }).then(r => r.json()),
      fetch(RACINE + "donnees/dossiers.json", { cache: "no-cache" }).then(r => r.json()),
    ]);
    const discord = c.joueurs || {}, base = new URL(SOURCE || ICI + "clips.json", location.href);
    for (const j of d.joueurs) if (j.cle && j.cle !== "?") JOUEURS[j.cle] = { ...j, discord: discord[j.cle] };
    CLIPS = c.clips.filter(x => JOUEURS[x.victime]).map(x => ({ ...x, src: new URL(x.src, base).href }));
    $("info-accueil").textContent = `${CLIPS.length} mort${CLIPS.length > 1 ? "s" : ""} en stock, mises à jour le ${c.maj.split("-").reverse().join("/")}.`;
    if (!CLIPS.length) $("jouer").disabled = true;
  } catch (e) {
    $("info-accueil").textContent = "Les morts n'ont pas pu être chargées. Recharge la page.";
    $("jouer").disabled = true;
  }
})();
}
