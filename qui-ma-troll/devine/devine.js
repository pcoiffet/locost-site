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

// Points fly into the score: "+N" pops in the middle of the screen, then shrinks into the pill, which swallows it.
function envol(texte, arrivee) {
  const d = el("span", "dv-pop dv-or", texte), s = $("score");
  $("degats").append(d);
  const a = d.getBoundingClientRect(), b = s.getBoundingClientRect();
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  if (calme || !d.animate) { d.remove(); arrivee(); return; }
  const anim = d.animate([
    { transform: "translate(0,0) scale(.4)", opacity: 0 },
    { transform: "translate(0,0) scale(1.25)", opacity: 1, offset: .18 },
    { transform: "translate(0,0) scale(1)", opacity: 1, offset: .45 },
    { transform: `translate(${dx}px,${dy}px) scale(.25)`, opacity: .2 },
  ], { duration: 950, easing: "cubic-bezier(.5,0,.75,0)" });
  anim.onfinish = () => { d.remove(); arrivee(); };
}
// Combo banner right under the score: one at a time, stamped in, gone in about a second.
function bandeau(texte, genre) {
  $("degats").querySelectorAll(".dv-bandeau").forEach(x => x.remove());
  const d = el("span", `dv-bandeau ${genre}`, texte);
  $("degats").append(d);
  d.addEventListener("animationend", () => d.remove());
}
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Fire behind the score: a small WebGL shader (fractal noise rising through a rounded-rectangle distance field,
// black-body colour ramp). Heat follows the streak; each gain flares it up, a miss chokes it.
const brasier = (() => {
  const c = $("feu"), gl = !calme && (c.getContext("webgl", { premultipliedAlpha: true, alpha: true }) || null);
  let n = 0, chaleur = 0, sursaut = 0, tourne = false, t0 = performance.now(), avant = 0, prog = null, u = {};
  const CIBLE = [0, .45, .8, 1.15];
  if (gl) {
    const vs = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
    const fs = `precision mediump float;uniform vec2 R;uniform float T,H;uniform vec4 P;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float no(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*no(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float sd(vec2 p,vec2 c,vec2 b,float r){vec2 q=abs(p-c)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){vec2 p=gl_FragCoord.xy;vec2 c=(P.xy+P.zw)*.5,b=(P.zw-P.xy)*.5;
float n1=fbm(p*vec2(.035,.022)-vec2(0.,T*1.9));float n2=fbm(p*vec2(.07,.045)+vec2(5.,-T*3.3));
float up=clamp((p.y-c.y)/max(b.y,1.),0.,1.);
vec2 q=p;q.y-=(n1*1.2+n2*.5-.75)*52.*H*up;q.x+=(n2-.5)*18.*H*up;
float d=sd(q,c,b,b.y);float len=(10.+78.*H)*mix(.25,1.,up)*(.65+.7*n1);
float v=clamp(1.-d/len,0.,1.)*smoothstep(0.,.2,H)*smoothstep(-.9,.4,(p.y-c.y)/max(b.y,1.));v=pow(v,1.7);
vec3 col=clamp(vec3(1.7*v,1.5*v*v,1.6*v*v*v*v-.25),0.,1.);
gl_FragColor=vec4(col*min(1.,v*1.3),min(1.,v*1.1));}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
    else {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      for (const k of ["R", "T", "H", "P"]) u[k] = gl.getUniformLocation(prog, k);
    }
  }
  function image(now) {
    const dt = Math.min(.05, (now - (avant || now)) / 1000); avant = now;
    chaleur += (CIBLE[n] - chaleur) * Math.min(1, dt * 2.5);
    sursaut *= Math.exp(-dt * 3);
    const H = Math.max(0, chaleur + sursaut);
    const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
    const W = Math.round(r.width * k), Hh = Math.round(r.height * k);
    if (c.width !== W || c.height !== Hh) { c.width = W; c.height = Hh; }
    // the pill sits 60 px in from the sides and 50 px up from the bottom of the canvas
    const ph = $("score").offsetHeight;
    gl.viewport(0, 0, W, Hh);
    gl.uniform2f(u.R, W, Hh); gl.uniform1f(u.T, (now - t0) / 1000); gl.uniform1f(u.H, H);
    gl.uniform4f(u.P, 60 * k, 50 * k, W - 60 * k, (50 + ph) * k);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (H > .01 || n) requestAnimationFrame(image); else { tourne = false; avant = 0; gl.clear(gl.COLOR_BUFFER_BIT); }
  }
  function lancer() { if (prog && !tourne && !$("score").hidden) { tourne = true; requestAnimationFrame(image); } }
  return {
    get niveau() { return n; }, set niveau(v) { n = v; lancer(); },
    gerbe() { sursaut = Math.max(sursaut, .55); lancer(); },
    fumee() { chaleur = 0; sursaut = -.3; lancer(); },
  };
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
  if (gain) brasier.gerbe(); else if (gain === 0) brasier.fumee();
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
  if (jv.av) for (const d of ["devine/visage/", "devine/pleure/"]) new Image().src = `${RACINE}${d}${jv.cle}.webp`;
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
    envol(`+${gain.toLocaleString("fr-FR")}`, () => {
      majScore(gain);
      if (serie >= 2) bandeau(`COMBO ×${serie}`, "dv-combo");
    });
  } else {
    majScore(0);
    if (perdue >= 2) bandeau(`COMBO ×${perdue} PERDU`, "dv-rouge");
  }
  // only the victim's picture: normal face when found, crying face when missed
  const v = $("visage");
  v.hidden = true; v.removeAttribute("src");   // never flash the previous player's picture
  if (j.av) { v.onload = () => { v.hidden = false; }; v.src = bon ? `${RACINE}devine/visage/${j.cle}.webp` : `${RACINE}devine/pleure/${j.cle}.webp`; }
  $("pp").dataset.initiale = j.av ? "" : j.nom[0].toUpperCase();
  $("pp").className = `dv-pp ${bon ? "dv-reussi" : "dv-rate"}`;
  $("sceau").className = `dv-sceau ${bon ? "dv-reussi" : "dv-rate"}`;
  $("sceau").textContent = bon ? "Réussi" : "Raté";
  $("verdict").hidden = false;
  $("suivant").focus();
}

function entrer() {
  total = 0; serie = 0; meilleure = 0; trouves = 0; joues = 0;
  $("bilan").hidden = true; $("lanceur").hidden = true; jeu.classList.remove("dv-au-lanceur");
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
let session = null, partie = null, periode = "tout", minuterie = 0;   // all time only (Paul, 2026-12-29)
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

// Back to the launcher (the page opens on it): no game UI, the ranking, a blurred random death behind.
function sortir() {
  repondu = true; video.pause(); fond.pause();
  for (const id of ["bilan", "verdict", "tiroir", "bas", "rejouer", "score", "suspect"]) $(id).hidden = true;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  jeu.classList.add("dv-au-lanceur"); $("lanceur").hidden = false;
  accueil();
  classement();
}

function accueil() {
  const c = CLIPS.length && CLIPS[Math.floor(Math.random() * CLIPS.length)];
  if (c && c.poster) jeu.style.setProperty("--affiche", `url("${c.poster}")`);
  const r = memoire.lire("devine-record"), s = memoire.lire("devine-serie");
  $("info-accueil").textContent = `${CLIPS.length} morts en stock.` + (r ? ` Ton record : ${r} pts, meilleur combo ×${s}.` : "");
}

$("jouer").addEventListener("click", entrer);
$("encore").addEventListener("click", entrer);
$("sortir").addEventListener("click", sortir);
$("quitter").addEventListener("click", () => !$("lanceur").hidden ? location.assign("/qui-ma-troll/") : $("bilan").hidden ? terminer() : sortir());
$("plein").addEventListener("click", pleinEcran);
$("fleche").addEventListener("click", () => tiroir(true));
$("fermer").addEventListener("click", () => tiroir(false));
$("rejouer").addEventListener("click", jouerClip);
$("suivant").addEventListener("click", mortSuivante);
document.addEventListener("keydown", e => {
  if (!$("lanceur").hidden) { if (e.key === "Enter" && document.activeElement === document.body) $("jouer").click(); return; }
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
