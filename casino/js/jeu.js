// La Saline : entrer, marcher de salle en salle, s'asseoir, voir les autres. Chaque jeu a son fichier ; ici on les relie.
import * as T from "three";
import { creerDecor } from "casino/decor";
import { creerPerso, PERSOS, TEINTS, TEINT_DEPART, SANS_TEINT } from "casino/persos";
import { creerReseau } from "casino/reseau";
import { creerBanque } from "casino/banque";
import { creerRoulette } from "casino/roulette";
import { creerBlackjack } from "casino/blackjack";
import { creerMachines } from "casino/machines";
import { creerSons } from "casino/sons";
import { creerMusique } from "casino/musique";
import { creerEquipe } from "casino/equipe";
import { OBJETS } from "casino/tetes";

const $ = (s) => document.querySelector(s), TAU = Math.PI * 2;
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a)), arrondi = (v, n = 100) => Math.round(v * n) / n;
const amortir = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const tactile = matchMedia("(pointer: coarse)").matches, memoire = { lire(c) { try { return JSON.parse(localStorage.getItem(c)); } catch { return null; } }, ecrire(c, v) { try { localStorage.setItem(c, JSON.stringify(v)); } catch {} } };
// Gestes envoyés aux autres. ACTION porte le numéro d'un objet du décor, MACHINE un tirage : le détail voyage dans `d`.
const GESTES = ["", "Victory", "Defeat"], PAS = 2.6, COURSE = 4.6, CHASSE = 3, FUMEE = 4, ACTION = 5, MACHINE = 6, PING = 7, SEL = 8, SAUT = 9, SALTO = 10;

await Promise.all([document.fonts.load("40px Limelight"), document.fonts.load('600 40px "Josefin Sans"')]).catch(() => {});

// ---- Rendu
const toile = $("#scene"), rendu = new T.WebGLRenderer({ canvas: toile, antialias: !tactile, powerPreference: "high-performance" });
rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap; rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.05;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, 0.1, 70), decor = creerDecor(scene, { leger: tactile });
let finesse = Math.min(devicePixelRatio, tactile ? 1.6 : 2);
const tailler = () => { rendu.setPixelRatio(finesse); rendu.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 0.8 ? 68 : 55; cam.updateProjectionMatrix(); };
const ouvrir = (f) => { if (Math.abs(f - cam.fov) > 0.2) { cam.fov += (f - cam.fov) * 0.12; cam.updateProjectionMatrix(); } };
addEventListener("resize", tailler); tailler();

decor.refleter(rendu); let statue = null;
// La statue du troll du mois : la gobeline coulée dans l'or, figée en pleine lamentation.
creerPerso("gobeline", 0).then((c) => { const { x, y, z, echelle } = decor.statue; c.groupe.position.set(x, y, z); c.groupe.scale.setScalar(echelle); c.groupe.rotation.y = -0.45; c.geste("Defeat"); c.tour(1.1); c.groupe.traverse((o) => { if (o.isSkinnedMesh) o.material = new T.MeshStandardMaterial({ color: "#ffc24d", roughness: 0.28, metalness: 0.55, emissive: "#7a4607", emissiveIntensity: 0.6 }); }); scene.add(c.groupe); statue = c.groupe; }).catch(() => {});

// ---- Sons et musique
const sons = creerSons(), jouer = (n, v) => sons.jouer(n, v);

// ---- Mon personnage
const garde = memoire.lire("saline-perso") || {};
const moi = { i: Math.random().toString(36).slice(2, 12), n: "", p: PERSOS[garde.p] ? garde.p : Math.floor(Math.random() * PERSOS.length), c: 0, x: 0, z: 11, r: Math.PI, s: -1, g: 0, k: 0, d: 0, o: 0 };
moi.c = TEINTS[garde.c] ? garde.c : TEINT_DEPART[PERSOS[moi.p][0]] ?? 0;
let corps = null, ecran = "charge", vitesse = 0, reseau = null, essai = 0;
const VITRINE = { x: 0, z: 8.2 };

async function habiller() {
  const n = ++essai, neuf = await creerPerso(PERSOS[moi.p][0], moi.c); if (n !== essai) return neuf.detruire();
  corps?.detruire(); corps = neuf; corps.coiffer(moi.o); scene.add(corps.groupe); corps.groupe.position.set(VITRINE.x, 0, VITRINE.z);
}
function montrerChoix() {
  const [cle, nom] = PERSOS[moi.p]; $("#nom-perso").textContent = nom;
  $("#teints").replaceChildren(...(SANS_TEINT.has(cle) ? [] : TEINTS.map((c, i) => { const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", i === moi.c); b.setAttribute("aria-label", `Teint ${i + 1}`); const d = document.createElement("i"); d.style.setProperty("--c", c); b.append(d); b.onclick = () => { moi.c = i; montrerChoix(); habiller(); }; return b; })));
}
const changer = (d) => { moi.p = (moi.p + d + PERSOS.length) % PERSOS.length; moi.c = TEINT_DEPART[PERSOS[moi.p][0]] ?? 0; montrerChoix(); habiller(); };
$("#avant").onclick = () => changer(-1); $("#apres").onclick = () => changer(1); $("#pseudo").value = garde.n || "";

$("#accueil").onsubmit = async (ev) => {
  ev.preventDefault(); const n = $("#pseudo").value.trim().slice(0, 16); if (!n || !corps) return;
  $("#entrer").disabled = true; moi.n = n; memoire.ecrire("saline-perso", { n, p: moi.p, c: moi.c }); sons.ouvrir(); document.activeElement?.blur();
  moi.x = (Math.random() - 0.5) * 2; moi.z = 8 + Math.random() * 1.4; moi.r = Math.PI; vue.lacet = 0; vue.tangage = 0.22;
  document.body.dataset.ecran = ecran = "jeu"; $("#jeu").hidden = false;
  $("#aide").textContent = tactile ? "Pouce gauche pour marcher, pouce droit pour regarder" : "ZQSD ou flèches pour marcher, Maj pour courir, Espace pour sauter, glisser la souris pour regarder";
  reseau = await creerReseau({ moi: () => ({ i: moi.i, n: moi.n, p: moi.p, c: moi.c, x: arrondi(moi.x), z: arrondi(moi.z), r: arrondi(moi.r), s: moi.s, g: moi.g, k: moi.k, d: moi.d, o: moi.o }), arrive, change, part });
};

// ---- La banque et les jeux
const banque = creerBanque(), annoncer = (t) => { $("#avis").textContent = t; };
const roulette = creerRoulette({ decor, banque, jouer, cliquetis: (v) => sons.ici("bille", decor.roulette.x, decor.roulette.z, v) });
const blackjack = creerBlackjack({ decor, banque, jouer, evenement });
const machines = creerMachines({ decor, banque, sons, evenement, envoyer: (d) => signaler(MACHINE, d) });
const musique = creerMusique({ sons, heure: banque.heure }); musique.disque = 0;
document.querySelectorAll("[data-discord]").forEach((b) => { b.onclick = async () => { b.disabled = true; try { await banque.seConnecter(); } catch { annoncer("La connexion Discord ne répond pas. Réessaie dans un instant."); b.disabled = false; } }; });
function afficherBourse() { const so = banque.solde(), e = $("#bourse"); if (e.hidden !== (so === null)) e.hidden = so === null; if (so === null) return; const n = so.toLocaleString("fr-FR"); if (e.firstChild.textContent !== n) { e.firstChild.textContent = n; e.lastChild.textContent = `grain${so > 1 ? "s" : ""}${banque.etat.vrai ? "" : " d'essai"}`; } }

// ---- Bulles : répliques de l'équipe, vœux, noms de cocktails. Une seule à la fois par personne.
const bulles = [];
function bulle(texte, ou, duree = 3, cle = null) { if (cle) for (const b of [...bulles]) if (b.cle === cle) { b.el.remove(); bulles.splice(bulles.indexOf(b), 1); } const el = document.createElement("span"); el.className = "bulle"; el.textContent = texte; $("#noms").append(el); bulles.push({ el, ou, cle, fin: temps + duree }); if (bulles.length > 8) bulles.shift().el.remove(); }
const equipe = creerEquipe({ scene, decor, sons, bulle });
const dire = (...a) => equipe.dire(...a);
// Ce qui se passe aux tables, commenté par celui qui la tient. L'identifiant du tour sert de tirage : même phrase chez tout le monde.
function evenement(quoi, e) {
  if (quoi === "donne") dire(e.table === 1 ? "croco" : "taupe", "donne", e.id);
  if (quoi === "blackjack") { const m = e.mains, qui = e.table === 1 ? "croco" : "taupe", brule = e.croupier.length > 2 && e.croupier.reduce((a, v) => a + Math.min(v % 13 + 1, 10), 0) > 21; dire(qui, brule ? "brule" : m.some((x) => x.etat === "blackjack") ? "blackjack" : m.every((x) => x.etat === "saute") ? "saute" : m.reduce((a, x) => a + x.gain - x.mise, 0) > 0 ? "gagne" : "perd", e.id, 4); equipe.geste(qui, m.reduce((a, x) => a + x.gain - x.mise, 0) > 0 ? "Defeat" : "Victory"); }
  if (quoi === "bille") dire("phaco", "bille", e.id, 4);
  if (quoi === "resultat") { const net = e.mises.reduce((a, m) => a + m.gain - m.total, 0); dire("phaco", !e.mises.length ? "personne" : e.numero === 0 ? "zero" : net > 0 ? "gagne" : "perd", e.id, 4); if (net > 0) equipe.geste("phaco", "Defeat"); }
  if (quoi === "machine" && e.gros) { dire("dj", "disque", e.id); if (e.moi) banniere("Jackpot", `${e.gain} grains`); }
}
let finBanniere = 0; function banniere(titre, texte) { const b = $("#banniere"); b.children[0].textContent = titre; b.children[1].textContent = texte; b.hidden = false; b.style.animation = "none"; void b.offsetWidth; b.style.animation = ""; clearTimeout(finBanniere); finBanniere = setTimeout(() => { b.hidden = true; }, 5200); }

function presenter() {
  const e = banque.etat; if (!e) return; $("#compte").hidden = false; $("#relier").hidden = e.connecte;
  annoncer(e.moi ? `${e.moi.joueur} : ${e.moi.solde.toLocaleString("fr-FR")} grains${e.vrai ? "" : " d'essai"}` : e.connecte ? "Ton Discord n'est relié à aucune bourse. Tu peux visiter." : "Sans Discord, tu visites sans miser.");
  if (e.moi && !$("#pseudo").value) $("#pseudo").value = e.moi.joueur.slice(0, 16);
}
banque.retour().catch(() => {}).then(() => banque.entrer()).then(presenter).catch(() => {});

// ---- Les autres
const autres = new Map(), noms = $("#noms");
function arrive(i, e) {
  const a = { e, corps: null, pas: 0, v: 0, x: e.x, z: e.z, nom: document.createElement("span") }; a.nom.textContent = e.n || "?"; noms.append(a.nom); autres.set(i, a); vetir(i, a); siegeConteste(i, e);
}
async function vetir(i, a) {
  const cle = `${a.e.p}-${a.e.c}`; a.tenue = cle; const c = await creerPerso(PERSOS[a.e.p][0], a.e.c); if (autres.get(i) !== a || a.tenue !== cle) return c.detruire();
  a.corps?.detruire(); a.corps = c; c.coiffer(a.e.o); scene.add(c.groupe); c.groupe.position.set(a.x, 0, a.z); if (a.e.s >= 0) c.asseoir(true, true);
}
function change(i, e, avant) {
  const a = autres.get(i); if (!a) return; a.e = e;
  if (e.n !== avant.n) a.nom.textContent = e.n || "?"; if (`${e.p}-${e.c}` !== a.tenue) vetir(i, a);
  if ((e.s >= 0) !== (avant.s >= 0)) a.corps?.asseoir(e.s >= 0); if (e.o !== avant.o) a.corps?.coiffer(e.o); if (e.k !== avant.k) recevoir(a, e); siegeConteste(i, e);
}
function recevoir(a, e) {
  if (e.g === CHASSE) tirer(e.s, 0.5, a); else if (e.g === FUMEE) fumer(e.s, e.k, 0.4, a); else if (e.g === ACTION) agir(Math.floor(e.d / 1000), e.d % 1000, a); else if (e.g === MACHINE) machines.autre(e.d); else gesticuler(a, e.g);
}
function part(i) { const a = autres.get(i); if (!a) return; a.nom.remove(); a.corps?.detruire(); autres.delete(i); }
// Deux joueurs sur le même tabouret au même instant : le plus petit identifiant reste assis.
function siegeConteste(i, e) { if (moi.s < 0 || e.s !== moi.s) return; if (i < moi.i) seLever(); else reseau?.pousser(); }

// ---- S'asseoir
const libre = (n) => { for (const a of autres.values()) if (a.e.s === n) return false; return true; };
let proche = -1, objet = -1; const boutonSiege = $("#siege"), boutonAgir = $("#agir"), aTable = () => ["roulette", "machine"].includes(decor.sieges[moi.s]?.table) || !!decor.sieges[moi.s]?.tapis;
function chercherSiege() {
  let n = -1, d = 9; if (moi.s < 0) decor.sieges.forEach((s, i) => { const q = Math.hypot(s.x - moi.x, s.z - moi.z); if (q < d && q < (s.portee || 1.5) && libre(i)) { d = q; n = i; } });
  proche = n; const cache = moi.s < 0 && n < 0, texte = moi.s >= 0 ? "Se lever" : "S'asseoir"; if (boutonSiege.hidden !== cache) boutonSiege.hidden = cache;
  const complet = tactile ? texte : `${texte} (E)`; if (boutonSiege.textContent !== complet) boutonSiege.textContent = complet;
  // L'objet à portée de main : le plus proche, ou celui du fauteuil où l'on est assis.
  let o = decor.sieges[moi.s]?.action ?? -1, m = 9; if (moi.s < 0) decor.actions.forEach((a, i) => { const q = Math.hypot(a.x - moi.x, a.z - moi.z) - a.r; const w = a.cle === "sel" ? q - 9 : q; if (q < 0 && w < m && (!a.actif || a.actif())) { m = w; o = i; } });
  objet = o; if (boutonAgir.hidden !== (o < 0)) boutonAgir.hidden = o < 0; if (o >= 0) { const t = tactile ? decor.actions[o].texte : `${decor.actions[o].texte} (F)`; if (boutonAgir.textContent !== t) boutonAgir.textContent = t; }
}
// ---- Agir sur le décor. Celui qui clique tire au sort le détail, les autres reçoivent le même.
function agir(i, k, a = null) {
  const o = decor.actions[i], c = a ? a.corps : corps, e = a ? a.e : moi, tete = new T.Vector3(); if (!o || (a && o.prive)) return; if (!decor.visible(o.x, o.z) && a) return; const x = a ? a.x : moi.x, z = a ? a.z : moi.z;
  if (e.s < 0 && c) { const r = Math.atan2(o.x - x, o.z - z); if (!a && Math.hypot(o.x - x, o.z - z) > 0.5) moi.r = r; }
  o.faire(k, { ...J, moi: !a, x, z, perso: e.s < 0 ? c : null, tete: () => c.tete(tete).add({ x: 0, y: a ? 1.05 : 0.75, z: 0 }), boire: (couleur) => { c?.tenir(OBJETS.verre(couleur)); clearTimeout(c?.verre); if (c) c.verre = setTimeout(() => c.tenir(null), 25000); if (!a) { verres = verres.filter((h) => temps - h < 90); verres.push(temps); } }, verres: () => verres.length });
}
let verres = [], repos = 0; const J = { sons, dire, bulle, equipe, musique, jet: decor.jet, oreille: sons.oreille, temps: banque.heure, actualiser, oeuf };
function utiliser() { const o = decor.actions[objet]; if (!o || temps < repos) return; repos = temps + (o.repos || 1); const k = o.choisir ? o.choisir(J) : Math.floor(Math.random() * (o.variantes || 1)); if (!o.prive) signaler(ACTION, objet * 1000 + k); agir(objet, k); }
boutonAgir.onclick = () => { utiliser(); boutonAgir.blur(); };
function signaler(g, d = 0) { moi.g = g; moi.d = d; moi.k++; reseau?.pousser(); }
async function actualiser() {
  const e = banque.etat; if (e?.vrai) return dire("guichet", "vrai"); if (!e?.moi || (banque.solde() ?? 0) >= 10) return setTimeout(() => dire("guichet", "refuse"), 500);
  try { await banque.recharger(); dire("guichet", (banque.solde() ?? 0) >= 10 ? "accorde" : "refuse"); sons.jouer("petitgain", 0.5); } catch { dire("guichet", "refuse"); }
}
// ---- Les œufs de sel, retenus sur l'appareil. Les cinq donnent la couronne.
let trouves = memoire.lire("saline-oeufs") || 0; decor.oeufs.forEach((o, i) => { if (trouves & (1 << i)) o.prendre(); }); if (trouves === 31) moi.o = 1;
function oeuf(i) { trouves |= 1 << i; memoire.ecrire("saline-oeufs", trouves); const n = [0, 1, 2, 3, 4].filter((b) => trouves & (1 << b)).length; if (n < 5) return banniere(`Œuf de sel ${n} sur 5`, "Il y en a un par salle."); moi.o = 1; corps?.coiffer(1); reseau?.pousser(); sons.jouer("ggwp", 0.8); banniere("ggwp", "Les cinq œufs. La couronne de sel est à toi, et tout le monde la voit."); }
function sAsseoir(n) {
  const s = decor.sieges[n]; moi.s = n; moi.r = s.ry; vitesse = 0; corps.marcher(0); corps.asseoir(true); jouer(s.genre === "table" ? "jetons" : "pas3", 0.35); $("#aide").classList.add("vu"); vue.lacet = angle(s.ry + Math.PI); vue.tangage = s.genre === "table" ? 0.72 : 0.3;
  roulette.asseoir(s.table === "roulette"); blackjack.asseoir(s.tapis || 0, s.place || 0); machines.asseoir(s.machine || 0); document.body.classList.toggle("a-table", aTable()); reseau?.pousser(); gestesActifs();
}
function seLever() { const s = decor.sieges[moi.s]; if (!s) return; moi.s = -1; const k = s.avant ? 0.85 : -0.75, p = decor.contenir({ x: s.x + Math.sin(s.ry) * k, z: s.z + Math.cos(s.ry) * k }, 0.3); // on quitte un fauteuil par l'avant, un tabouret par l'arrière
  moi.x = p.x; moi.z = p.z; roulette.asseoir(false); blackjack.asseoir(0); machines.asseoir(0); document.body.classList.remove("a-table"); corps.asseoir(false); vue.tangage = 0.3; reseau?.pousser(); gestesActifs(); }
const bascule = () => { if (moi.s >= 0) seLever(); else if (proche >= 0) sAsseoir(proche); };
boutonSiege.onclick = () => { bascule(); boutonSiege.blur(); };
const gestesActifs = () => { $("#gestes").hidden = moi.s >= 0; $("#chasse").hidden = decor.sieges[moi.s]?.genre !== "trone"; $("#fumer").hidden = decor.sieges[moi.s]?.genre !== "salon"; };
function tirer(siege, vol) { decor.toilettes.tirer(siege); const s = decor.sieges[siege]; if (s) sons.ici("chasse", s.x, s.z, vol); }
$("#chasse").onclick = () => { if (decor.sieges[moi.s]?.genre !== "trone") return; tirer(moi.s, 0.5); signaler(CHASSE); $("#chasse").blur(); };
// Trois ronds de fumée devant le visage. Une taffe sur quatre passe mal.
function fumer(siege, k, vol) { const s = decor.sieges[siege]; if (s?.genre !== "salon") return; decor.fumoir.souffler(s.x + Math.sin(s.ry) * 0.12, 1.36, s.z + Math.cos(s.ry) * 0.12, s.ry); if (k % 4 === 3) setTimeout(() => sons.ici("toux", s.x, s.z, vol), 900); }
let derniereTaffe = 0; $("#fumer").onclick = () => { $("#fumer").blur(); if (temps - derniereTaffe < 0.8) return; derniereTaffe = temps; signaler(FUMEE); fumer(moi.s, moi.k, 0.4); };
document.querySelectorAll("[data-geste]").forEach((b) => { b.onclick = () => { faireGeste(+b.dataset.geste); b.blur(); }; });
// Un geste, le mien (a absent) ou celui d'un autre.
function gesticuler(a, g) {
  const c = a ? a.corps : corps, e = a ? a.e : moi, x = a ? a.x : moi.x, z = a ? a.z : moi.z; if (!c) return false;
  if (g === PING) { sons.ici("ping", x, z, 0.5); const v = new T.Vector3(); bulle("?", () => c.tete(v).add({ x: 0, y: a ? 1.1 : 0.8, z: 0 }), 2.2, `ping${e.i}`); return true; }
  if (e.s >= 0) return false;
  if (g === SAUT || g === SALTO) { if (!c.sauter(g === SALTO)) return false; sons.ici("saut", x, z, 0.4); return true; }
  if (g === SEL) { const r = a ? a.e.r : moi.r, dx = Math.sin(r), dz = Math.cos(r); c.geste("Shoot_OneHanded"); sons.ici("sel", x, z, 0.5); for (let i = 0; i < 40; i++) { const s = 2.2 + Math.random() * 2.6, l = (Math.random() - 0.5) * 1.3; decor.jet({ x: x + dx * 0.4, y: 1.15, z: z + dz * 0.4, vx: dx * s + dz * l, vy: 1.6 + Math.random() * 1.6, vz: dz * s - dx * l, retard: 0.18 + Math.random() * 0.15, vie: 1.5, taille: 0.016 }); }
    // Qui se trouve dans la trajectoire en prend plein les yeux.
    for (const [q, qx, qz, qs] of [[corps, moi.x, moi.z, moi.s], ...[...autres.values()].map((o) => [o.corps, o.x, o.z, o.e.s])]) { if (!q || q === c || qs >= 0) continue; const f = (qx - x) * dx + (qz - z) * dz, t = Math.abs((qx - x) * dz - (qz - z) * dx); if (f > 0.4 && f < 3.6 && t < 0.7) setTimeout(() => q.geste("RecieveHit"), 450); } return true; }
  return c.geste(GESTES[g]);
}
function faireGeste(g) { if (gesticuler(null, g)) signaler(g); }
$("#plus").onclick = () => { const o = $("#gestes").classList.toggle("ouvert"); $("#plus").setAttribute("aria-expanded", o); $("#plus").blur(); };
// Volume : muet, doux, fort.
const NIVEAUX = [[0, "Son coupé"], [0.4, "Son doux"], [0.8, "Son fort"]], niveau = () => (sons.volume < 0.05 ? 0 : sons.volume < 0.6 ? 1 : 2), direSon = () => { $("#son").textContent = NIVEAUX[niveau()][1]; }; direSon(); $("#son").onclick = () => { sons.ouvrir(); sons.volume = NIVEAUX[(niveau() + 2) % 3][0]; direSon(); sons.jouer("pop", 0.6); $("#son").blur(); };

// ---- Commandes. Les touches sont lues par leur place : ZQSD sur AZERTY, WASD sur QWERTY.
const touches = new Set(), vue = { lacet: 0, tangage: 0.3, recul: 4.2, libre: 0 };
addEventListener("keydown", (e) => { if (ecran !== "jeu" || e.ctrlKey || e.metaKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; touches.add(e.code); if (e.code === "KeyE") bascule(); if (e.code === "KeyF") utiliser(); if (e.code === "Space") faireGeste(touches.has("ShiftLeft") ? SALTO : SAUT); const g = { Digit1: 1, Digit2: 2, Digit3: PING, Digit4: SEL, Digit5: SALTO }[e.code]; if (g) faireGeste(g);
  // Un mot que seuls les anciens connaissent.
  mot = (mot + (e.key.length === 1 ? e.key.toLowerCase() : "")).slice(-9); if (mot === "espigoule") { mot = ""; sons.jouer("groin", 0.8); for (const [i, q] of equipe.l.entries()) setTimeout(() => { if (q.c.groupe.visible) bulle("Espigoule.", () => { const v = q.c.tete(new T.Vector3()); return v.set(v.x, v.y + 0.62, v.z); }, 2.6, q.cle); }, i * 260); } });
let mot = "";
addEventListener("keyup", (e) => touches.delete(e.code)); addEventListener("blur", () => { touches.clear(); lacher(); });
const manche = $("#manche"), doigt = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, regard = { id: null, x: 0, y: 0 };
const lacher = () => { doigt.id = null; doigt.x = doigt.y = 0; manche.hidden = true; regard.id = null; };
toile.addEventListener("pointerdown", (e) => {
  if (ecran !== "jeu") return; sons.ouvrir(); try { toile.setPointerCapture(e.pointerId); } catch {}
  if (e.pointerType !== "mouse" && e.clientX < innerWidth * 0.5 && doigt.id === null) { Object.assign(doigt, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }); manche.hidden = false; manche.style.left = `${e.clientX}px`; manche.style.top = `${e.clientY}px`; manche.firstChild.style.transform = ""; }
  else if (regard.id === null) Object.assign(regard, { id: e.pointerId, x: e.clientX, y: e.clientY });
});
toile.addEventListener("pointermove", (e) => {
  if (e.pointerId === doigt.id) { let x = (e.clientX - doigt.x0) / 48, y = (e.clientY - doigt.y0) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } doigt.x = x; doigt.y = y; manche.firstChild.style.transform = `translate(${x * 48}px, ${y * 48}px)`; }
  else if (e.pointerId === regard.id) { const k = e.pointerType === "mouse" ? 0.0052 : 0.0075; vue.lacet = angle(vue.lacet - (e.clientX - regard.x) * k); vue.tangage = Math.max(-0.12, Math.min(1.15, vue.tangage + (e.clientY - regard.y) * k * 0.8)); regard.x = e.clientX; regard.y = e.clientY; vue.libre = 1.6; }
});
for (const n of ["pointerup", "pointercancel"]) toile.addEventListener(n, (e) => { if (e.pointerId === doigt.id) { doigt.id = null; doigt.x = doigt.y = 0; manche.hidden = true; } if (e.pointerId === regard.id) regard.id = null; });
toile.addEventListener("wheel", (e) => { e.preventDefault(); vue.recul = Math.max(2.4, Math.min(6.5, vue.recul + e.deltaY * 0.004)); }, { passive: false });

// ---- Boucle
const cible = new T.Vector3(), place = new T.Vector3(), tete = new T.Vector3(), lisse = { x: 0, z: 0, r: 0 }, but = new T.Vector3(0, 1.2, 0);
let phaseVue = "", vuBourse = 0, avant = performance.now(), temps = 0, pas = 0, compte = 0, mesure = 0, ips = 0, lentes = 0, bouge = 0;

function deplacer(dt) {
  let x = doigt.x, y = doigt.y; const t = (...c) => c.some((k) => touches.has(k));
  if (t("KeyD", "ArrowRight")) x += 1; if (t("KeyA", "ArrowLeft")) x -= 1; if (t("KeyS", "ArrowDown")) y += 1; if (t("KeyW", "ArrowUp")) y -= 1;
  let l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; l = 1; }
  if (moi.s >= 0) { if (l > 0.6) { bouge += dt; if (bouge > 0.25 && !blackjack.enMain) { bouge = 0; seLever(); } } else bouge = 0; vitesse = 0; return; }
  const max = l < 0.12 ? 0 : (touches.has("ShiftLeft") || touches.has("ShiftRight") || (doigt.id !== null && l > 0.92) ? COURSE : PAS) * (doigt.id !== null ? Math.max(0.45, l) : 1);
  vitesse = amortir(vitesse, max, max > vitesse ? 9 : 14, dt); if (max === 0 && vitesse < 0.05) vitesse = 0;
  if (l > 0.12) {
    const cap = Math.atan2(x * Math.cos(vue.lacet) + y * Math.sin(vue.lacet), y * Math.cos(vue.lacet) - x * Math.sin(vue.lacet));
    moi.r = angle(moi.r + angle(cap - moi.r) * (1 - Math.exp(-11 * dt)));
    // La caméra se replace doucement derrière quand on tourne, sauf si on vient de la régler ou si on marche vers elle.
    const e = angle(moi.r + Math.PI - vue.lacet); if (vue.libre <= 0 && Math.abs(e) < 2.1) vue.lacet = angle(vue.lacet + e * dt * 0.9);
    if (!$("#aide").classList.contains("vu") && (bouge += dt) > 1.6) { $("#aide").classList.add("vu"); bouge = 0; }
  }
  if (vitesse > 0) { const a = moi.x, b = moi.z; moi.x += Math.sin(moi.r) * vitesse * dt; moi.z += Math.cos(moi.r) * vitesse * dt; decor.contenir(moi, 0.28); const reel = Math.hypot(moi.x - a, moi.z - b) / dt; pas += reel * dt; corps.marcher(Math.min(vitesse, reel + 0.4)); if (pas > 0.95) { pas = 0; jouer(`pas${1 + Math.floor(Math.random() * 4)}`, 0.22); } } else corps.marcher(0);
}
// assis : false, ou la hauteur ajoutée par le siège.
function placerCorps(c, x, z, r, assis, dt, direct) { const g = c.groupe, y = assis || 0, k = direct ? 60 : 12; g.position.set(assis !== false ? amortir(g.position.x, x, 9, dt) : amortir(g.position.x, x, k, dt), amortir(g.position.y, y, 9, dt), assis !== false ? amortir(g.position.z, z, 9, dt) : amortir(g.position.z, z, k, dt)); g.rotation.y += angle(r - g.rotation.y) * (1 - Math.exp(-(assis !== false ? 9 : 25) * dt)); }
function etiquette(el, x, y, z, montre, loin = 26) { tete.set(x, y, z); const d = tete.distanceTo(cam.position); tete.project(cam); const vu = montre && tete.z < 1 && d < loin && (loin === 26 || Math.abs(tete.x) < 1.05); el.style.visibility = vu ? "visible" : "hidden"; const m = loin < 26 ? Math.min(el.offsetWidth * 0.55 + 6, innerWidth / 2) : 0;      // une bulle reste entière à l'écran
  if (vu) el.style.transform = `translate(${Math.max(m, Math.min(innerWidth - m, ((tete.x + 1) / 2) * innerWidth))}px, ${((1 - tete.y) / 2) * innerHeight}px) translate(-50%, -100%) scale(${Math.max(0.7, Math.min(1.1, 7 / d)).toFixed(3)})`; }

let serre = 1, decale = 0;
function camera(dt, direct) {
  if (ecran !== "jeu") {
    const etroit = cam.aspect < 0.8; cible.set(VITRINE.x + (etroit ? 0 : 0.95), etroit ? 0.35 : 0.98, VITRINE.z); place.set(cible.x + Math.sin(temps * 0.12) * 0.25, etroit ? 1.45 : 1.5, VITRINE.z + (etroit ? 5 : 4.1));
  } else {
    const g = corps.groupe.position, s = decor.sieges[moi.s], etroit = cam.aspect < 0.8; let large = etroit ? 68 : 55;
    if (s?.table === "roulette") {
      // À la roulette : au-dessus du tapis pour miser, au-dessus du cylindre quand la bille tourne. Sur téléphone, le cylindre seul.
      const R = decor.roulette, k = angle(vue.lacet - s.ry - Math.PI) * 0.6, pres = roulette.zoom || etroit, cx = R.x + (pres ? -1.52 : 0.05), h = pres ? (etroit ? 2.75 : 2.25) : 2.35, r = pres ? (etroit ? 1.35 : 1.55) : 2.1; cible.set(cx, 0.95, R.z + (pres ? -0.02 : 0.1)); place.set(cx + Math.sin(k) * r, 0.95 + h, cible.z + Math.cos(k) * r); large = etroit ? 58 : 50;
    } else if (s?.tapis) {
      // Au blackjack : au-dessus de sa place, la table entière et le croupier dans le champ.
      const B = decor.blackjack[s.tapis - 1], k = s.angle * 0.45 + angle(vue.lacet - s.ry - Math.PI) * 0.5, r = etroit ? 2.15 : 2.35; cible.set(B.x + Math.sin(s.angle) * 0.35, 0.95, B.z + (etroit ? 0.9 : 0.62)); place.set(B.x + Math.sin(k) * r * 1.05, etroit ? 3.9 : 2.9, B.z + 0.75 + Math.cos(k) * r); large = etroit ? 62 : 56;
    } else if (s?.machine) {
      // Aux machines : par-dessus l'épaule, les rouleaux bien en face.
      const fx = Math.sin(s.mr), fz = Math.cos(s.mr), t = Math.max(-0.5, Math.min(0.5, angle(vue.lacet - s.mr))) + 0.26, r = etroit ? 2.5 : 1.85; cible.set(s.mx, 1.36, s.mz); place.set(s.mx + (fx * Math.cos(t) + fz * Math.sin(t)) * r, 1.75, s.mz + (fz * Math.cos(t) - fx * Math.sin(t)) * r); large = etroit ? 60 : 50;
    } else if (s?.genre === "ecran") {
      // Au cinéma : derrière et au-dessus du fauteuil, face à l'écran. On peut tourner la tête.
      const e = decor.ecran, tourne = angle(vue.lacet - s.ry - Math.PI), dx = -Math.sin(s.ry), dz = -Math.cos(s.ry); place.set(g.x + dx * 1.6, 2.4, g.z + dz * 1.6);
      const ex = e.x - place.x, ez = e.z - place.z, co = Math.cos(tourne), si = Math.sin(tourne); cible.set(place.x + ex * co + ez * si, e.y - 0.35 - (vue.tangage - 0.3) * 6, place.z + ez * co - ex * si); if (etroit) large = 96;
    } else if (s?.genre === "trone") {
      // Sur le trône : la caméra reste dans la cabine, bien en face. Il faut assumer.
      const fx = Math.sin(s.ry), fz = Math.cos(s.ry), t = Math.max(-0.5, Math.min(0.5, angle(vue.lacet - s.ry - Math.PI))); place.set(g.x + fx * 1.72 - fz * t, 1.5 + (vue.tangage - 0.3) * 0.5, g.z + fz * 1.72 + fx * t); cible.set(g.x, 0.98, g.z); large = etroit ? 74 : 62;
    } else if (s?.genre === "salon") {
      // Au fumoir : la caméra tourne autour de la table basse, on voit tout le monde.
      const r = (etroit ? 4.4 : 3.5) * Math.cos(vue.tangage), dx = Math.sin(vue.lacet), dz = Math.cos(vue.lacet), y = 0.8 + Math.max(0.35, Math.sin(vue.tangage) * 3.5 + 0.35); let k = 0; cible.set(s.cx, 0.85, s.cz);
      while (k < 16 && decor.libre(s.cx + dx * r * (k + 1) / 16, y, s.cz + dz * r * (k + 1) / 16)) k++; const f = Math.max(0.3, k / 16); serre = direct ? f : amortir(serre, f, f < serre ? 14 : 4, dt); place.set(s.cx + dx * r * serre, Math.min(y + (1 - serre) * 0.6, 2.9), s.cz + dz * r * serre);
    } else {
      const assis = !!s, r = assis ? 2.7 : vue.recul * (etroit ? 1.15 : 1), ct = Math.cos(vue.tangage), sx = Math.sin(vue.lacet), sz = Math.cos(vue.lacet);
      // Assis, on regarde le milieu de la table par-dessus son personnage.
      cible.set(g.x - (assis ? sx * 1.5 : 0), assis ? 1.0 : 1.45, g.z - (assis ? sz * 1.5 : 0)); place.set(g.x + sx * ct * r * (assis ? 0.55 : 1), Math.max(0.35, cible.y + Math.sin(vue.tangage) * r + (assis ? 0.55 : 0.25)), g.z + sz * ct * r * (assis ? 0.55 : 1));
      if (!assis) {
        // La caméra recule tant qu'elle a de la place : paroi, voûte ou galerie la rapprochent du personnage.
        let k = 0; const n = 20, y0 = 1.5; while (k < n && decor.libre(g.x + (place.x - g.x) * (k + 1) / n, y0 + (place.y - y0) * (k + 1) / n, g.z + (place.z - g.z) * (k + 1) / n)) k++;
        const f = Math.max(0.36, k / n); serre = direct ? f : amortir(serre, f, f < serre ? 14 : 4, dt); place.set(g.x + (place.x - g.x) * serre, y0 + (place.y - y0) * serre + (1 - serre) * 0.5, g.z + (place.z - g.z) * serre);
      }
    }
    ouvrir(large);
  }
  // Le panneau de mise couvre le bas de l'écran : on remonte l'image d'autant.
  const p = aTable() ? (document.querySelector(".table:not([hidden])")?.offsetHeight || 0) / innerHeight : 0; decale = direct ? p : amortir(decale, p, 6, dt); if (decale > 0.002) cam.setViewOffset(innerWidth, innerHeight, 0, decale * innerHeight / 2, innerWidth, innerHeight); else if (cam.view?.enabled) cam.clearViewOffset();
  const v = direct ? 1e6 : ecran === "jeu" ? 10 : 5; for (const a of ["x", "y", "z"]) { cam.position[a] = amortir(cam.position[a], place[a], v, dt); but[a] = amortir(but[a], cible[a], v * 1.3, dt); } cam.lookAt(but); if (verres.length > 2) cam.rotateZ(Math.sin(temps * 1.3) * 0.055 * Math.min(1, Math.max(0, (90 - temps + verres[0]) / 10))); if (verres.length && temps - verres[0] > 90) verres.shift();
}

// Si l'appareil peine, on baisse d'un cran (finesse, puis ombres). S'il tient 15 s, on remonte d'un cran ; un cran qui a fait ramer n'est plus retenté avant deux minutes, puis quatre, puis huit…
const CRANS = [[finesse, true], [Math.min(finesse, Math.max(1, finesse - 0.35)), true], [Math.min(finesse, 1), true], [Math.min(finesse, 1), false], [0.7, false]].filter(([f, o], i, l) => !i || f !== l[i - 1][0] || o !== l[i - 1][1]);
let cran = 0, aisees = 0; const interdit = CRANS.map(() => 0), echecs = CRANS.map(() => 0);
function adapter() {
  if (ecran !== "jeu" || document.hidden || !document.hasFocus()) { lentes = aisees = 0; return; }
  lentes = ips < 38 ? lentes + 1 : 0; aisees = ips > 52 ? aisees + 1 : 0; let c = cran;
  if (lentes >= 3 && cran < CRANS.length - 1) { interdit[cran] = performance.now() + 120000 * 2 ** echecs[cran]++; c++; } else if (aisees >= 15 && cran && performance.now() > interdit[cran - 1]) c--;
  if (c === cran) return; cran = c; lentes = aisees = 0; decor.soleil.castShadow = CRANS[c][1]; if (finesse !== CRANS[c][0]) { finesse = CRANS[c][0]; tailler(); }
}

// Cartel : ce qu'on lit en s'approchant d'un trophée, et le lien vers le vrai rapport dans la salle du grand écran.
const cartel = $("#cartel"); let lu = null;
function lire(ou) {
  const e = moi.s < 0 ? decor.expo(moi.x, moi.z) : null, t = e ? e.titre + e.texte : null; if (t !== lu) { lu = t; cartel.hidden = !e; if (e) { cartel.children[0].textContent = e.titre; cartel.children[1].textContent = e.texte; } }
  sons.fond("feu", ou.p === 4 ? 0.34 / (1 + Math.hypot(moi.x - decor.fumoir.x, moi.z - decor.fumoir.z) * 0.18) : 0);
  // La musique vient des platines : franche dans la salle de jeu, étouffée depuis les autres.
  const d = Math.hypot(moi.x, moi.z + 11); musique.regler(ou.p === 0 ? 0.5 / (1 + d * 0.035) : ou.p === 4 ? 0.05 : ou.p === 1 ? 0.07 : 0.13, ou.p === 0 && ou.g < 0 ? 16000 : 520);
  const cache = ou.p !== 1 || ou.g >= 0; if ($("#rapport").hidden !== cache) $("#rapport").hidden = cache;
  decor.sieges.forEach((s, i) => { if (s.genre === "trone") decor.toilettes.occuper(i, !libre(i) || moi.s === i); });
}

function tour(maintenant) {
  requestAnimationFrame(tour); const dt = Math.min(0.05, (maintenant - avant) / 1000) || 0.001; avant = maintenant; temps += dt; vue.libre -= dt;
  compte++; if (maintenant - mesure > 1000) { ips = Math.round((compte * 1000) / (maintenant - mesure)); compte = 0; mesure = maintenant; adapter(); const n = autres.size + 1; $("#mesures").textContent = `${n} joueur${n > 1 ? "s" : ""} · ${ips} images/s${reseau && !reseau.relie ? " · hors ligne" : ""}`; }
  const lui = ecran === "jeu" && corps ? corps.groupe.position : VITRINE, ou = decor.suivre(lui.x, lui.z, dt, temps < 0.5); decor.tour(temps, dt, J);
  const enSalle = ecran === "jeu" && ou.p === 0; roulette.image(enSalle && Math.hypot(lui.x - decor.roulette.x, lui.z - decor.roulette.z) < 11); blackjack.image(lui.x, lui.z, enSalle, dt); machines.image(temps, dt); musique.tour(); sons.oreille.x = lui.x; sons.oreille.z = lui.z;
  { const ph = roulette.phase(); if (ph !== phaseVue) { const t = banque.etat?.tour; if (enSalle && phaseVue && t && (ph === "bille" || ph === "resultat")) evenement(ph, t); if (ph === "bille" && !roulette.assis) equipe.geste("phaco", "PickUp"); phaseVue = ph; } }
  if (statue) statue.visible = decor.visible(decor.statue.x, decor.statue.z);
  equipe.tour(dt, temps, ecran === "jeu" ? moi : null, aTable()); if (maintenant - vuBourse > 150) { vuBourse = maintenant; if (ecran === "jeu") afficherBourse(); }
  if (corps && ecran === "jeu") {
    deplacer(dt); chercherSiege(); lire(ou); const s = decor.sieges[moi.s]; placerCorps(corps, s ? s.x : moi.x, s ? s.z : moi.z, moi.r, s ? s.h : false, dt, true); corps.tour(dt);
    for (const [i, a] of autres) {
      if (!reseau?.position(i, lisse)) continue; const v = Math.hypot(lisse.x - a.x, lisse.z - a.z) / dt; a.v = amortir(a.v, v, 12, dt); a.x = lisse.x; a.z = lisse.z; const q = decor.sieges[a.e.s], c = a.corps; if (!c) continue;
      if (!q) { c.marcher(a.v); a.pas += v * dt; if (a.pas > 0.95) { a.pas = 0; jouer(`pas${1 + Math.floor(Math.random() * 4)}`, 0.2 / (1 + Math.hypot(a.x - moi.x, a.z - moi.z) ** 2 * 0.25)); } }
      placerCorps(c, q ? q.x : lisse.x, q ? q.z : lisse.z, q ? q.ry : lisse.r, q ? q.h : false, dt, true); c.tour(dt); c.groupe.visible = decor.visible(a.x, a.z);
    }
  } else if (corps) { corps.groupe.rotation.y = Math.sin(temps * 0.5) * 0.45 + 0.1; corps.tour(dt); }
  const p = ecran === "jeu" && corps ? corps.groupe.position : cible; decor.soleil.position.set(p.x + 5, 10, p.z - 3.5); decor.soleil.target.position.set(p.x, 0, p.z);
  if (corps && ecran === "jeu") corps.groupe.visible = !decor.sieges[moi.s]?.machine;      // devant une machine, on joue à la première personne
  camera(dt); cam.updateMatrixWorld(); for (const a of autres.values()) if (a.corps) { const g = a.corps.groupe.position; etiquette(a.nom, g.x, g.y + 2.05, g.z, a.corps.groupe.visible); }
  for (let i = bulles.length - 1; i >= 0; i--) { const b = bulles[i]; if (temps > b.fin) { b.el.remove(); bulles.splice(i, 1); continue; } const p = b.ou(); etiquette(b.el, p.x, p.y, p.z, decor.visible(p.x, p.z), 15); b.el.style.opacity = Math.min(1, (b.fin - temps) * 4); }
  rendu.render(scene, cam);
}

montrerChoix();
try { await habiller(); camera(0.1, true); document.body.dataset.ecran = ecran = "choix"; } catch (e) { console.error(e); document.body.dataset.ecran = "choix"; $("#nom-perso").textContent = "Les personnages n'ont pas chargé. Recharge la page."; }
requestAnimationFrame(tour);
// Prises pour les tests automatiques.
if (new URLSearchParams(location.search).has("test")) window.saline = { moi, autres, vue, cam, decor, rendu, corps: () => corps, reseau: () => reseau, sAsseoir, seLever, banque, roulette, blackjack, machines, equipe, sons, musique, utiliser, agir, faireGeste, temps: () => temps };
