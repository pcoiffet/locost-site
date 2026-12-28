"use strict";
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RACINE = "/qui-ma-troll/", BUREAU = document.body.dataset.bureau === "1" ? RACINE + "bureau-des-pleurs/" : "";
const SEMAINES = JSON.parse($("#semaines").textContent);   // every published week, oldest first; `page` = old frozen page (S1 to S4)
const DISPO = SEMAINES.filter(w => !w.page).map(w => w.n), DERNIERE = DISPO.at(-1);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const f = (x, d = 1) => x.toFixed(d).replace(".", ",");
const s = (n, mot) => `${n} ${mot}${Math.abs(n) >= 2 ? "s" : ""}`;
const signe = x => (x > 0 ? "+" : x < 0 ? "−" : "") + f(Math.abs(x));
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
const CH = { MonkeyKing: "Wukong", FiddleSticks: "Fiddlesticks", Chogath: "Cho'Gath", Kaisa: "Kai'Sa", Khazix: "Kha'Zix", Velkoz: "Vel'Koz", KSante: "K'Sante", Belveth: "Bel'Veth", KogMaw: "Kog'Maw", RekSai: "Rek'Sai", JarvanIV: "Jarvan IV", DrMundo: "Dr. Mundo", Leblanc: "LeBlanc" };
const champ = c => CH[c] || c.replace(/([a-z])([A-Z])/g, "$1 $2");
let D, C, sel = null, suivi = null, joueur = null;      // D: week data, C: ranked players, worst first

const nom = i => esc(D.joueurs[i].nom);
const tete = (i, t = "") => { const j = D.joueurs[i]; return j.av ? `<span class="tete-j ${t}" style="background-image:url(${RACINE}visages/${j.cle}.webp)"></span>` : `<span class="tete-j ${t}">${esc(j.nom[0].toUpperCase())}</span>`; };
const corps = (i, pleure) => { const j = D.joueurs[i]; return j.pied ? `<img alt="" src="${RACINE}${pleure ? "pleurs" : "persos"}/${j.cle}.webp">` : `<span class="initiale">${esc(j.nom[0].toUpperCase())}</span>`; };
// diverging colour: grey in the middle, red = troll or loss, blue = clean or win
const teinte = t => { t = Math.max(-1, Math.min(1, t)); return `color-mix(in oklab, ${t > 0 ? "var(--rouge)" : "var(--bleu)"} ${Math.round(Math.abs(t) * 100)}%, var(--neutre))`; };
const typo = racine => { const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, v = n.data.replace(/ ([:;?!»%])/g, "\u00a0$1").replace(/« /g, "«\u00a0"); if (v !== n.data) n.data = v; } };
const activer = (el, fn) => { el.addEventListener("click", fn); el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(e); } }); };

const surnom = (p, c) => D.folk.find(l => l.p === p && l.c === c)?.sn || champ(c);   // yeyo671's Nunu is the Nunul

/* ------------------------------------------------------------------ opening scene */
const scene = $("#scene"), ciel = $("#ciel"), cx = ciel.getContext("2d");
let W = 0, H = 0, Eh = 0, Eb = 0, mob = false, trou = { x: 0, y: 0, r: 0 }, astres = [], etoiles = [], disque = [], halo = null, lueur = null, visible = true;

function placer() {
  W = scene.clientWidth; mob = innerWidth <= 720;
  if (vote.on) { placerVote(); return; }
  const n = C.length, sc = C.map(j => j.sem.score), haut = Math.max(...sc), bas = Math.min(...sc), etendue = Math.max(4, haut - bas);
  astres.forEach(a => a.el.remove());
  let ech;
  if (!n) {                                             // nobody played enough: the hole waits alone
    astres = []; const tt = $(".titre").offsetHeight; H = mob ? tt + 300 : 560;
    trou = mob ? { x: W * .5, y: tt + 160, r: 62 } : { x: Math.max(200, W * .26), y: H * .52, r: Math.min(128, W * .1) };
  } else if (mob) {
    const tt = $(".titre").offsetHeight + 16, pas = 96;
    trou = { x: W * .2, y: tt + 118, r: 62 };
    const y0 = tt + 118, y1 = y0 + 190 + (n - 2) * pas + Math.min(120, etendue * 5) + 34;
    ech = v => y0 + 40 + (haut - v) / etendue * (y1 - y0 - 40);
    let y = -1e9;
    astres = C.map((j, i) => {
      const t = i ? 76 : 176, vrai = ech(j.sem.score); y = i === 0 ? y0 : Math.max(vrai, y + (i === 1 ? 190 : pas) + (i > 1 && j.sem.score <= 50 && C[i - 1].sem.score > 50 ? 34 : 0));
      return { j, t, vrai, hx: i ? W * (i % 2 ? .3 : .7) : W * .68, hy: y, un: !i };
    });
    H = astres.at(-1).hy + (n > 1 ? 84 : 170);           // alone, the troll needs room for his score
  } else {
    H = Math.min(820, Math.max(700, innerHeight - 64));
    trou = { x: Math.max(90, W * .115), y: H * .56, r: Math.min(128, W * .1) };
    const x0 = trou.x + trou.r * 2 + 90, x1 = W - Math.max(90, (W - 1240) / 2 + 40);
    ech = v => x0 + (haut - v) / etendue * (x1 - x0);
    const rangs = n > 5 ? 2 : 1, y0 = $(".titre").offsetHeight + 40; H = Math.max(H, y0 + 96 + rangs * 160); trou.y = H * .56;
    const y1 = H - 96, base = Math.max(84, Math.min(150, (x1 - x0) / n * rangs * .82, (y1 - y0) / rangs - 66));   // a figure plus its name and score must fit in its row
    astres = C.map((j, i) => ({ j, t: i ? base : Math.min(250, base * 1.75), vrai: ech(j.sem.score), hx: ech(j.sem.score), hy: 0, un: !i, r: i ? (i % rangs) : 0 }));
    astres.forEach((a, i) => { a.hy = a.un ? H * .57 : rangs === 2 ? (a.r ? y1 - base / 2 - 26 : y0 + base / 2 + 14) : (y0 + y1) / 2 + (i % 2 ? 46 : -20); });
    for (let r = 0; r < rangs; r++) {                  // same row: keep the order, push apart what overlaps; the thin line still points to the real score
      const l = astres.filter(a => !a.un && a.r === r), e = Math.max(base + 10, 122, Math.min(136, (W - 150 - astres[0].hx - astres[0].t / 2) / Math.max(1, l.length - 1)));
      let min = astres[0].hx + astres[0].t / 2 + 74; l.forEach(a => { a.hx = Math.max(a.hx, min); min = a.hx + e; });
      let max = W - 76; l.slice().reverse().forEach(a => { a.hx = Math.min(a.hx, max); max = a.hx - e; });
    }
  }
  installer();
  if (n) axe(ech, haut, bas);
}
function installer() {                                  // size the canvas, then put everyone in place
  $("#axe").innerHTML = ""; scene.style.setProperty("--h", H + "px");
  const dpr = Math.min(2, devicePixelRatio || 1), S2 = Math.ceil(trou.r * 3.7);   // the glow may spill past the scene: the canvas grows instead of cutting it
  Eh = Math.max(0, Math.ceil(S2 - trou.y)); Eb = Math.max(0, Math.ceil(trou.y + S2 - H));
  Object.assign(ciel.style, { top: -Eh + "px", height: H + Eh + Eb + "px" });
  ciel.width = W * dpr; ciel.height = (H + Eh + Eb) * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, Eh * dpr);
  disque = Array.from({ length: mob ? 150 : 280 }, () => ({ a: Math.random() * 6.283, d: 1.45 + Math.pow(Math.random(), 1.5) * 1.75, l: .1 + Math.random() * .4, e: Math.random() * 1.5 + .5 }));
  peindreHalo(); boucle.une = false;                     // the canvas was just cleared: redraw it once, even with reduced motion
  astres.forEach((a, i) => {
    if (a.vote) { monterSuspect(a); return; }
    const el = a.el = document.createElement("button"), j = a.j;
    el.type = "button"; el.className = "corps" + (a.un ? " un" : "") + (mob && !a.un ? " ligne" + (i % 2 ? "" : " droite") : "");
    el.style.setProperty("--t", a.t + "px");
    el.innerHTML = corps(D.joueurs.indexOf(j), a.un || j.sem.score > 50) + `<span><b>${a.un ? "" : esc(j.nom)}</b><br><span class="pts">${f(j.sem.score)}</span></span>`;
    if (a.un) el.querySelector("b").nextSibling.remove();
    el.setAttribute("aria-label", `${j.nom}, ${f(j.sem.score)} sur 100, voir sa fiche`);
    Object.assign(a, { x: a.hx, y: a.hy, vx: 0, vy: 0, z: 1, ph: Math.random() * 6.3, rot: 0, etat: "" });
    saisir(a, D.joueurs.indexOf(j)); $("#corps").append(el);
    a.w = el.offsetWidth; a.hh = el.offsetHeight;
  });
  bouger(0, 0);                                         // everyone in place before the first animation frame
}

function axe(ech, haut, bas) {
  const svg = $("#axe"); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  if (mob) {
    const k = astres.findIndex(x => x.j.sem.score <= 50), y = k > 1 ? (astres[k - 1].hy + astres[k].hy) / 2 : 0;
    svg.innerHTML = y ? `<line x1="20" x2="${W - 20}" y1="${y}" y2="${y}" stroke="var(--neutre)" stroke-dasharray="6 4"/><rect x="${W / 2 - 92}" y="${y - 10}" width="184" height="20" fill="var(--nuit)"/><text x="${W / 2}" y="${y + 4}" text-anchor="middle" style="fill:var(--gris)">50, la moyenne du groupe</text>` : ""; return;
  }
  const a = ech(haut), b = ech(bas), t = [];
  for (let v = Math.ceil(bas / 5) * 5; v <= haut; v += 5) if (Math.abs(v - 50) > .1 && Math.abs(ech(v) - ech(50)) > 100) t.push(v);
  const p = H - 46, L = (v, txt, c = "") => `<text x="${ech(v)}" y="${p + 24}" text-anchor="middle" ${c}>${txt}</text>`;
  const m50 = 50 <= haut && 50 >= bas;
  svg.innerHTML = `<defs><linearGradient id="g"><stop stop-color="var(--rouge)"/><stop offset=".5" stop-color="var(--neutre)"/><stop offset="1" stop-color="var(--bleu)"/></linearGradient></defs>`
    + `<rect x="${a}" y="${p - 1.5}" width="${b - a}" height="3" rx="1.5" fill="url(#g)"/>`
    + t.map(v => L(v, v)).join("") + (m50 ? `<line x1="${ech(50)}" x2="${ech(50)}" y1="${p - 9}" y2="${p + 9}" stroke="var(--gris)" stroke-width="1.5"/>` + L(50, "50, la moyenne du groupe", 'style="fill:var(--gris)"') : "")
    + astres.map((x, i) => `<path class="fil" fill="none" stroke="var(--trait)" stroke-width="1"/><circle r="4.5" cy="${p}" cx="${x.vrai}" fill="var(--encre)" stroke="var(--nuit)" stroke-width="2"/>`).join("");
  astres.forEach((x, i) => { x.fil = $$(".fil", svg)[i]; x.p = p; });
}

function peindreHalo() {                                // the still part of the hole, drawn once
  const R = trou.r, S = Math.ceil(R * 7.4), dpr = Math.min(2, devicePixelRatio || 1);
  halo = document.createElement("canvas"); halo.width = halo.height = S * dpr;
  const c = halo.getContext("2d"); c.scale(dpr, dpr); c.translate(S / 2, S / 2);
  let g = c.createRadialGradient(0, 0, R * .9, 0, 0, R * 3.6);
  g.addColorStop(0, "rgba(255,150,80,.42)"); g.addColorStop(.25, "rgba(226,72,44,.2)"); g.addColorStop(1, "rgba(120,20,30,0)");
  c.fillStyle = g; c.fillRect(-S / 2, -S / 2, S, S);
  halo.S = S;
  lueur = document.createElement("canvas"); lueur.width = lueur.height = S * dpr;
  const l = lueur.getContext("2d"); l.scale(dpr, dpr); l.translate(S / 2, S / 2); g = l.createRadialGradient(0, 0, R, 0, 0, R * 1.75);
  g.addColorStop(0, "rgba(255,250,238,1)"); g.addColorStop(.07, "rgba(255,240,214,.95)"); g.addColorStop(.16, "rgba(255,190,118,.6)"); g.addColorStop(.42, "rgba(240,100,54,.24)"); g.addColorStop(1, "rgba(200,50,40,0)");
  l.fillStyle = g; l.beginPath(); l.arc(0, 0, R * 1.75, 0, 6.283); l.fill();
}
function anneaux(avant, t) {                            // accretion disc: back half behind the hole, front half over it
  const R = trou.r, inc = .27;
  cx.save(); cx.translate(trou.x, trou.y); cx.rotate(-.2); cx.globalCompositeOperation = "lighter"; cx.lineCap = "butt";
  const deb = avant ? 0 : Math.PI;
  for (let k = 0; k < 9; k++) {
    const d = 1.42 + k * .2; cx.strokeStyle = ["#fff1d6", "#ffd9a0", "#ffb866", "#ff9348", "#f4703a", "#dc4e35", "#b23330", "#80232b", "#501824"][k];
    cx.globalAlpha = .5 - k * .04; cx.lineWidth = R * .16; cx.beginPath(); cx.ellipse(0, 0, R * d, R * d * inc, 0, deb, deb + Math.PI); cx.stroke();
  }
  for (const p of disque) {
    const a = (p.a + t * .9 / Math.pow(p.d, 1.5)) % 6.283; if ((Math.sin(a) > 0) !== avant) continue;
    cx.globalAlpha = Math.max(.05, (.78 - (p.d - 1.4) * .3) * (.72 - .4 * Math.cos(a))); cx.strokeStyle = p.d < 1.8 ? "#fffaf0" : p.d < 2.4 ? "#ffd08a" : "#ff8a52"; cx.lineWidth = p.e;
    cx.beginPath(); cx.ellipse(0, 0, R * p.d, R * p.d * inc, 0, a, a + p.l); cx.stroke();
  }
  cx.restore();
}
function dessiner(t) {
  cx.clearRect(0, -Eh, W, H + Eh + Eb);
  cx.drawImage(halo, trou.x - halo.S / 2, trou.y - halo.S / 2, halo.S, halo.S);
  anneaux(false, t);
  const R = trou.r;                                     // light bent over the top, then the black disc
  cx.globalCompositeOperation = "lighter"; cx.drawImage(lueur, trou.x - halo.S / 2, trou.y - halo.S / 2, halo.S, halo.S); cx.globalCompositeOperation = "source-over";
  cx.globalAlpha = 1; cx.fillStyle = "#020308"; cx.beginPath(); cx.arc(trou.x, trou.y, R * 1.01, 0, 6.283); cx.fill();
  anneaux(true, t);
}
function bouger(dt, t) {
  for (const a of astres) {
    if (a.etat === "avale") {                           // swallowed: spiral in, then come back
      a.tps += dt; const k = Math.min(1, a.tps / .8); a.ang += dt * (4 + 14 * k); const d = a.d0 * (1 - k);
      a.x = trou.x + Math.cos(a.ang) * d; a.y = trou.y + Math.sin(a.ang) * d * .6; a.z = 1 - k; a.rot += dt * 900;
      if (a.tps > 1.7) Object.assign(a, { etat: "", x: a.hx, y: a.hy, vx: 0, vy: 0, rot: 0, z: .01 });
    } else if (a.etat === "lance") {                    // thrown at the hole: nothing pulls it back
      const dx = trou.x - a.x, dy = trou.y - a.y, d = Math.hypot(dx, dy) || 1, v = 1500 * dt;
      if (d - v < trou.r * .9) { a.x = trou.x - dx / d * trou.r * .9; a.y = trou.y - dy / d * trou.r * .9; avaler(a); } else { a.x += dx / d * v; a.y += dy / d * v; a.rot += dt * 540; }
    } else if (a.etat !== "tenu") {
      const by = calme ? 0 : Math.sin(t * .9 + a.ph) * 7, k = 26, fr = 4.2;
      a.vx += ((a.hx - a.x) * k - a.vx * fr) * dt; a.vy += ((a.hy + by - a.y) * k - a.vy * fr) * dt;
      a.x += a.vx * dt; a.y += a.vy * dt; a.z = Math.min(1, a.z + dt * 2.5); a.rot += (Math.sin(t * .6 + a.ph) * (calme ? 0 : 2.5) + a.vx * .015 - a.rot) * Math.min(1, dt * 6);
      if (!a.un && !a.etat && Math.hypot(a.x - trou.x, a.y - trou.y) < trou.r) avaler(a);
    }
    const col = mob && !a.un && !a.vote, dx = col ? (a.el.classList.contains("droite") ? a.w - a.t / 2 : a.t / 2) : a.w / 2, dy = col ? a.hh / 2 : a.t / 2;
    a.el.style.transform = `translate(${(a.x - dx).toFixed(1)}px,${(a.y - dy).toFixed(1)}px) scale(${a.z.toFixed(3)})`;
    a.el.firstElementChild.style.transform = `rotate(${a.rot.toFixed(1)}deg)`;
    if (a.fil) { const pied = a.y - dy + a.hh * a.z; a.fil.setAttribute("d", a.etat === "avale" ? "" : `M${a.vrai},${a.p} L${a.vrai},${a.p - 16} L${a.x},${Math.min(a.p - 16, pied + 4)}`); }
  }
}
function avaler(a) { a.etat = "avale"; a.tps = 0; a.ang = Math.atan2(a.y - trou.y, a.x - trou.x); a.d0 = Math.hypot(a.x - trou.x, a.y - trou.y); a.el.classList.remove("tenu"); jete(a); }
function saisir(a, i) {
  let depart = null, pistes = [], bouge = false;
  a.el.addEventListener("pointerdown", e => { if (e.button) return; depart = [e.clientX, e.clientY, a.x, a.y]; bouge = false; pistes = []; a.el.setPointerCapture(e.pointerId); });   // captured at once: a quick flick leaves the figure before the next event
  a.el.addEventListener("pointermove", e => {
    if (!depart || a.etat === "avale") return; const dx = e.clientX - depart[0], dy = e.clientY - depart[1];
    if (!bouge && Math.hypot(dx, dy) < 6) return;
    if (!bouge) { bouge = true; a.etat = "tenu"; a.el.classList.add("tenu"); }
    a.x = depart[2] + dx; a.y = depart[3] + dy; pistes.push([e.timeStamp, a.x, a.y]); pistes = pistes.slice(-6);
    if (Math.hypot(a.x - trou.x, a.y - trou.y) < trou.r * .8) { avaler(a); depart = null; }
  });
  const fin = () => {
    if (bouge && a.etat === "tenu") {
      a.etat = ""; a.el.classList.remove("tenu"); const p = pistes[0], q = pistes.at(-1), d = q && Math.max(16, q[0] - p[0]) / 1000;
      if (q) { a.vx = Math.max(-2600, Math.min(2600, (q[1] - p[1]) / d)); a.vy = Math.max(-2600, Math.min(2600, (q[2] - p[2]) / d));
        const v = Math.hypot(a.vx, a.vy), ex = trou.x - a.x, ey = trou.y - a.y;
        if (a.vote && v > 260 && (a.vx * ex + a.vy * ey) / (v * Math.hypot(ex, ey)) > .85) a.etat = "lance"; }   // a vote thrown towards the hole gets there
    }
    depart = null;
  };
  a.el.addEventListener("pointerup", fin); a.el.addEventListener("pointercancel", fin);
  a.el.addEventListener("click", e => { if (bouge) { bouge = false; e.preventDefault(); } else if (a.vote) presenter(a); else location.hash = "joueur-" + ancre(i); });
}
/* ------------------------------------------------------------------ the monthly vote: same scene, the suspects of the month, and whoever falls in the hole gets the vote */
const VM = window.VOTE_MOIS, vote = { on: false, D: null, moi: null, motif: "", votants: null, enCours: false }, urne = $("#urne");
const attente = { lire: () => { try { return sessionStorage.getItem("vote-attente"); } catch { return null; } }, garder: c => sessionStorage.setItem("vote-attente", c), oublier: () => { try { sessionStorage.removeItem("vote-attente"); } catch {} } };
const suspect = cle => vote.D?.joueurs.find(j => j.cle === cle);
const nomDe = cle => suspect(cle)?.nom || cle;
const suspects = async () => vote.D ||= await fetch(`${RACINE}troll-du-mois/donnees/${VM.cle}.json`, { cache: "no-cache" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
function placerVote() {
  astres.forEach(a => a.el.remove()); astres = [];
  const L = vote.melange || [], n = L.length, haut = $(".titre").offsetHeight + (mob ? 8 : 22);
  if (mob) {
    const cols = n > 4 || n === 3 ? 3 : 2, t = Math.min(104, W / cols - 14), y0 = haut + 250;
    trou = { x: W * .5, y: haut + 112, r: 62 };
    astres = L.map((j, i) => { const reste = n - Math.floor(i / cols) * cols, k = Math.min(cols, reste); return { j, t, vote: true, hx: W * ((i % cols) + .5) / k, hy: y0 + t / 2 + Math.floor(i / cols) * (t + 62) }; });
    H = y0 + Math.ceil(n / cols) * (t + 62) + 8;
  } else {
    H = Math.min(820, Math.max(700, innerHeight - 64)); trou = { x: Math.max(170, W * .19), y: H * .56, r: Math.min(140, W * .11) };
    const rangs = n > 4 ? 2 : 1, cols = Math.ceil(n / rangs), x0 = trou.x + trou.r * 2.1, x1 = W - Math.max(30, (W - 1240) / 2), pas = (x1 - x0) / cols, y0 = haut + 34;
    const t = Math.max(96, Math.min(190, pas - 24, (H - y0) / rangs - 84));
    astres = L.map((j, i) => { const r = Math.floor(i / cols), k = r ? n - cols : cols; return { j, t, vote: true, hx: x0 + pas * ((i % cols) + .5 + (cols - k) / 2), hy: y0 + (H - y0) / rangs * (r + .5) - 34 + (i % 2 ? 14 : -8) }; });
  }
  installer();
}
function monterSuspect(a) {
  const el = a.el = document.createElement("button"), j = a.j;
  el.type = "button"; el.className = "corps suspect"; el.style.setProperty("--t", a.t + "px");
  el.innerHTML = `<span class="pied"></span><span><b>${esc(j.nom)}</b><br><span class="pts">${f(j.score)}</span></span>`;
  Object.assign(a, { x: a.hx, y: a.hy, vx: 0, vy: 0, z: 1, ph: Math.random() * 6.3, rot: 0, etat: "" });
  habiller(a); saisir(a, -1); $("#corps").append(el); a.w = el.offsetWidth; a.hh = el.offsetHeight;
}
function habiller(a, frappe) {                          // the accused comes back in tears, stamped
  const j = a.j, lui = vote.moi === j.cle, img = lui && j.pleure || j.avatar;
  a.el.firstElementChild.innerHTML = (img ? `<img alt="" src="${esc(img)}">` : `<span class="initiale">${esc(j.nom[0].toUpperCase())}</span>`) + (lui ? `<span class="tampon-vote${frappe && !calme ? " frappe" : ""}">Désigné</span>` : "");
  a.el.setAttribute("aria-label", `${j.nom}, ${f(j.score)} de score de troll ce mois-ci${lui ? ", désigné" : ""}. Ouvrir pour voter`);
}
function titresVote() {
  const h = $("#troll"), titre = `Troll ${VM.de}`; h.textContent = titre; h.style.setProperty("--l", titre.length);
  $("#periode").textContent = "";
  $("#sur").textContent = `Vote ouvert, ${VM.reste()}${vote.votants ? `, ${s(vote.votants, "votant")}` : ""}`;
  $("#pique").textContent = !vote.D ? "Les suspects arrivent." : (vote.moi ? `Vote enregistré contre ${nomDe(vote.moi)}. Pour changer d'avis, il suffit d'en jeter un autre.` : "Attraper le coupable et le jeter dans le trou noir. Le vote est secret jusqu'au " + VM.premier + ".") + " Sous chaque nom, le score de troll du mois.";
  typo($(".titre"));
}
function basculer(on) {                                 // called by route(): #vote opens it, any other address closes it
  on = !!on && !!VM?.ouvert(); if (on === vote.on) { if (!on && !titres.fait) titres(); return; }
  vote.on = on; document.body.classList.toggle("vote", on); $("#retour-semaine").hidden = !on; urne.hidden = true;
  if (!on) { titres(); return; }
  titresVote();
  suspects().then(async d => {
    if (!vote.melange) { vote.melange = d.joueurs.slice(); for (let k = vote.melange.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [vote.melange[k], vote.melange[r]] = [vote.melange[r], vote.melange[k]]; } }   // random order: nobody is first by default
    if (vote.on) { titresVote(); placer(); }
    compterVotants();
    const parti = attente.lire(), souci = vote.souci; attente.oublier(); vote.souci = "";
    await monVote(); if (!suspect(parti)) return;
    if (souci) panneauConnexion(parti, souci); else if (compte()) deposer(parti);
  }).catch(() => { if (vote.on) $("#pique").textContent = "Les suspects du mois ne chargent pas. Recharger la page devrait suffire."; });
}
async function compterVotants() {
  try { const r = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/nb_votants?m=${VM.cle}`, { headers: { apikey: cfg.supabaseCle } }); if (r.ok) { vote.votants = await r.json(); if (vote.on) titresVote(); } } catch {}
}
const session = async () => compte() ? (await (await supabase()).auth.getSession()).data.session : null;
function retenir(cle, motif) {
  vote.moi = cle; vote.motif = motif || "";
  try { if (cle) localStorage.setItem("qtq-vote-" + VM.cle, nomDe(cle)); else localStorage.removeItem("qtq-vote-" + VM.cle); } catch {}
  dispatchEvent(new Event("vote-change"));
}
async function monVote() {                              // the vote already in the base, if any
  try {
    const x = await session(); if (!x) { retenir(null); return; }
    const { data, error } = await (await supabase()).from("votes").select("cible, motif").eq("mois", VM.cle).eq("votant", x.user.id).maybeSingle();
    if (error || vote.enCours) return;
    retenir(data?.cible || null, data?.motif);
    if (vote.on) { astres.forEach(a => habiller(a)); titresVote(); }
  } catch {}
}
function jete(a) {                                      // someone just fell in
  if (a.vote) deposer(a.j.cle, a);
  else if (VM?.ouvert() && D.semaine === DERNIERE && !garde.lire("qtq-vote-" + VM.cle)) suspects().then(() => {   // in the weekly scene it stays a toy, unless the visitor says otherwise
    const j = vote.D.joueurs.find(x => x.nom === a.j.nom); if (!j || vote.on) return;
    panneau(`<h2>${esc(j.nom)} est dans le trou noir</h2><p>En faire un vote pour le Troll ${VM.de} ?</p>`, [["Voter contre " + j.nom, () => deposer(j.cle), 1], ["Non, c'était gratuit", fermerUrne]]);
  }).catch(() => {});
}
async function deposer(cle, a) {
  if (vote.enCours) return;
  if (!VM.ouvert()) { panneau("<h2>Le vote est fermé</h2><p>La révélation est dans l'onglet Troll du mois.</p>", [["Fermer", fermerUrne]]); return; }
  if (!compte()) { panneauConnexion(cle); return; }
  if (vote.moi === cle) { panneauMotif(cle); return; }
  const avant = [vote.moi, vote.motif]; vote.enCours = true;
  try {
    const x = await session(); if (!x) { vote.enCours = false; panneauConnexion(cle); return; }
    const { error } = await (await supabase()).from("votes").upsert({ mois: VM.cle, cible: cle, motif: null }, { onConflict: "mois,votant" });
    if (error) throw error;
    retenir(cle);
    setTimeout(() => { if (vote.on) astres.forEach(b => { if (b.vote) habiller(b, b.j.cle === cle); }); }, a && a.etat === "avale" ? Math.max(0, 1500 - a.tps * 1000) : 0);
    if (vote.on) titresVote(); panneauMotif(cle); compterVotants();
  } catch {
    [vote.moi, vote.motif] = avant;
    panneau(`<h2>Le vote n'est pas passé</h2><p>${esc(nomDe(cle))} s'en sort pour l'instant.</p>`, [["Réessayer", () => deposer(cle), 1], ["Fermer", fermerUrne]]);
  } finally { vote.enCours = false; }
}
/* the card at the bottom of the screen: login, comment, or who is this */
function panneau(html, boutons) {
  urne.innerHTML = `<div>${html}</div><div class="urne-actions"></div>`;
  boutons.forEach(([mot, fn, fort]) => { const b = document.createElement("button"); b.type = "button"; b.className = fort ? "fort" : "outil"; b.textContent = mot; b.addEventListener("click", () => fn(b)); $(".urne-actions", urne).append(b); });
  typo(urne); urne.hidden = false; urne.style.animation = "none"; void urne.offsetWidth; urne.style.animation = "";
}
function fermerUrne() { urne.hidden = true; }
function presenter(a) {
  const j = a.j, i = D.joueurs.findIndex(x => x.nom === j.nom);
  if (vote.moi === j.cle) { panneauMotif(j.cle); return; }
  panneau(`<h2>${esc(j.nom)}</h2><p>${j.parties} games en ${VM.nom}, ${j.defaites} défaites, pire du groupe ${j.pire_du_groupe} fois.</p>${j.verdict ? `<p><em>${esc(j.verdict)}</em></p>` : ""}`,
    [["Jeter dans le trou noir", () => { fermerUrne(); if (!a.etat) a.etat = "lance"; }, 1], ...(i >= 0 ? [["Voir sa fiche", () => { location.hash = "joueur-" + ancre(i); }]] : []), ["Fermer", fermerUrne]]);
}
function panneauConnexion(cle, souci) {
  panneau(`<h2>${esc(nomDe(cle))} est dans le trou noir</h2><p>${souci ? souci + " " : ""}Pour que le vote compte, il faut un compte Discord : une personne, une voix.</p>`, [["Se connecter avec Discord", async b => {
    b.disabled = true;
    try {
      attente.garder(cle); sessionStorage.setItem(RETOUR, location.pathname);
      const { error } = await (await supabase()).auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + RACINE + "troll-du-mois/" } });
      if (error) throw error;
    } catch { attente.oublier(); try { sessionStorage.removeItem(RETOUR); } catch {} panneauConnexion(cle, "Discord ne répond pas."); }
  }, 1], ["Plus tard", fermerUrne]]);
}
function panneauMotif(cle) {
  panneau(`<h2>${esc(nomDe(cle))} est désigné</h2><p>Vote enregistré, modifiable jusqu'au ${VM.dernierJour} à minuit.</p>
    <form id="motif"><label for="motif-texte">Un commentaire pour l'accusation ?</label><div><input id="motif-texte" maxlength="80" autocomplete="off" placeholder="En une phrase"><button class="fort">Envoyer</button></div><small id="motif-etat" role="status">Affiché avec le pseudo Discord à la révélation, le ${VM.premier}.</small></form>`, [["Fermer", fermerUrne]]);
  const champ = $("#motif-texte"), etat = $("#motif-etat"); champ.value = vote.motif;
  $("#motif").addEventListener("submit", async e => {
    e.preventDefault(); const texte = champ.value.trim().slice(0, 80), b = $("#motif button"); b.disabled = true; etat.textContent = "Envoi…";
    try {
      const { error } = await (await supabase()).from("votes").upsert({ mois: VM.cle, cible: cle, motif: texte || null }, { onConflict: "mois,votant" });
      if (error) throw error; vote.motif = texte; etat.textContent = texte ? `C'est noté. À lire le ${VM.premier}.` : "Commentaire retiré."; setTimeout(() => { if (etat.isConnected && document.activeElement !== champ) fermerUrne(); }, 1800);   // the suspects are under the card on a phone
    } catch { etat.textContent = "Le commentaire n'est pas passé, réessayer."; } finally { b.disabled = false; }
  });
}
urne.addEventListener("keydown", e => { if (e.key === "Escape") fermerUrne(); });
$("#retour-semaine").addEventListener("click", () => { location.hash = "semaine"; });
/* the starfield behind the whole page, fixed: the report scrolls over it */
const fond = $("#etoiles"), fx = fond.getContext("2d");
function semer() {
  const dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = Math.max(innerHeight, screen.height || 0);
  fond.width = w * dpr; fond.height = h * dpr; fx.setTransform(dpr, 0, 0, dpr, 0, 0); fond.h = h;
  etoiles = Array.from({ length: Math.round(w * h / 5200) }, () => [Math.random() * w, Math.random() * h, Math.random() * 1.1 + .3, Math.random() * 6.3]);
  scintiller.une = false;
}
const hasard = (a, b) => a + Math.random() * (b - a);
let passants = [], filante = 0, comete = 0, tCiel = 0;   // shooting stars now and then, a slow comet more rarely (same look as the goofy layer)
function lancer(type) {
  const w = innerWidth, h = innerHeight, g = Math.random() < .5, ang = hasard(.15, .55) * (g ? 1 : -1) + (g ? 0 : Math.PI), v = type === "filante" ? hasard(900, 1400) : hasard(90, 150);
  passants.push({ type, x: g ? hasard(-50, w * .5) : hasard(w * .5, w + 50), y: hasard(-40, h * .35), vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, age: 0,
    vie: type === "filante" ? hasard(.6, 1.1) : hasard(9, 14), queue: type === "filante" ? hasard(90, 170) : hasard(160, 260),
    teinte: type === "filante" ? "255,255,255" : ["180,220,255", "200,255,230", "255,225,180"][Math.floor(Math.random() * 3)] });
}
function scintiller(t) {
  if (calme && scintiller.une) return; scintiller.une = true;
  const dt = Math.min(.07, t - tCiel); tCiel = t;
  fx.clearRect(0, 0, fond.width, fond.height); fx.fillStyle = "#dfe6f5";
  for (const [x, y, r, p] of etoiles) { fx.globalAlpha = .28 + .3 * Math.sin(t * .8 + p); fx.fillRect(x, y, r, r); }
  fx.globalAlpha = 1; if (calme) return;
  if (t > filante) { if (filante) lancer("filante"); filante = t + hasard(7, 16); }
  if (t > comete) { if (comete) lancer("comete"); comete = t + hasard(40, 80); }
  passants = passants.filter(e => e.age < e.vie);
  for (const e of passants) {
    e.age += dt; e.x += e.vx * dt; e.y += e.vy * dt;
    const fi = e.type === "filante", fondu = Math.max(0, Math.min(1, e.age / (fi ? .12 : 1.5), (e.vie - e.age) / (fi ? .35 : 2)));
    const v = Math.hypot(e.vx, e.vy), qx = e.x - e.vx / v * e.queue, qy = e.y - e.vy / v * e.queue, g = fx.createLinearGradient(e.x, e.y, qx, qy);
    g.addColorStop(0, `rgba(${e.teinte},${.9 * fondu})`); g.addColorStop(1, `rgba(${e.teinte},0)`); fx.strokeStyle = g; fx.lineCap = "round";
    for (const [l, k] of fi ? [[1.6, 1]] : [[7, .25], [3.5, .5], [1.5, 1]]) { fx.globalAlpha = k; fx.lineWidth = l; fx.beginPath(); fx.moveTo(e.x, e.y); fx.lineTo(qx, qy); fx.stroke(); }
    fx.globalAlpha = 1;
    if (!fi) { const h = fx.createRadialGradient(e.x, e.y, 0, e.x, e.y, 14); h.addColorStop(0, `rgba(255,255,255,${fondu})`); h.addColorStop(.3, `rgba(${e.teinte},${.6 * fondu})`); h.addColorStop(1, `rgba(${e.teinte},0)`);
      fx.fillStyle = h; fx.beginPath(); fx.arc(e.x, e.y, 14, 0, 7); fx.fill(); }
  }
}
semer(); let large = innerWidth; addEventListener("resize", () => { if (innerWidth !== large || innerHeight > fond.h) { large = innerWidth; semer(); } });
let avant = 0, image = 0;
function boucle(ms) {
  const t = ms / 1000, dt = Math.min(.033, t - avant); avant = t;
  if (!document.body.classList.contains("jeu") && image++ % 2 === 0) scintiller(t);   // every other frame is enough for a twinkle
  if (visible && D && !$("#p-semaine").hidden && !document.body.classList.contains("jeu")) { bouger(dt, t); if (!calme || !boucle.une) { dessiner(t); boucle.une = true; } }
  requestAnimationFrame(boucle);
}
new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(scene);

/* ------------------------------------------------------------------ the week, game by game */
const juges = g => g.q.filter(q => q.x), pireDe = g => (juges(g).length > 1 ? juges(g) : g.q).reduce((a, b) => b.s > a.s ? b : a);   // same rule as the "Pire" column: ranked players only
function film() {
  const G = D.film, boite = $("#film-boite"), L = boite.clientWidth, g0 = 44, lc = Math.max(innerWidth <= 720 ? 21 : 26, (L - g0 - 4) / G.length), l = g0 + lc * G.length + 4, h = 330, hy = 34, by = h - 44;
  const y = v => hy + 14 + (v - 5) / 85 * (by - hy - 26), r = Math.min(13, lc / 2 - 1.5), x = i => g0 + lc * (i + .5);
  let o = `<defs>${D.joueurs.map((j, i) => `<clipPath id="m${i}"><circle r="${r}"/></clipPath>`).join("")}</defs>`;
  o += `<line x1="${g0}" x2="${l}" y1="${y(50)}" y2="${y(50)}" stroke="var(--ligne)"/><text x="0" y="${y(50) + 4}">50</text><text x="0" y="${y(12)}">propre</text><text x="0" y="${y(88)}">troll</text>`;
  G.forEach((g, i) => {
    const p = pireDe(g), ss = g.q.map(q => q.s);
    o += `<g class="col${sel === i ? " ici" : ""}" data-i="${i}" tabindex="0" role="button" aria-label="${g.j}, ${g.v ? "victoire" : "défaite"}, pire du groupe : ${nom(p.p)}"><rect class="fond" x="${x(i) - lc / 2}" y="4" width="${lc}" height="${by}" rx="6"/>`
      + `<rect x="${x(i) - Math.min(9, lc / 2 - 1)}" y="10" width="${Math.min(18, lc - 2)}" height="18" rx="4" fill="${g.v ? "var(--bleu)" : "var(--rouge)"}"/><text x="${x(i)}" y="23.5" text-anchor="middle" style="fill:var(--nuit);font-weight:700">${g.v ? "V" : "D"}</text>`
      + `<line class="hampe" x1="${x(i)}" x2="${x(i)}" y1="${y(Math.min(...ss))}" y2="${y(Math.max(...ss))}"/>`
      + g.q.slice().reverse().map(q => { const on = suivi === null ? q === p : q.p === suivi, flou = suivi !== null && !on ? " flou" : "", j = D.joueurs[q.p];
          return on ? `<g transform="translate(${x(i)},${y(q.s)})"><circle r="${r + 2}" fill="var(--nuit)"/>${j.av ? `<image href="${RACINE}visages/${j.cle}.webp" x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" clip-path="url(#m${q.p})"/>` : `<circle r="${r}" fill="var(--nuit3)"/><text text-anchor="middle" y="4" style="fill:var(--or);font-weight:700">${esc(j.nom[0].toUpperCase())}</text>`}</g>`
            : `<circle class="pt${flou}" cx="${x(i)}" cy="${y(q.s)}" r="4.5"/>`; }).join("") + `</g>`;
  });
  if (suivi !== null) { const pts = G.map((g, i) => [i, g.q.find(q => q.p === suivi)]).filter(p => p[1]); o = o.replace("</defs>", `</defs><polyline class="suivi" points="${pts.map(([i, q]) => `${x(i)},${y(q.s)}`).join(" ")}" opacity=".35"/>`); }
  let deb = 0; G.forEach((g, i) => { if (i === G.length - 1 || G[i + 1].j !== g.j) { const a = g0 + lc * deb + 3, b = g0 + lc * (i + 1) - 3, [jj, dd] = g.j.split(" "); o += `<line x1="${a}" x2="${b}" y1="${by + 12}" y2="${by + 12}" stroke="var(--trait)"/><text x="${(a + b) / 2}" y="${by + 28}" text-anchor="middle">${b - a > 62 ? g.j : b - a > 26 ? jj : jj[0]}</text>`; deb = i + 1; } });
  const svg = $("#film"); svg.setAttribute("viewBox", `0 0 ${l} ${h}`); svg.style.width = l + "px"; svg.style.height = h + "px"; svg.innerHTML = o;
  boite.scrollLeft = Math.max(Math.min(boite.scrollLeft, lc * sel), g0 + lc * (sel + 1) - L);   // long weeks scroll sideways: keep the selected game in view
  $$(".col", svg).forEach(c => activer(c, () => { sel = +c.dataset.i; const ici = document.activeElement === c; film(); if (ici) $(`.col[data-i="${sel}"]`).focus(); }));
  const garde = sel; sel = G.reduce((m, g, i) => g.q.length > G[m].q.length ? i : m, 0); game();   // tallest sheet of the week: its height is reserved, so the page below never moves
  $("#place").style.setProperty("--hj", $("#game").offsetHeight + "px"); sel = garde; game();
}
function game() {
  const g = D.film[sel], m = pireDe(g);
  $("#game").innerHTML = `<div class="pas"><button type="button" aria-label="Game précédente" ${sel ? "" : "disabled"}>‹</button><button type="button" aria-label="Game suivante" ${sel < D.film.length - 1 ? "" : "disabled"}>›</button></div><header><span class="res">${g.v ? "Victoire" : "Défaite"}</span><small>${g.j}, ${g.h}</small></header><p class="det">${esc(g.f)}, ${g.m} min</p><ol>`
    + g.q.map(q => `<li>${tete(q.p)}<b>${nom(q.p)}</b><b>${Math.round(q.s)}</b><span class="det">${esc(surnom(q.p, q.c))}, ${q.k.join("/")}${q.e ? ` <span class="episode">épisode ${q.e}</span>` : ""}</span><span></span><span class="jauge"><i class="${q === m ? "r" : ""}" style="width:${q.s}%"></i></span></li>`).join("") + "</ol>";
  $$("#game .pas button").forEach((b, k) => b.addEventListener("click", () => { sel += k ? 1 : -1; film(); ($$("#game .pas button")[k].disabled ? $$("#game .pas button")[1 - k] : $$("#game .pas button")[k]).focus(); }));
  $$("#game li").forEach(li => { li.style.gridTemplateRows = "auto auto 8px"; });
}
function filtres() {
  const pl = C.map(j => D.joueurs.indexOf(j));
  $("#filtre").innerHTML = `<button type="button" aria-pressed="${suivi === null}" data-i="" style="padding-left:14px">Le pire de chaque game</button>` + pl.map(i => `<button type="button" aria-pressed="${suivi === i}" data-i="${i}">${tete(i)}${nom(i)}</button>`).join("");
  $$("#filtre button").forEach(b => b.addEventListener("click", () => { suivi = b.dataset.i === "" ? null : +b.dataset.i; filtres(); film(); }));
}

/* ------------------------------------------------------------------ why this score */
const barre = (v, max, tip = "") => { const p = Math.min(44, Math.abs(v) / max * 44), petit = Math.abs(v) < .05; return `<span class="barre" ${tip ? `data-tip="${esc(tip)}" tabindex="0"` : ""}>${petit ? "" : `<i class="${v > 0 ? "r" : "b"}" style="width:${p}%"></i>`}<em style="${v > 0 ? "right:calc(50% + 7px)" : "left:calc(50% + 7px)"}">${petit ? "0" : signe(v)}</em></span>`; };
const COURT = { participation: "Kills et assists", feed: "Morts", degats: "Dégâts", or: "Or", objectifs: "Objectifs", utilite: "Utilité", vision: "Vision", malus: "Morts en trop" };
function facture() {
  const cols = [["participation"], ["feed", "malus"], ["degats"], ["or"], ["objectifs", "utilite", "vision"]], ici = c => c.filter(k => k in C[0].sem.fac);   // "malus" (deaths above 8) since S14 only
  const val = (j, c) => c.reduce((a, k) => a + (j.sem.fac[k] || 0), 0), max = Math.max(...C.flatMap(j => cols.map(c => Math.abs(val(j, c))))) * 1.04;
  $("#facture").innerHTML = `<div class="fac"><div class="c"></div>${cols.map(c => `<div class="c">${c.length > 2 ? "Le reste" : COURT[c[0]]}</div>`).join("")}`
    + C.map(j => { const i = D.joueurs.indexOf(j); return `<div class="qui">${tete(i)}<b>${nom(i)}</b><span>${f(j.sem.score)}</span></div>` + cols.map(c => `<div class="cel">${barre(val(j, c), max, ici(c).map(k => `${COURT[k]} : ${signe(j.sem.fac[k])} pt`).join("\n"))}</div>`).join(""); }).join("") + "</div>";
}

/* ------------------------------------------------------------------ worst game, trophies, bets, table */
const art = c => `<img class="art" alt="" loading="lazy" decoding="async" onerror="this.remove()" src="https://ddragon.leagueoflegends.com/cdn/img/champion/loading/${c === "FiddleSticks" ? "Fiddlesticks" : c}_0.jpg">`;   // Riot's own picture server
function pire() {
  $(".pire").hidden = !D.pire; if (!D.pire) return;
  const p = D.pire, i = D.joueurs.findIndex(j => j.nom === p.nom), k = i < 0 ? D.film.flatMap(g => g.q).reduce((a, b) => b.s > a.s ? b : a).p : i, t = p.texte || {}, par = t.paragraphes || [];
  const nb = x => x.toLocaleString("fr-FR"), adv = esc(p.adversaire), kda = q => `<p class="kda" aria-label="${q[0]} kills, ${q[1]} morts, ${q[2]} assists">${q.join("<s>/</s>")}</p>`;
  const cote = (v, w) => `<div class="${v > w ? "gagne" : ""}"><b>${nb(v)}</b><span class="piste"><i style="width:${100 * v / Math.max(v, w)}%"></i></span></div>`;
  $("#pire").innerHTML = `<h2 id="h-pire">${esc(t.titre || "La pire game de la semaine")}</h2><p class="aide">La pire game de la semaine : ${p.score}/100 sur l'échelle du troll, ${p.victoire ? "victoire" : "défaite"} en ${p.minutes} minutes.${p.gravite != null ? ` Choisie sur le score de troll sans la vision, plus 2 points par mort au-delà de 8 : ${p.d} morts ici.` : ""}</p>
  <div class="duel">
    <div class="camp nous">${art(p.champion)}<span class="role">Le coupable</span>${D.joueurs[k].pied ? corps(k, true) : tete(k)}<b>${nom(k)}</b><p>${esc(surnom(k, p.champion))} ${esc(p.poste.toLowerCase())}</p>${kda([p.k, p.d, p.a])}</div>
    <div class="manches"><p class="vs" aria-hidden="true">VS</p>${p.comparaison.filter(c => c[1] + c[2]).map(([l, v, w]) => `<div class="manche" role="group" aria-label="${l} : ${nom(k)} ${nb(v)}, ${adv} ${nb(w)}">${cote(v, w)}<span>${l}${l === "Plus longue vie" ? " (min)" : ""}</span>${cote(w, v)}</div>`).join("")}</div>
    <div class="camp eux"><span class="sans-art" aria-hidden="true">${esc(champ(p.champion_adv)[0])}</span>${art(p.champion_adv)}<span class="role">L'adversaire</span><b>${adv}</b><p>${esc(champ(p.champion_adv))}${p.direct ? " " + esc(p.poste.toLowerCase()) : ", le pire d'en face"}</p>${kda(p.kda_adv)}</div>
  </div>
  <div class="recit"><p>${esc(par[0] || "")}</p>${par.length > 1 ? `<details><summary>Lire l'autopsie complète</summary>${par.slice(1).map(x => `<p>${esc(x)}</p>`).join("")}</details>` : ""}</div>${t.verdict ? `<p class="verdict">${esc(t.verdict)}</p>` : ""}`;
}
function trophees() {                                    // at most five a week, picked by trophees.py; the drawing is the number
  $("#trophees").closest("section").hidden = !D.troph.length; if (!D.troph.length) return;
  const taille = n => n <= 6 ? 40 : n <= 20 ? 28 : n <= 60 ? 21 : n <= 110 ? 17 : n <= 200 ? 13 : 9;
  $("#trophees").dataset.n = D.troph.length;
  $("#trophees").innerHTML = D.troph.map(t => { const [plein, total, legende] = t.signes; return `<article class="trophee"><header>${corps(t.qui, false)}<div><h3>${esc(t.titre)}</h3><b>${nom(t.qui)}</b>${t.record ? '<span class="record">Record de la saison</span>' : ""}</div></header>
    <p class="dit"><b>${esc(t.v)}</b> ${esc(t.l)}</p><div class="signes s-${t.signe}" style="--c:${taille(total)}px" aria-hidden="true">${'<i class="p"></i>'.repeat(plein)}${"<i></i>".repeat(total - plein)}</div>
    <p class="joke">${esc(t.p)}</p>${legende || t.suivi ? `<p class="suivi">${esc([legende, t.suivi].filter(Boolean).join(" "))}</p>` : ""}</article>`; }).join("");
}
const legende = (l, ici, note = "") => { const b = ici ? l.sem : l; return `<article class="legende">${note}${art(l.c)}${corps(l.p, l.s > 50)}<h3>${esc(l.t)}</h3><p class="bilan"><b>${b.kda.join("/")}</b>${s(b.n, "game")}, ${s(b.v, "victoire")}</p><p class="joke">${esc(l.mot)}</p><small>${ici ? `${s(l.n, "game")} depuis la S1, ${s(l.v, "victoire")}` : `Sa pire : ${l.pire.kda.join("/")}, le ${l.pire.d}`}</small></article>`; };
// a champion found by the numbers alone: x = {p, c, n, v, kda, s, e, pire}, e = gap with the rest of the player's games
const etiquette = (sorte, mot) => `<span class="etiquette ${sorte}">${mot}</span>`;
const dossier = (x, titre, note) => legende({ ...x, t: titre, mot: `${s(Math.abs(x.e), "point")} de troll de ${x.e > 0 ? "plus" : "moins"} qu'avec ses autres champions.` }, false, note);
function retours() {                                     // the cursed champions played this week
  const l = D.folk.filter(x => x.sem); $("#retours").closest("section").hidden = !l.length; if (!l.length) return;
  $("#h-ret").textContent = l.length > 1 ? "Ils sont de retour" : "Il est de retour";
  $("#retours").innerHTML = l.map(x => legende(x, true)).join("");
}
function prono() {
  $("#prono").closest("section").hidden = D.semaine !== DERNIERE; if (D.semaine !== DERNIERE) return;   // an old week is already settled
  const lire = n => { try { return localStorage.getItem("qtq-prono-" + n); } catch { return null; } };
  const n = D.semaine + 1, cle = "qtq-prono-" + n, choix = lire(n), passe = D.joueurs.findIndex((j, i) => ancre(i) === lire(n - 1)), troll = D.sem.at(-1).troll;
  $("#dernier-pari").hidden = passe < 0;
  if (passe >= 0) $("#dernier-pari").textContent = `Pari de la semaine ${n - 1} : ${D.joueurs[passe].nom}. ${troll === passe ? "Gagné." : troll === null ? "Remboursé, il n'y a pas eu de troll." : `Raté, c'était ${D.joueurs[troll].nom}.`}`;
  $("#h-prono").textContent = `Qui sera le troll de la semaine ${n} ?`;
  const l = D.joueurs.map((j, i) => ({ j, i, c: D.sem.filter(w => w.q[i] && w.q[i][1] !== null).length })).filter(x => x.c >= 2 && (x.j.sem || x.j.derj < 28)).sort((a, b) => b.j.titres / b.c - a.j.titres / a.c || b.j.tot - a.j.tot);
  $("#prono").innerHTML = l.map(({ j, i, c }) => `<button type="button" data-c="${ancre(i)}" aria-pressed="${choix === ancre(i)}">${corps(i, false)}<b>${nom(i)}</b><small>${j.titres ? `cote ${f(c / j.titres)}` : `0 titre en ${c} semaines`}</small></button>`).join("");
  $$("#prono button").forEach(b => b.addEventListener("click", () => { try { localStorage.setItem(cle, b.dataset.c); } catch {} $$("#prono button").forEach(x => x.setAttribute("aria-pressed", x === b)); }));
}
function table() {
  $("#table").innerHTML = "<thead><tr><th>#</th><th>Joueur</th><th>Score</th><th>Parties</th><th>V–D</th><th>Pire</th><th>K/D/A moyen</th><th>KDA</th><th>Alertes</th></tr></thead><tbody>"
    + C.map((j, n) => { const x = j.sem; return `<tr><td>${n + 1}</td><td>${tete(D.joueurs.indexOf(j))}${esc(j.nom)}</td><td><b>${f(x.score)}</b></td><td>${x.n}</td><td>${x.v}–${x.n - x.v}</td><td>${x.pire}</td><td>${x.kda.map(v => f(v)).join("/")}</td><td>${f(x.ratio, 2)}</td><td>${x.al || "—"}</td></tr>`; }).join("") + "</tbody>";
}

/* ------------------------------------------------------------------ player sheet */
const ancre = i => D.joueurs[i].nom.normalize("NFKD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
function courbe(i) {                                     // his score week after week, over the group's spread
  const w = $("#fiche").clientWidth, h = 230, g = 40, d = 14, S = D.sem, x = k => g + (w - g - d) * (S.length > 1 ? k / (S.length - 1) : .5), tous = S.flatMap(q => Object.values(q.q).map(v => v[1]).filter(v => v !== null)), a = Math.floor(Math.min(...tous) - 1), b = Math.ceil(Math.max(...tous) + 1), y = v => 14 + (v - a) / (b - a) * (h - 50);
  const bande = S.flatMap((q, k) => { const v = Object.values(q.q).map(z => z[1]).filter(z => z !== null); return v.length ? [[x(k), y(Math.min(...v)), y(Math.max(...v))]] : []; });
  let o = `<path d="M${bande.map(p => `${p[0]},${p[1]}`).join("L")}L${bande.slice().reverse().map(p => `${p[0]},${p[2]}`).join("L")}Z" fill="var(--survol)"/><line x1="${g}" x2="${w - d}" y1="${y(50)}" y2="${y(50)}" stroke="var(--neutre)" stroke-dasharray="6 4"/><text x="0" y="${y(50) + 4}">50</text><text x="0" y="22">propre</text><text x="0" y="${h - 38}">troll</text>`, prec = null;
  S.forEach((q, k) => { const v = q.q[i] && q.q[i][1]; if (v != null && prec) o += `<line x1="${x(prec[0])}" y1="${y(prec[1])}" x2="${x(k)}" y2="${y(v)}" stroke="var(--encre)" stroke-width="2" ${k - prec[0] > 1 ? 'stroke-dasharray="2 5" opacity=".5"' : ""}/>`; if (v != null) prec = [k, v]; });
  S.forEach((q, k) => { const e = q.q[i], v = e && e[1]; o += `<text x="${x(k)}" y="${h - 8}" text-anchor="middle">S${q.n}</text>`; if (v != null) o += `<g data-tip="Semaine ${q.n} : ${f(v)}\n${e[0]} games${q.troll === i ? "\nTroll de la semaine" : ""}" tabindex="0"><circle cx="${x(k)}" cy="${y(v)}" r="14" fill="transparent"/><circle cx="${x(k)}" cy="${y(v)}" r="6" fill="${teinte((v - 50) / 7)}" stroke="${q.troll === i ? "var(--or)" : "var(--nuit)"}" stroke-width="2.5"/></g>`; });
  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:${h}px" role="img" aria-label="Score de troll semaine après semaine">${o}</svg>`;
}
function fiche(i) {
  joueur = i; const j = D.joueurs[i], x = j.sem, dernier = D.sem.at(-1);
  $("#choix").innerHTML = D.joueurs.map((p, k) => [p, k]).filter(([p]) => p.tot >= 5).sort((a, b) => (b[0].sem ? 1 : 0) - (a[0].sem ? 1 : 0) || (b[0].sem?.score || 0) - (a[0].sem?.score || 0) || b[0].tot - a[0].tot)
    .map(([p, k]) => `<button type="button" class="${p.sem ? "" : "absent"}" aria-pressed="${k === i}" data-i="${k}">${tete(k)}${nom(k)}</button>`).join("");
  $$("#choix button").forEach(b => b.addEventListener("click", () => { location.hash = "joueur-" + ancre(+b.dataset.i); }));
  const co = D.duos.filter(d => d[0] === i || d[1] === i).map(d => [d[0] === i ? d[1] : d[0], d[2], d[3]]).sort((a, b) => b[2] / b[1] - a[2] / a[1]);
  const siens = D.film.filter(g => juges(g).length > 1 && juges(g).some(q => q.p === i)), par = new Map(); siens.forEach(g => { const p = pireDe(g).p; par.set(p, (par.get(p) || 0) + 1); });
  const acc = [...par].sort((a, b) => b[1] - a[1]), semD = dernier.troll === i ? "Troll de la semaine" : dernier.mvp === i ? "Le moins troll de la semaine" : x ? x.verdict : "";
  const casier = D.folk.filter(l => l.p === i).map(l => legende(l, false, etiquette("maudit", l.s > 50 ? "Traumatisant" : "Légende"))).join("")
    + (j.louche ? dossier(j.louche, champ(j.louche.c), etiquette("non", "À lui interdire")) : "") + (j.sur ? dossier(j.sur, champ(j.sur.c), etiquette("oui", "À lui laisser")) : "");
  const maxF = x ? Math.max(...C.flatMap(p => Object.values(p.sem.fac).map(Math.abs))) * 1.04 : 1;
  $("#fiche").innerHTML = `<div class="fiche" style="--halo:${j.halo}"><div class="portrait">${corps(i, x ? x.score > 50 : false)}</div><div><h1 style="--l:${j.nom.length}">${nom(i)}</h1>${selFiche(j.nom)}`
    + (x ? `<p class="mot">${semD}, ${f(x.score)} de score de troll, soit ${f(x.note).replace(",0", "")}/20</p>${x.avis ? `<p class="avis">${esc(x.avis)}</p>` : ""}
      <dl class="chiffres"><div><dt>Bilan</dt><dd>${x.v}–${x.n - x.v}<small>${s(x.n, "game")}</small></dd></div><div><dt>KDA</dt><dd>${f(x.ratio, 2)}<small>${x.kda.map(v => f(v)).join(" / ")}</small></dd></div><div><dt>Pire du groupe</dt><dd>${x.pire}<small>sur ${s(x.pg, "game")}</small></dd></div><div><dt>Présence en fight</dt><dd>${x.kp} %<small>${x.dpm.toLocaleString("fr-FR")} dégâts/min</small></dd></div></dl>`
      : `<p class="mot">${j.hors ? `${s(j.hors, "game")} cette semaine, il en faut ${D.mini} pour être jugé.` : "Aucune game de groupe cette semaine."}</p><p class="avis">${j.derj > 1 ? `Dernière apparition le ${j.der}, il y a ${j.derj} jours.` : `Vu pour la dernière fois le ${j.der}.`}</p>`
      + (j.an ? `<p class="aide saison-seule">Pas jugé cette semaine : ces chiffres couvrent toute la saison, de la S${D.sem[0].n} à la S${D.semaine}.</p><dl class="chiffres"><div><dt>Bilan saison</dt><dd>${j.an.v}–${j.an.n - j.an.v}<small>${s(j.an.n, "game")}</small></dd></div><div><dt>KDA saison</dt><dd>${f(j.an.ratio, 2)}<small>${j.an.kda.map(v => f(v)).join(" / ")}</small></dd></div><div><dt>Pire du groupe</dt><dd>${j.an.pire}<small>sur ${s(j.an.n, "game")}</small></dd></div><div><dt>Titres de troll</dt><dd>${j.titres}<small>${s(D.sem.length, "semaine")}</small></dd></div></dl>` : ""))
    + `${BUREAU ? `<a class="outil" href="${BUREAU}?contre=${encodeURIComponent(j.cle)}">Déposer une plainte contre ${nom(i)}</a>` : ""}</div></div>${j.lore ? `<section class="bloc rumeurs"><h2>Ce qui se dit sur le Discord</h2>${j.lore.map(l => `<p>${esc(l)}</p>`).join("")}</section>` : ""}${casier ? `<section class="bloc"><h2>Ses champions</h2><p class="aide">À lui interdire ou à lui laisser : au moins cinq games sur le champion depuis la S1, comparées à toutes ses autres.</p><div class="legendes">${casier}</div></section>` : ""}<section class="bloc"><h2>Sa saison</h2><p class="aide">${s(j.tot, "game")} de groupe, ${Math.round(100 * j.vtot / j.tot)} % de victoires, ${j.titres ? s(j.titres, "titre") + " de troll" : "aucun titre de troll"}. Zone sombre : l'écart entre le plus propre et le plus troll du groupe.</p>${D.sem.some(q => q.q[i] && q.q[i][1] !== null) ? courbe(i) : `<p class="aide">Jamais ${D.mini} games dans la même semaine : pas encore de score.</p>`}</section><div class="deux"><div>`
    + (x ? `<section><h2>Sa facture</h2><div class="perso-fac">${Object.entries(x.fac).filter(([k, v]) => k !== "malus" || v).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span>${COURT[k]}</span>${barre(v, maxF)}`).join("")}</div></section>` : "")
    + (acc.length ? `<section><h2>Qui a coulé ses games ?</h2><p class="aide">Le pire du groupe dans ses ${siens.length} games à plusieurs de la semaine.</p><div class="liste">${acc.map(([p, n]) => `<div>${tete(p)}<b>${nom(p)}</b><span class="rail"><i style="width:${100 * n / siens.length}%;background:${p === i ? "var(--neutre)" : "var(--rouge)"}"></i></span><em>${n} fois</em></div>`).join("")}</div></section>` : "") + "</div><div>"
    + (co.length ? `<section><h2>Avec qui ça gagne</h2><p class="aide">Toute la saison, à partir de 15 games ensemble. Le trait marque 50 %.</p><div class="liste">${co.map(([p, n, v]) => `<div data-tip="${v} victoires sur ${n}" tabindex="0">${tete(p)}<b>${nom(p)}</b><span class="rail"><i style="width:${100 * v / n}%;background:${teinte((.5 - v / n) / .13)}"></i><u style="left:50%"></u></span><em>${Math.round(100 * v / n)} %</em></div>`).join("")}</div></section>` : "") + "</div></div>";
}

/* ------------------------------------------------------------------ season */
function saison() {
  const S = D.sem, petit = innerWidth <= 720, L = $("#saison-boite").clientWidth, J = D.joueurs.map((j, i) => [j, i]).filter(([j]) => j.tot >= 5).sort((a, b) => b[0].titres - a[0].titres || b[0].tot - a[0].tot);
  const top = J[0][0], ex = J.filter(([j]) => j.titres === top.titres).map(([j]) => j.nom);
  $("#h-sai").textContent = `${ex.join(" et ")} ${ex.length > 1 ? "mènent" : "mène"} la saison avec ${s(top.titres, "titre").replace(" ", "\u00a0")} de troll`;
  const g0 = petit ? 44 : 176, d = petit ? 42 : 64, lc = Math.max(23, (L - g0 - d) / S.length), l = g0 + lc * S.length + d, hb = 84, rh = petit ? 44 : 42, x = k => g0 + lc * (k + .5), h = hb + 34 + rh * J.length + 8, mg = Math.max(...S.map(q => q.games)), mr = Math.min(lc, rh) / 2 - 1, mn = Math.max(...S.flatMap(q => Object.values(q.q).map(v => v[0])));
  let o = `<text x="0" y="${hb - 4}">${petit ? "" : "Games de groupe"}</text><text x="${l}" y="${hb + 14}" text-anchor="end">Titres</text>`;
  S.forEach((q, k) => { const u = 52 / mg, b = Math.min(24, lc - 6), hv = q.vic * u, hd = (q.games - q.vic) * u;
    o += `<g data-tip="Semaine ${q.n}, du ${q.du} au ${q.au}\n${q.games} games : ${q.vic} V, ${q.games - q.vic} D"><rect x="${x(k) - lc / 2}" y="0" width="${lc}" height="${hb + 26}" fill="transparent"/><rect class="bd" x="${x(k) - b / 2}" y="${hb - 8 - hd}" width="${b}" height="${hd}"/><rect class="bv" x="${x(k) - b / 2}" y="${hb - 10 - hd - hv}" width="${b}" height="${hv}" rx="2"/><text x="${x(k)}" y="${hb - 16 - hd - hv}" text-anchor="middle" style="fill:var(--gris)">${q.games}</text><text x="${x(k)}" y="${hb + 14}" text-anchor="middle">${lc < 30 && k ? q.n : "S" + q.n}</text></g>`; });
  J.forEach(([j, i], r) => { const y = hb + 34 + rh * (r + .5);
    o += `<g class="l"><rect class="bande" x="0" y="${y - rh / 2}" width="${l}" height="${rh}" rx="8"/><line x1="${g0}" x2="${l - d}" y1="${y}" y2="${y}" stroke="var(--survol)"/><g class="lien" data-j="${i}" role="link" tabindex="0" aria-label="Fiche de ${nom(i)}"><rect x="0" y="${y - rh / 2}" width="${g0}" height="${rh}" fill="transparent"/><clipPath id="s${i}"><circle cx="15" cy="${y}" r="14"/></clipPath>${j.av ? `<image href="${RACINE}visages/${j.cle}.webp" x="1" y="${y - 14}" width="28" height="28" clip-path="url(#s${i})"/>` : `<circle cx="15" cy="${y}" r="14" fill="var(--nuit3)"/><text x="15" y="${y + 5}" text-anchor="middle" style="fill:var(--or);font-weight:700">${esc(j.nom[0].toUpperCase())}</text>`}${petit ? "" : `<text class="fort" x="40" y="${y + 5}">${nom(i)}</text>`}</g>`;
    S.forEach((q, k) => { const e = q.q[i]; if (!e) return; const c = e[1] === null, R = c ? 3 : Math.max(4.5, Math.sqrt(e[0] / mn) * mr);
      o += `<g data-tip="${nom(i)}, semaine ${q.n}\n${c ? s(e[0], "game") + ", pas classé" : `${f(e[1])} de score de troll\n${s(e[0], "game")}`}${q.troll === i ? "\nTroll de la semaine" : ""}"><rect x="${x(k) - lc / 2}" y="${y - rh / 2}" width="${lc}" height="${rh}" fill="transparent"/><circle class="rond" cx="${x(k)}" cy="${y}" r="${R}" style="fill:${c ? "var(--trait)" : teinte((e[1] - 50) / 7)}"/>${q.troll === i ? `<circle class="couronne" cx="${x(k)}" cy="${y}" r="${R + 2.5}"/>` : ""}</g>`; });
    o += `<text class="fort" x="${l}" y="${y + 6}" text-anchor="end" style="font-size:var(--txt-base);fill:${j.titres ? "var(--or)" : "var(--sourd)"}">${j.titres}</text></g>`; });
  const svg = $("#saison"); svg.setAttribute("viewBox", `0 0 ${l} ${h}`); svg.style.width = l + "px"; svg.style.height = h + "px"; svg.innerHTML = o;
  $$(".lien", svg).forEach(g => activer(g, () => { location.hash = "joueur-" + ancre(+g.dataset.j); }));
  duos(petit); perdus(); records();
  $("#legendes").closest("section").hidden = !D.folk.length; $("#legendes").innerHTML = D.folk.map(l => legende(l, false)).join("") + '<div class="legende libre"><h3>Place libre</h3><p class="joke">Un autre champion a traumatisé le groupe ?' + (BUREAU ? "" : " Les dénonciations se font sur le Discord.") + "</p>" + (BUREAU ? `<a class="outil" href="${BUREAU}?type=champion">Le dénoncer</a>` : "") + "</div>";
  const louches = D.joueurs.flatMap(j => j.louche || []).sort((a, b) => b.e - a.e);
  $("#suspects").closest("section").hidden = !louches.length; $("#suspects").innerHTML = louches.map(x => dossier(x, `${champ(x.c)} par ${D.joueurs[x.p].nom}`)).join("");
}
function duos(petit) {
  const J = [...new Set(D.duos.flatMap(d => [d[0], d[1]]))].sort((a, b) => D.joueurs[b].tot - D.joueurs[a].tot), M = {}; D.duos.forEach(([a, b, n, v]) => { M[a + "," + b] = M[b + "," + a] = [n, v]; });
  const tri = D.duos.slice().sort((a, b) => a[3] / a[2] - b[3] / b[2]), p = tri[0], m = tri.at(-1);
  if (!p) { $("#paires").innerHTML = ""; $("#aide-duo").textContent = "Aucun duo n'a encore 15 games ensemble."; $("#duos").innerHTML = ""; return; }
  $("#aide-duo").textContent = "Plus le rond est gros, plus le duo a joué ensemble. Bleu, il gagne ; rouge, il perd. Le chiffre est son pourcentage de victoires, à partir de 15 games sur la saison.";
  const carte = (d, titre) => `<div><h3>${titre}</h3><div class="paire">${corps(d[0], d[3] / d[2] < .5)}${corps(d[1], d[3] / d[2] < .5)}</div><p><b>${nom(d[0])} et ${nom(d[1])}</b></p><p>${d[3]} victoires sur ${d[2]}</p></div>`;
  $("#paires").innerHTML = carte(p, "À séparer d'urgence") + carte(m, "À ne jamais séparer");
  const L = $("#duo-boite").clientWidth, g0 = petit ? 36 : 176, c = Math.min(64, (L - g0) / J.length), l = g0 + c * J.length, h = 40 + c * J.length, mx = Math.max(...D.duos.map(d => d[2]));
  const t = (i, x, y, id) => D.joueurs[i].av ? `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="14"/></clipPath><image href="${RACINE}visages/${D.joueurs[i].cle}.webp" x="${x - 14}" y="${y - 14}" width="28" height="28" clip-path="url(#${id})"/>` : `<circle cx="${x}" cy="${y}" r="14" fill="var(--nuit3)"/><text x="${x}" y="${y + 5}" text-anchor="middle" style="fill:var(--or);font-weight:700">${esc(D.joueurs[i].nom[0].toUpperCase())}</text>`;
  let o = "";
  J.forEach((a, r) => { const y = 40 + c * (r + .5); o += t(a, 15, y, "da" + a) + (petit ? "" : `<text class="fort" x="40" y="${y + 5}">${nom(a)}</text>`) + t(a, g0 + c * (r + .5), 15, "db" + a);
    J.forEach((b, k) => { const x = g0 + c * (k + .5), e = M[a + "," + b]; o += `<rect x="${x - c / 2 + 1}" y="${y - c / 2 + 1}" width="${c - 2}" height="${c - 2}" rx="6" fill="${a === b ? "var(--nuit)" : "var(--nuit2)"}"/>`;
      if (e) { const R = Math.max(5, Math.sqrt(e[0] / mx) * (c / 2 - 3)), q = Math.round(100 * e[1] / e[0]); o += `<g data-tip="${nom(a)} et ${nom(b)}\n${e[1]} victoires sur ${e[0]} (${q} %)"><rect x="${x - c / 2}" y="${y - c / 2}" width="${c}" height="${c}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${R}" style="fill:${teinte((50 - q) / 13)}"/>${R > 15 ? `<text x="${x}" y="${y + 5}" text-anchor="middle" style="fill:${q < 44 || q > 55 ? "var(--nuit)" : "#fff"};font-weight:600">${q}</text>` : ""}</g>`; } }); });
  const svg = $("#duos"); svg.setAttribute("viewBox", `0 0 ${l} ${h}`); svg.style.width = l + "px"; svg.style.height = h + "px"; svg.innerHTML = o;
}
function perdus() {
  const l = D.joueurs.map((j, i) => [j, i]).filter(([j]) => j.tot >= 5 && j.derj >= 14).sort((a, b) => a[0].derj - b[0].derj);
  $("#h-per").closest("section").hidden = !l.length;
  $("#perdus").innerHTML = l.map(([j, i]) => `<div style="--t:${Math.round(Math.max(70, 176 - j.derj * 1.7))}px;--o:${Math.max(.6, 1 - j.derj / 160).toFixed(2)}">${corps(i, false)}<b>${nom(i)}</b><small>depuis ${j.derj} jours<br>${s(j.tot, "game")}, ${Math.round(100 * j.vtot / j.tot)} % de victoires</small></div>`).join("");
}
const records = () => { $("#records").innerHTML = D.records.map(r => `<div><h3>${esc(r.t)}</h3><p class="v">${esc(r.v)} <small>${esc(r.u)}</small></p><p>${tete(r.p)} ${nom(r.p)}</p><p>${r.c ? `${esc(surnom(r.p, r.c))}, ${r.kda}, ` : "jusqu'au "}${r.d}</p></div>`).join(""); };

/* ------------------------------------------------------------------ public complaints, newest first (Supabase, same base as the vote) */
let plaintes = [];
const placard = () => { $("#plaintes").hidden = !plaintes.length || D.semaine !== DERNIERE; };
async function bureau() {
  const c = window.TROLL_CONFIG; if (!BUREAU || !c) return;
  const r = await fetch(c.supabaseUrl + "/rest/v1/rpc/registre_pleurs", { headers: { apikey: c.supabaseCle } }); if (!r.ok) return;
  plaintes = (await r.json()).slice(0, 3);
  $("#pieces").innerHTML = plaintes.map(d => `<article class="piece"><header><span>N° ${d.id}</span></header><h3>${esc(d.type === "champion" ? `${d.champion} par ${d.cible}` : d.cible ? `Contre ${d.cible}` : { idee: "Idée", avis: "Avis" }[d.type] || "Message")}</h3><p>${esc(d.texte)}</p>${d.reponse ? `<p class="reponse">${esc(d.reponse)}</p>` : ""}<small>Déposé par ${esc(d.auteur || "un anonyme")}</small></article>`).join("");
  if (D) placard();   // otherwise charger() does it
}
bureau().catch(() => {});   // the report never depends on it

/* ------------------------------------------------------------------ tooltip, routing, loading */
const tip = $("#tip");
function bulle(e) {
  const t = e.target.closest && e.target.closest("[data-tip]"); if (!t) { tip.hidden = true; return; }
  tip.textContent = t.dataset.tip; tip.hidden = false; const b = t.getBoundingClientRect(), px = e.clientX ?? b.left + b.width / 2, py = e.clientY ?? b.top;
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, px + 14)) + "px"; tip.style.top = (py - tip.offsetHeight - 14 < 8 ? py + 18 : py - tip.offsetHeight - 14) + "px";
}
["pointermove", "pointerdown", "focusin"].forEach(n => document.addEventListener(n, bulle)); addEventListener("scroll", () => { tip.hidden = true; }, true);

function route(haut) {
  if (!D) return;
  if (location.hash === "#info") { history.replaceState(null, "", location.pathname + location.search); if (!info.open) info.showModal(); }   // the Info link of the other pages
  const h = location.hash.slice(1), pj = h.startsWith("joueur-") ? D.joueurs.findIndex((j, i) => ancre(i) === h.slice(7)) : -1;
  const p = pj >= 0 || h === "joueurs" ? "joueurs" : h === "saison" ? "saison" : "semaine";
  $$(".page").forEach(x => { x.hidden = x.id !== "p-" + p; });
  basculer(h === "vote");
  $$(".onglets a").forEach(a => { if (a.hash === "#" + p && a.host === location.host) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  if (p === "joueurs") fiche(pj >= 0 ? pj : joueur ?? (C.length ? D.joueurs.indexOf(C[0]) : D.joueurs.findIndex(j => j.tot >= 5))); if (p === "saison") saison(); if (p === "semaine") { placer(); if (D.film.length) film(); }
  typo($("main")); if (haut) scrollTo(0, 0);
}
function titres() {
  titres.fait = true;
  const q = D.sem.at(-1), t = C[0], x = t?.sem, titre = t ? t.nom : "Personne";
  $("#periode").textContent = `Semaine ${D.semaine}, du ${q.du} au ${q.au}`; const h = $("#troll"); h.textContent = titre; h.style.setProperty("--l", Math.max(7, titre.length));
  $("#sur").textContent = t ? `Troll de la semaine${t.titres > 1 ? `, son ${t.titres}e titre` : ", son premier titre"}` : "Troll de la semaine";
  $("#pique").textContent = !t ? (D.film.length ? `${s(D.film.length, "game")} de groupe, mais aucun joueur n'en a fait ${D.mini}.` : "Aucune game de groupe.") : x.avis || `${x.n} games, ${x.morts} morts.`;
}
const panne = n => () => { const p = $("#panne"); p.textContent = `La semaine ${n} ne charge pas. Vérifie ta connexion, puis recharge la page.`; p.hidden = false; };
const voisine = (id, w) => { const b = $(id); b.disabled = !w; b.onclick = !w ? null : w.page ? () => { location.href = w.page; } : () => charger(w.n).catch(panne(w.n)); };   // S1 to S4 only exist as old frozen pages
async function charger(n) {
  const r = await fetch(`${RACINE}donnees/S${n}.json`); if (!r.ok) throw new Error(`S${n}: ${r.status}`); D = await r.json(); $("#panne").hidden = true;
  titres.fait = false; C = D.joueurs.filter(j => j.sem).sort((a, b) => b.sem.score - a.sem.score); joueur = null; suivi = null;
  const ho = D.joueurs.filter(j => j.hors); $("#hors").hidden = !ho.length; $("#hors").textContent = `Pas assez de games pour être jugés (il en faut ${D.mini}) : ${ho.map(j => `${j.nom}, ${s(j.hors, "game")}`).join(" ; ")}.`;
  const V = D.film.filter(g => g.v).length;
  $("#aide-film").textContent = `${s(D.film.length, "game")}, ${s(V, "victoire")}, ${s(D.film.length - V, "défaite")}. Dans chaque colonne, un point par joueur du groupe : plus il est bas, plus il a trollé. Le visage est celui du pire de la game.`;
  const max = Math.max(...D.film.map(g => pireDe(g).s)); sel = D.film.findIndex(g => pireDe(g).s === max);
  const k = SEMAINES.findIndex(w => w.n === n); voisine("#avant", SEMAINES[k - 1]); voisine("#apres", SEMAINES[k + 1]);
  history.replaceState(null, "", (n === DERNIERE ? location.pathname : "?s=" + n) + location.hash);   // the address of an older week can be shared
  $("#h-film").closest("section").hidden = !D.film.length; ["#facture", "#table"].forEach(id => { $(id).closest("section").hidden = !C.length; });
  $("#jouer").hidden = !C.some(j => j.pied);
  filtres(); if (C.length) facture(); pire(); trophees(); retours(); prono(); table(); placard(); compteur(); route(false);
}
addEventListener("hashchange", () => route(true));
let larg = innerWidth; addEventListener("resize", () => { if (innerWidth !== larg) { larg = innerWidth; clearTimeout(route.t); route.t = setTimeout(() => route(false), 150); } });

/* ------------------------------------------------------------------ how the score works, hiding the report */
const info = $("#info"); typo(info);
$("#ouvre-info").addEventListener("click", () => info.showModal());
$(".info-fermer").addEventListener("click", () => info.close());
info.addEventListener("click", e => { if (e.target === info) info.close(); });
const charge = (balise, attrs) => new Promise((ok, ko) => { const el = Object.assign(document.createElement(balise), attrs); el.onload = ok; el.onerror = ko; document.head.append(el); });
$("#jouer").addEventListener("click", async e => {      // the toy is only downloaded by those who press the button
  const b = e.currentTarget; b.disabled = true;
  try {
    if (!window.modeJeu) await Promise.all([charge("link", { rel: "stylesheet", href: b.dataset.css }), charge("script", { src: b.dataset.js })]);
    modeJeu.ouvrir(C.filter(j => j.pied).map((j, i) => ({ nom: j.nom, src: `${RACINE}${!i || j.sem.score > 50 ? "pleurs" : "persos"}/${j.cle}.webp` })), RACINE + "sel.webp", () => b.focus());
  } catch { b.textContent = "Le jeu ne charge pas"; } finally { b.disabled = false; }
});

/* ------------------------------------------------------------------ what's new in the V5, and the Discord login the currency will need */
const news = $("#news"), VU = "qtq-news-v5", RETOUR = "connexion-retour", cfg = window.TROLL_CONFIG || {};
const SUPABASE = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";   // same build as Troll du mois and the bureau
const CLE = cfg.supabaseUrl ? `sb-${new URL(cfg.supabaseUrl).hostname.split(".")[0]}-auth-token` : "";   // where supabase-js keeps the session, shared by every page of the site
const retour = /[#?&](access_token|code|error)=/.test(location.hash + location.search);   // back from Discord, through troll-du-mois/
const garde = { lire: k => { try { return localStorage.getItem(k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const compte = () => {   // read the stored session without downloading supabase-js on every visit
  try { const x = JSON.parse(localStorage.getItem(CLE)), u = x?.user?.user_metadata || {}; return x?.refresh_token ? u.custom_claims?.global_name || u.full_name || u.name || "compte Discord" : null; } catch { return null; }
};
const ennui = t => { const e = $("#news-erreur"); e.textContent = t; e.hidden = !t; };
let client = null;
const supabase = async () => { if (!client) { if (!window.supabase) await charge("script", { src: SUPABASE }); client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle); } return client; };
function ouvrirNews() {
  const qui = compte(); $("#news-discord").hidden = !!qui || !CLE;
  if (qui) $("#news-etat").textContent = `Connecté avec Discord : ${qui}. ${monJoueur ? `Son sel est celui de ${monJoueur}.` : "Aucun joueur n'y est relié pour l'instant."}`;
  typo(news); if (!news.open && !info.open) news.showModal();
}
$("#ouvre-news").addEventListener("click", () => { ennui(""); ouvrirNews(); });
[$(".info-fermer", news), $("#news-ok")].forEach(b => b.addEventListener("click", () => news.close()));
news.addEventListener("click", e => { if (e.target === news) news.close(); });
news.addEventListener("close", () => garde.ecrire(VU, "1"));
$("#news-discord").addEventListener("click", async e => {
  const b = e.currentTarget; b.disabled = true; ennui("");
  try {
    sessionStorage.setItem(RETOUR, location.pathname);   // Discord only accepts troll-du-mois/ as return address: that page sends the visitor back here
    const { error } = await (await supabase()).auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + RACINE + "troll-du-mois/" } });
    if (error) throw error;
  } catch { try { sessionStorage.removeItem(RETOUR); } catch {} ennui("La connexion Discord ne répond pas, réessayer dans un instant."); b.disabled = false; }
});
async function auRetour() {   // supabase-js reads the tokens in the address and stores the session, then the address is cleaned
  const refus = /[#?&]error=/.test(location.hash + location.search);
  try { if (!refus) await (await supabase()).auth.getSession(); } catch {}
  history.replaceState(null, "", location.pathname);
  if (attente.lire()) { vote.souci = compte() ? "" : refus ? "Connexion annulée." : "La connexion n'a pas abouti."; location.hash = "vote"; chargerSel(); return; }   // the throw that asked for the login is counted now
  let duSel = false; try { duSel = !!sessionStorage.getItem(RETOUR_SEL); sessionStorage.removeItem(RETOUR_SEL); } catch {}
  const souci = compte() ? "" : refus ? "Connexion annulée. Le bouton reste là." : "La connexion n'a pas abouti, réessayer dans un instant.";
  await chargerSel();
  if (duSel && ouvrirSel(souci)) return;
  ouvrirNews(); if (!compte()) ennui(refus ? "Connexion annulée. Le bouton reste là." : "La connexion n'a pas abouti, réessayer dans un instant.");
}
const accueil = () => { if (retour) auRetour(); else if (!garde.lire(VU) && !vote.on) setTimeout(ouvrirNews, calme ? 0 : 1400); };   // once per device, after the black hole has started

/* ------------------------------------------------------------------ the salt: one wallet per player, tied to one Discord account (outils/sel.sql) */
const CRISTAL = '<svg class="cristal" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1 18 5.5 10 10 2 5.5Z" fill="#fff"/><path d="M2 5.5 10 10V19L2 14.5Z" fill="#c3cede"/><path d="M18 5.5 10 10V19L18 14.5Z" fill="#8b9ab2"/></svg>';
const RETOUR_SEL = "qtq-sel-retour";
let SEL = null, monJoueur = null;                       // SEL: player name -> { solde }, null while missing: the page works without it
const nb = n => SEL[n].solde.toLocaleString("fr-FR"), grains = n => `${nb(n)} grain${SEL[n].solde > 1 ? "s" : ""}`;
const selFiche = n => SEL?.[n] ? `<p class="sel-fiche">${CRISTAL}${grains(n)}</p>` : "";
const triSel = () => D.joueurs.map((j, i) => [j, i]).filter(([j]) => SEL[j.nom]).sort((a, b) => SEL[b[0].nom].solde - SEL[a[0].nom].solde || a[0].derj - b[0].derj || b[0].tot - a[0].tot);
async function chargerSel() {
  try {
    let lignes = null;
    if (compte() && await session()) { const { data } = await (await supabase()).rpc("bourses_sel"); lignes = data; }   // with the session, the base says which wallet is mine
    if (!lignes) { const r = await fetch(`${cfg.supabaseUrl}/rest/v1/rpc/bourses_sel`, { method: "POST", headers: { apikey: cfg.supabaseCle } }); if (r.ok) lignes = await r.json(); }
    if (!lignes?.length) return;
    SEL = Object.fromEntries(lignes.map(l => [l.joueur, l])); monJoueur = lignes.find(l => l.a_moi)?.joueur || null;
    if (D) compteur();
  } catch {}
}
function compteur() {                                    // header: my own wallet once the account is tied to a player
  const b = $("#ouvre-sel"), n = monJoueur; b.hidden = !SEL; if (b.hidden) return;
  b.innerHTML = CRISTAL + (n ? `<b>${nb(n)}</b>` : "<span><i>Mon </i>sel</span>"); b.setAttribute("aria-label", n ? `${n} : ${grains(n)}. Voir toutes les bourses` : "Voir le sel de chacun");
  const h = $("#p-joueur h1"); if (h && !$("#p-joueur .sel-fiche")) h.insertAdjacentHTML("afterend", selFiche(D.joueurs[joueur]?.nom));   // sheet drawn before the base answered
}
function bourses(souci) {
  const qui = compte();
  $("#sel-etat").textContent = monJoueur ? `Le compte Discord ${qui} est relié à ${monJoueur}.` : qui ? `Le compte Discord ${qui} n'est relié à aucun joueur pour l'instant. C'est BetifyBlackjack qui fait les liens.` : "Chaque bourse est reliée au compte Discord de son joueur. Se connecter pour afficher la sienne en haut de la page.";
  $("#sel-erreur").textContent = souci || ""; $("#sel-erreur").hidden = !souci; $("#sel-actions").hidden = !!qui || !CLE;
  $("#sel-liste").innerHTML = triSel().map(([j, i]) => `<li class="${j.nom === monJoueur ? "moi" : ""}">${tete(i)}<b>${esc(j.nom).replace(/([a-z])([A-Z])/g, "$1<wbr>$2")}</b><span aria-label="${grains(j.nom)}">${CRISTAL} ${nb(j.nom)}</span></li>`).join("");
  typo($("#sel-etat"));
}
const dsel = $("#sel");
const ouvrirSel = souci => { if (!SEL) return false; bourses(souci); if (!dsel.open) dsel.showModal(); return true; };
$("#ouvre-sel").addEventListener("click", () => ouvrirSel());
$(".info-fermer", dsel).addEventListener("click", () => dsel.close());
dsel.addEventListener("click", e => { if (e.target === dsel) dsel.close(); });
$("#sel-discord").addEventListener("click", async e => {
  const b = e.currentTarget; b.disabled = true;
  try {
    sessionStorage.setItem(RETOUR, location.pathname); sessionStorage.setItem(RETOUR_SEL, "1");
    const { error } = await (await supabase()).auth.signInWithOAuth({ provider: "discord", options: { redirectTo: location.origin + RACINE + "troll-du-mois/" } });
    if (error) throw error;
  } catch { try { sessionStorage.removeItem(RETOUR); sessionStorage.removeItem(RETOUR_SEL); } catch {} bourses("La connexion Discord ne répond pas, réessayer dans un instant."); b.disabled = false; }
});

const force = +new URLSearchParams(location.search).get("s");   // ?s=8 : another week
const depart = DISPO.includes(force) ? force : DERNIERE;
if (!retour) chargerSel();                               // back from Discord, auRetour loads it once the session is stored
charger(depart).then(() => { requestAnimationFrame(boucle); accueil(); document.fonts?.ready.then(() => { if (!$("#p-semaine").hidden) placer(); }); }).catch(panne(depart));
}
