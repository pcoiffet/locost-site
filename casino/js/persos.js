// La troupe : 12 joueurs et un croupier, tous sur le même squelette, donc un seul fichier d'animations.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

export const PERSOS = [
  ["vache", "La vache"], ["carlin", "Le carlin"], ["dandy", "La dandy"], ["cowboy", "Le cow-boy"], ["pirate", "Le pirate"], ["kimono", "La joueuse en kimono"],
  ["chef", "Le chef"], ["zombie", "Le zombie"], ["costard", "Le costard"], ["viking", "Le viking"], ["gobeline", "La gobeline"], ["elfe", "L'elfe"],
];
export const TEINTS = ["#f3cdb0", "#e2aa82", "#b97a52", "#7d4b31", "#4f3024", "#7fa65a", "#8f7fc4"];
export const TEINT_DEPART = { zombie: 5, gobeline: 5, dandy: 0, cowboy: 1, pirate: 3, kimono: 0, chef: 4, costard: 1, viking: 0, elfe: 2, croupier: 1 };
export const SANS_TEINT = new Set(["vache", "carlin"]);
const ECHELLE = 0.0058;          // unités du modèle -> mètres (le corps fait environ 1,65 m)
const V = "?v=1", fichiers = {};
// Tache sombre sous les pieds : garde les personnages au sol même quand les ombres sont coupées.
const tache = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return { geo: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat: new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }) }; })();
const charger = (n) => fichiers[n] ??= new GLTFLoader().loadAsync(`/casino/modeles/${n}.glb${V}`);

function teindre(geo, teint) {
  const base = geo.attributes.color, t = geo.attributes._teint, c = new T.Color(TEINTS[teint]), l = c.getHSL({}).l, yeux = new T.Color(l > 0.12 ? "#1c100d" : "#fff6e6");
  const g = geo.clone(), col = base.clone(), w = (i, q) => col.setXYZ(i, q.r, q.g, q.b);
  for (let i = 0; i < t.count; i++) { const k = t.getX(i); if (k === 1) w(i, c); else if (k === 2) w(i, yeux); }
  g.setAttribute("color", col); return g;
}

// Crée un personnage animé. `geste` joue une animation une fois, `etat` règle la boucle de fond (debout, marche, assis).
export async function creerPerso(nom, teint) {
  const [modele, gestes] = await Promise.all([charger(nom), charger("gestes")]);
  const groupe = new T.Group(), corps = clone(modele.scene); corps.scale.multiplyScalar(ECHELLE); groupe.add(corps);
  const sol = new T.Mesh(tache.geo, tache.mat); sol.position.y = 0.03; groupe.add(sol);
  let peau; corps.traverse((o) => { if (o.isSkinnedMesh) peau = o; });
  peau.castShadow = true; peau.frustumCulled = false; peau.material = peau.material.clone(); peau.material.roughness = 0.75;
  if (!SANS_TEINT.has(nom)) peau.geometry = teindre(peau.geometry, teint ?? TEINT_DEPART[nom] ?? 0);
  const mixer = new T.AnimationMixer(corps), act = {};
  for (const c of gestes.animations) act[c.name] = mixer.clipAction(c);
  for (const n of ["SitDown", "StandUp", "Victory", "Defeat", "PickUp", "Punch"]) { act[n].setLoop(T.LoopOnce); act[n].clampWhenFinished = true; }
  let courant = act.Idle, assis = false, marche = 0, gesteFin = 0, temps = 0; courant.play(); mixer.update(Math.random() * 3);
  const vers = (a, fondu = 0.18, depart = 0) => { if (a === courant) return; a.reset(); a.time = depart; a.play(); a.crossFadeFrom(courant, fondu, false); courant = a; };
  const fond = () => (assis ? act.SitDown : marche > 0.25 ? act.Walk : act.Idle);
  return {
    groupe, nom,
    get assis() { return assis; },
    marcher(vitesse) { marche = vitesse; act.Walk.timeScale = Math.max(0.7, vitesse / 1.9); if (temps >= gesteFin || (vitesse > 0.25 && !assis)) { gesteFin = 0; vers(fond(), 0.18, assis ? 0.94 : 0); } },
    asseoir(oui, direct = false) { if (oui === assis) return; assis = oui; sol.visible = !oui; gesteFin = 0; if (oui) vers(act.SitDown, direct ? 0 : 0.2, direct ? 0.94 : 0); else { vers(act.StandUp, 0.12); gesteFin = temps + 0.7; } },
    // Assis, on ne joue pas les gestes : ils mettraient le personnage debout sur son tabouret.
    geste(n) { if (assis || !act[n]) return false; vers(act[n], 0.15); gesteFin = temps + act[n].getClip().duration; return true; },
    tour(dt) { temps += dt; if (gesteFin && temps >= gesteFin) { gesteFin = 0; vers(fond(), 0.25); } mixer.update(dt); },
    detruire() { mixer.stopAllAction(); groupe.removeFromParent(); peau.material.dispose(); peau.skeleton.dispose(); if (!SANS_TEINT.has(nom)) peau.geometry.dispose(); },
  };
}
