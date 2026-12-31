// La troupe : 12 joueurs et un croupier, tous sur le même squelette, donc un seul fichier d'animations.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { TETES, COIFFES, noeud } from "casino/tetes";

export const PERSOS = [
  ["vache", "La vache"], ["carlin", "Le carlin"], ["dandy", "La dandy"], ["cowboy", "Le cow-boy"], ["pirate", "Le pirate"], ["kimono", "La joueuse en kimono"],
  ["chef", "Le chef"], ["zombie", "Le zombie"], ["costard", "Le costard"], ["viking", "Le viking"], ["gobeline", "La gobeline"], ["elfe", "L'elfe"],
];
export const TEINTS = ["#f3cdb0", "#e2aa82", "#b97a52", "#7d4b31", "#4f3024", "#7fa65a", "#8f7fc4"];
export const TEINT_DEPART = { zombie: 5, gobeline: 5, dandy: 0, cowboy: 1, pirate: 3, kimono: 0, chef: 4, costard: 1, viking: 0, elfe: 2, croupier: 1 };
export const SANS_TEINT = new Set(["vache", "carlin"]);
const COURONNE = { elfe: 0.7, dandy: 0.6, pirate: 0.6, viking: 0.42, cowboy: 0.4, costard: 0.36, kimono: 0.31, gobeline: 0.31, chef: 0.32, zombie: 0.25 };      // hauteur de la couronne selon la coiffure ou le chapeau
const ECHELLE = 0.0058;          // unités du modèle -> mètres (le corps fait environ 1,65 m)
const V = "?v=2", fichiers = {};
// Tache sombre sous les pieds : garde les personnages au sol même quand les ombres sont coupées.
const tache = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return { geo: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat: new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }) }; })();
const charger = (n) => fichiers[n] ??= new GLTFLoader().loadAsync(`/casino/modeles/${n}.glb${V}`);

function teindre(geo, teint) {
  const base = geo.attributes.color, t = geo.attributes._teint, c = new T.Color(TEINTS[teint] || teint), l = c.getHSL({}).l, yeux = new T.Color(l > 0.12 ? "#1c100d" : "#fff6e6");
  const g = geo.clone(), col = base.clone(), w = (i, q) => col.setXYZ(i, q.r, q.g, q.b);
  for (let i = 0; i < t.count; i++) { const k = t.getX(i); if (k === 1) w(i, c); else if (k === 2) w(i, yeux); }
  g.setAttribute("color", col); return g;
}

// Retire la tête d'origine, pour en poser une sur mesure : on enlève les triangles que l'os de la tête commande.
function decapiter(peau) {
  const g = peau.geometry.clone(), os = new Set(peau.skeleton.bones.flatMap((b, i) => (/^Head/.test(b.name) ? [i] : []))), si = g.attributes.skinIndex, sw = g.attributes.skinWeight, ix = g.index, l = [];
  const tete = (v) => { let k = 0; for (let j = 0; j < 4; j++) if (os.has(si.getComponent(v, j))) k += sw.getComponent(v, j); return k > 0.5; };
  for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!t.some(tete)) l.push(...t); } g.setIndex(l); peau.geometry = g;
}

// Crée un personnage animé. `geste` joue une animation une fois, `etat` règle la boucle de fond (debout, marche, assis).
export async function creerPerso(nom, teint, { tete, coiffe } = {}) {
  const [modele, gestes] = await Promise.all([charger(nom), charger("gestes")]);
  const groupe = new T.Group(), corps = clone(modele.scene); corps.scale.multiplyScalar(ECHELLE); groupe.add(corps);
  const sol = new T.Mesh(tache.geo, tache.mat); sol.position.y = 0.03; groupe.add(sol);
  let peau; corps.traverse((o) => { if (o.isSkinnedMesh) peau = o; });
  peau.castShadow = true; peau.frustumCulled = false; peau.material = peau.material.clone(); peau.material.roughness = 0.75;
  if (!SANS_TEINT.has(nom)) peau.geometry = teindre(peau.geometry, teint ?? TEINT_DEPART[nom] ?? 0);
  // Un objet accroché à un os suit toutes les animations. Il est orienté comme le personnage, quelle que soit l'orientation de l'os.
  // Le repère de chaque os est relevé une fois : la tête en pose neutre, le poing au repos.
  const reperes = {}, relever = (os) => { const b = corps.getObjectByName(os); groupe.updateMatrixWorld(true); reperes[os] = { b, m: b.matrixWorld.clone().invert().multiply(groupe.matrixWorld), p: groupe.worldToLocal(b.getWorldPosition(new T.Vector3())) }; };
  const accrocher = (os, o, x = 0, y = 0, z = 0) => { const { b, m, p } = reperes[os]; o.applyMatrix4(new T.Matrix4().multiplyMatrices(m, new T.Matrix4().makeTranslation(p.x + x, p.y + y, p.z + z))); b.add(o); return o; }; relever("Head");
  let chapeau = null, tenu = null; if (tete) { decapiter(peau); const o = TETES[tete](); o.scale.setScalar(1.2); accrocher("Head", o, 0, 0.23, 0.01); if (tete !== "taupe") { relever("Neck"); accrocher("Neck", noeud("#c01f35"), 0, -0.02, 0.15); } } else if (coiffe) accrocher("Head", COIFFES[coiffe](), 0, 0.2, 0);
  const mixer = new T.AnimationMixer(corps), act = {};
  for (const c of gestes.animations) act[c.name] = mixer.clipAction(c);
  for (const n of ["SitDown", "StandUp", "Victory", "Defeat", "PickUp", "Punch", "RecieveHit", "Shoot_OneHanded"]) { act[n].setLoop(T.LoopOnce); act[n].clampWhenFinished = true; }
  let courant = act.Idle, assis = false, marche = 0, gesteFin = 0, temps = 0, elan = 0, vrille = 0; courant.play(); mixer.update(Math.random() * 3); relever("FistR");
  const vers = (a, fondu = 0.18, depart = 0) => { if (a === courant) return; a.reset(); a.time = depart; a.play(); a.crossFadeFrom(courant, fondu, false); courant = a; };
  const fond = () => (assis ? act.SitDown : marche > 0.25 ? act.Walk : act.Idle);
  return {
    groupe, nom,
    get assis() { return assis; },
    marcher(vitesse) { marche = vitesse; act.Walk.timeScale = Math.max(0.7, vitesse / 1.9); if (temps >= gesteFin || (vitesse > 0.25 && !assis)) { gesteFin = 0; vers(fond(), 0.18, assis ? 0.94 : 0); } },
    asseoir(oui, direct = false) { if (oui === assis) return; assis = oui; sol.visible = !oui; gesteFin = 0; if (oui) vers(act.SitDown, direct ? 0 : 0.2, direct ? 0.94 : 0); else { vers(act.StandUp, 0.12); gesteFin = temps + 0.7; } },
    // Assis, on ne joue pas les gestes : ils mettraient le personnage debout sur son tabouret.
    geste(n) { if (assis || !act[n]) return false; vers(act[n], 0.15); gesteFin = temps + act[n].getClip().duration; return true; },
    // Saut et salto : pas d'animation dans la troupe, le corps entier part en l'air.
    sauter(tour) { if (assis || elan > 0) return false; elan = 1; vrille = tour ? 1 : 0; return true; },
    coiffer(oui) { if (!!chapeau === !!oui) return; chapeau?.removeFromParent(); chapeau = oui ? accrocher("Head", COIFFES.couronne(), 0, COURONNE[nom] || 0.2, 0) : null; },
    tenir(o) { tenu?.removeFromParent(); tenu = o ? accrocher("FistR", o, 0, -0.03, 0.09) : null; },
    // La tête, en coordonnées du monde : pour les bulles et les regards.
    tete(v) { const b = corps.getObjectByName("Head"); return b.getWorldPosition(v); },
    tour(dt) { temps += dt; if (elan > 0) { elan = Math.max(0, elan - dt / (vrille ? 0.85 : 0.55)); const k = 1 - elan, h = Math.sin(k * Math.PI) * (vrille ? 1.05 : 0.6), a = vrille ? -Math.PI * 2 * (k * k * (3 - 2 * k)) : 0; corps.rotation.x = a; corps.position.set(0, h + 0.75 * (1 - Math.cos(a)), -0.75 * Math.sin(a)); if (!elan) { corps.rotation.x = 0; corps.position.set(0, 0, 0); } } if (gesteFin && temps >= gesteFin) { gesteFin = 0; vers(fond(), 0.25); } mixer.update(dt); },
    detruire() { mixer.stopAllAction(); groupe.removeFromParent(); peau.material.dispose(); peau.skeleton.dispose(); if (tete || !SANS_TEINT.has(nom)) peau.geometry.dispose(); },
  };
}
