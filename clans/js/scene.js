// La scène du jeu des clans : clairière la nuit, feu de camp, joueurs assis en cercle, vue à la première personne.
// Modèles KayKit (CC0). Cette page ne connaît rien aux règles : jeu.js lui dit qui est assis où et quoi montrer.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloner } from "three/addons/utils/SkeletonUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { creerCorbeaux } from "clans/corbeaux";
import { creerRodeur } from "clans/rodeur";
import { creerDecor } from "clans/decor";
import { creerCloche } from "clans/cloche";

export const PERSOS = ["skeleton_mage", "knight", "mage", "skeleton_warrior", "rogue_hooded", "barbarian", "skeleton_rogue", "rogue", "skeleton_minion"];
// Reflets de costume : assez discrets pour rester dans le noir, assez nets pour distinguer deux persos identiques.
export const TEINTES = ["#ffffff", "#7f9fd8", "#d8705f", "#8fae72"];

const M = "/clans/modeles/";
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
// Rapproche a de b à une vitesse indépendante du nombre d'images par seconde.
const vers = (a, b, v, dt) => lerp(a, b, 1 - Math.exp(-v * dt));

function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

const BRUIT = `
float hb(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float nb(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(hb(i),hb(i+vec3(1,0,0)),f.x),mix(hb(i+vec3(0,1,0)),hb(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hb(i+vec3(0,0,1)),hb(i+vec3(1,0,1)),f.x),mix(hb(i+vec3(0,1,1)),hb(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

export async function creerScene(conteneur, progres = () => {}) {
  const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mobile = matchMedia("(pointer: coarse)").matches;
  const R = hasard(41);

  const rendu = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: "high-performance" });
  let densite = Math.min(devicePixelRatio, mobile ? 1.5 : 1.75);
  rendu.setPixelRatio(densite);
  rendu.shadowMap.enabled = true;
  rendu.shadowMap.type = THREE.PCFShadowMap;
  rendu.toneMapping = THREE.ACESFilmicToneMapping;
  rendu.toneMappingExposure = 1.05;
  conteneur.append(rendu.domElement);

  const scene = new THREE.Scene();
  const NUIT = new THREE.Color("#070b12");
  scene.background = NUIT.clone();
  scene.fog = new THREE.FogExp2(NUIT.clone(), 0.052);
  const cam = new THREE.PerspectiveCamera(50, 1, 0.08, 140);

  // ---------- Lumières ----------
  const ciel = new THREE.HemisphereLight("#4a6a9c", "#140d09", 0.55);
  scene.add(ciel);
  const lune = new THREE.DirectionalLight("#86a6de", 0.62);
  lune.position.set(-14, 20, -18);
  lune.castShadow = true;
  lune.shadow.mapSize.set(2048, 2048);
  Object.assign(lune.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, far: 60 });
  lune.shadow.bias = -0.002;
  scene.add(lune);
  const feu = new THREE.PointLight("#ff7d2c", 46, 26, 1.75);
  feu.position.set(0, 1.15, 0);
  feu.castShadow = true;
  feu.shadow.mapSize.setScalar(mobile ? 512 : 1024);
  feu.shadow.camera.far = 12;
  feu.shadow.bias = -0.005;
  feu.shadow.radius = 4;
  scene.add(feu);

  // ---------- Ciel : dégradé, étoiles, lune et nuages ----------
  const cielMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { t: { value: 0 }, eclair: { value: 0 }, sang: { value: 0 } },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: BRUIT + `varying vec3 d; uniform float t, eclair, sang;
      void main(){ vec3 v = normalize(d); vec3 L = normalize(vec3(-.42, .5, -1.));
        float h = clamp(v.y, 0., 1.); vec3 c = mix(vec3(.0045,.0075,.013), vec3(.0015,.003,.0075), h);
        float m = dot(v, L); float disque = smoothstep(.99785, .99805, m);
        float n = nb(v * 9. + vec3(t * .012, 0., 0.)) * .6 + nb(v * 21. + vec3(t * .02, 0., 0.)) * .4;
        float nuage = smoothstep(.42, .75, n) * smoothstep(0., .25, h);
        float crat = nb(v * 95.) * .35 + nb(v * 45.) * .3;
        vec3 lune = vec3(.62, .68, .78) * (1.05 - crat);
        vec3 p = floor(v * 190.); float e = step(.9972, hb(p)) * hb(p + 3.) * smoothstep(.1, .4, h);
        c += e * .28 * (1. - nuage);
        c = mix(c, lune, disque);
        c += vec3(.05, .07, .11) * pow(max(m, 0.), 90.) + vec3(.012, .018, .03) * pow(max(m, 0.), 10.);
        c = mix(c, vec3(.012, .016, .024) + vec3(.10, .12, .16) * pow(max(m, 0.), 24.), nuage * .82);
        c += eclair * vec3(.32, .4, .6) * (.35 + n);
        // Quand quelqu'un tombe, la lune et les nuages virent au rouge : les corbeaux s'y découpent en noir.
        float lu = dot(c, vec3(.33)); c = mix(c, vec3(.13, .010, .008) * (.5 + n) + vec3(1.6, .16, .1) * lu, sang);
        gl_FragColor = vec4(c, 1.); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(90, 40, 24), cielMat);
  scene.add(dome);

  // ---------- Sol ----------
  const hauteur = (x, z) => {
    const d = Math.hypot(x, z);
    return (Math.sin(x * 0.9) * Math.cos(z * 0.7) * 0.14 + Math.sin(x * 2.3 + z) * 0.04) * clamp((d - 4.8) / 4, 0, 1) + Math.max(0, d - 13) * 0.075;
  };
  const toileSol = document.createElement("canvas");
  toileSol.width = toileSol.height = 512;
  {
    const c = toileSol.getContext("2d");
    c.fillStyle = "#8a8a8a"; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      const g = 60 + R() * 150;
      c.fillStyle = `rgba(${g},${g * 0.95},${g * 0.85},${0.08 + R() * 0.3})`;
      const l = 1 + R() * R() * 9;
      c.save(); c.translate(R() * 512, R() * 512); c.rotate(R() * TAU); c.fillRect(0, 0, l, 0.7 + R() * 1.6); c.restore();
    }
  }
  const texSol = new THREE.CanvasTexture(toileSol);
  texSol.wrapS = texSol.wrapT = THREE.RepeatWrapping;
  texSol.repeat.set(26, 26);
  texSol.colorSpace = THREE.SRGBColorSpace;
  texSol.anisotropy = 4;
  const geoSol = new THREE.PlaneGeometry(100, 100, 130, 130).rotateX(-Math.PI / 2);
  {
    const p = geoSol.attributes.position, coul = [], terre = new THREE.Color("#4a3525"), mousse = new THREE.Color("#28301f"), cendre = new THREE.Color("#17120f"), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
      p.setY(i, hauteur(x, z) + (R() - 0.5) * 0.05 * clamp(d - 4, 0, 1));
      c.copy(cendre).lerp(terre, clamp((d - 0.8) / 1.4, 0, 1)).lerp(mousse, clamp((d - 4 + (R() - 0.5) * 2) / 4, 0, 1)).multiplyScalar(0.8 + R() * 0.4);
      coul.push(c.r, c.g, c.b);
    }
    geoSol.setAttribute("color", new THREE.Float32BufferAttribute(coul, 3));
    geoSol.computeVertexNormals();
  }
  const sol = new THREE.Mesh(geoSol, new THREE.MeshStandardMaterial({ vertexColors: true, map: texSol, bumpMap: texSol, bumpScale: 1.6, roughness: 1 }));
  sol.receiveShadow = true;
  scene.add(sol);

  // ---------- Chargement ----------
  const chargeur = new GLTFLoader();
  let fait = 0;
  const total = PERSOS.length + 2;
  const charger = async nom => { const g = await chargeur.loadAsync(M + nom + ".glb?v=1"); progres(++fait / total); return g; };
  const [decor, gestes, ...modeles] = await Promise.all(["decor", "gestes", ...PERSOS].map(charger));
  const clips = Object.fromEntries(gestes.animations.map(a => [a.name, a]));
  const piece = nom => decor.scene.getObjectByName(nom);

  // Matière du décor : la palette KayKit est vive, on la salit et on la refroidit.
  let matDecor = null;
  decor.scene.traverse(o => { if (o.isMesh) matDecor = o.material; });
  const assombrir = (mat, force) => {
    mat.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
        { float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = mix(vec3(g), diffuseColor.rgb, .52) * ${force.toFixed(2)}; }`);
    };
    mat.roughness = 0.95;
  };
  assombrir(matDecor, 0.55);

  const poser = (nom, x, z, tour = 0, ech = 1, y = null, penche = 0) => {
    const o = piece(nom).clone();
    o.position.set(x, y ?? hauteur(x, z), z);
    o.rotation.set(penche, tour, penche * 0.6);
    o.scale.setScalar(ech);
    o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
    scene.add(o);
    return o;
  };

  // Arbres morts en instances : une forêt dense pour quelques appels de dessin.
  const troncs = [], arbres = [];
  {
    const esp = ["tree_dead_large", "tree_dead_medium", "tree_dead_small"], lots = { 0: [], 1: [], 2: [] };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let essais = 0;
    while (troncs.length < (mobile ? 95 : 150) && essais++ < 4000) {
      const a = R() * TAU, d = 9 + Math.pow(R(), 1.5) * 27, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (troncs.some(t => Math.hypot(t[0] - x, t[1] - z) < (d < 14 ? 1.9 : 1.4))) continue;
      troncs.push([x, z]);
      const s = 1.15 + R() * 1.25;
      q.setFromEuler(e.set((R() - 0.5) * 0.14, R() * TAU, (R() - 0.5) * 0.14));
      const l = Math.floor(R() * 2.6), m = m4.clone().compose(new THREE.Vector3(x, hauteur(x, z) - 0.1, z), q, new THREE.Vector3(s, s * (1 + R() * 0.45), s));
      arbres.push({ x, y: hauteur(x, z) - 0.1, z, d, s: s * [1.3, 1, 0.7][l], m, lot: l, k: lots[l].length }); lots[l].push(m);
    }
    esp.forEach((nom, i) => {
      let mesh = null;
      piece(nom).traverse(o => { if (o.isMesh) mesh ??= o; });
      const inst = new THREE.InstancedMesh(mesh.geometry, matDecor, lots[i].length);
      lots[i].forEach((m, k) => inst.setMatrixAt(k, m));
      inst.castShadow = inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.name = "foret";
      for (const a of arbres) if (a.lot === i) a.inst = inst;
      scene.add(inst);
    });
  }
  const crypte = poser("crypt", 5.2, -15.5, -0.35, 1.05), cranes = [], tombes = [];
  poser("arch", -7.5, -12.5, 0.5, 1.1);
  [["gravestone", -6.7, -5.4, 0.7], ["grave_A", -8.1, -3.6, 0.9], ["grave_A_destroyed", 7.4, -5.8, -0.6], ["grave_B", 8.4, -2.4, -1.1], ["gravemarker_A", 6.2, -7.2, -0.4], ["gravemarker_B", -5.2, -8.2, 0.3],
    ["gravemarker_A", -8.6, 1.4, 1.6], ["gravestone", 8.2, 2.8, -1.7], ["gravemarker_B", 3.1, -9.3, -0.2], ["coffin", -2.5, -9.6, 0.5], ["post_skull", 5.9, -4.7, -0.9], ["post_skull", -6.4, -1.7, 1.3],
    ["ribcage", -6.3, -6.9, 1], ["skull", 5.4, -6.1, 2], ["bone_A", -5.6, -3.4, 1], ["bone_C", 6.6, -3.1, 2], ["shrine_candles", 0.4, -10.2, 0]]
    .forEach(([n, x, z, t]) => { const o = poser(n, x, z, t, 1, null, (R() - 0.5) * 0.16); if (n === "post_skull") cranes.push(o); else if (/^grave/.test(n)) tombes.push([o, n.startsWith("grave_") ? 0.95 : 0.6]); });
  tombes.push([poser("gravestone", -2.75, -6.5, 0.42, 0.95, null, 0.05), 0.6]);
  [[-10.4, -8.5, 0.5], [-3.9, -11.4, 0.1], [1.9, -12.2, 0], [9.9, -9.1, -0.7]].forEach(([x, z, t], i) => poser(i % 2 ? "fence" : "fence_broken", x, z, t));
  // Lanternes et citrouilles : de petites lueurs qui vacillent, sans ombre.
  const lueurs = [];
  for (const [n, x, z, t, y] of [["lantern_standing", -5.8, -4.2, 0.6, 0.5], ["pumpkin_orange_jackolantern", 6.5, -1.9, -1.2, 0.5], ["post_lantern", -7.7, 3.2, 1.9, 2.1]]) {
    poser(n, x, z, t, 0.9);
    const l = new THREE.PointLight("#ff8b35", 2.6, 5, 2);
    l.position.set(x * 0.95, y + hauteur(x, z), z * 0.95);
    l.userData = { base: 2.6, ph: R() * 9 };
    scene.add(l); lueurs.push(l);
  }

  // Herbes sèches et feuilles mortes.
  {
    const brin = new THREE.BufferGeometry(), v = [];
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU, c = Math.cos(a), s = Math.sin(a), l = 0.03, h = 0.2 + (i % 3) * 0.09;
      v.push(-s * l, 0, c * l, s * l, 0, -c * l, c * h * 0.55, h, s * h * 0.55);
    }
    brin.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); brin.computeVertexNormals();
    const semer = (geo, mat, n, dmin, dmax, place) => {
      const inst = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const a = R() * TAU, d = dmin + Math.pow(R(), 0.75) * (dmax - dmin), x = Math.cos(a) * d, z = Math.sin(a) * d;
        o.position.set(x, hauteur(x, z), z); place(o); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
        inst.setColorAt(i, new THREE.Color().setHSL(0.07 + R() * 0.07, 0.3, 0.09 + R() * 0.1));
      }
      inst.receiveShadow = true; scene.add(inst);
    };
    semer(brin, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), mobile ? 700 : 1700, 5.2, 19, o => { o.rotation.set(0, R() * TAU, 0); o.scale.setScalar(0.7 + R() * 1.3); });
    const feuille = new THREE.CircleGeometry(0.075, 4).scale(1, 0.6, 1);
    semer(feuille, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), mobile ? 260 : 650, 1.5, 14, o => { o.position.y += 0.025; o.rotation.set(-Math.PI / 2 + (R() - 0.5) * 0.7, (R() - 0.5) * 0.7, R() * TAU); o.scale.setScalar(0.7 + R() * 0.9); });
  }

  // ---------- Foyer ----------
  const pierre = new THREE.MeshStandardMaterial({ color: "#3d3a38", roughness: 1, flatShading: true });
  const ecorce = new THREE.MeshStandardMaterial({ color: "#33211a", roughness: 1, flatShading: true });
  const braise = new THREE.MeshStandardMaterial({ color: "#1a0d08", emissive: "#ff4a10", emissiveIntensity: 1.4, roughness: 1, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17 + R() * 0.08), pierre);
    m.position.set(Math.cos(a) * (0.92 + R() * 0.08), 0.07, Math.sin(a) * (0.92 + R() * 0.08));
    m.rotation.set(R() * 3, R() * 3, R() * 3); m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + 0.3, m = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 1.05 + R() * 0.2, 7), i % 2 ? ecorce : braise);
    const pied = new THREE.Vector3(Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62), tete = new THREE.Vector3(-Math.cos(a) * 0.1, 0.62, -Math.sin(a) * 0.1);
    m.position.copy(pied).add(tete).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tete.sub(pied).normalize());
    scene.add(m);
  }
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, d = R() * 0.55, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05 + R() * 0.05), braise);
    m.position.set(Math.cos(a) * d, 0.05, Math.sin(a) * d); scene.add(m);
  }

  // Flammes : trois nappes face à la caméra, forme et couleur calculées dans le shader.
  const uFeu = { t: { value: 0 }, force: { value: 1 }, spectre: { value: 0 } };
  const flammeMat = graine => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { ...uFeu, g: { value: graine } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: BRUIT + `varying vec2 v; uniform float t, force, spectre, g;
      void main(){ vec2 u = v; float y = u.y;
        float n = nb(vec3(u.x*4.5+g, y*3.2 - t*2.3, t*.55+g))*.6 + nb(vec3(u.x*10., y*7. - t*4.1, t*.9+g))*.3 + nb(vec3(u.x*22., y*14. - t*6.5, g))*.1;
        float x = (u.x - .5) + (n - .5) * .55 * y;
        float haut = y / max(.12, force);
        float larg = .30 * pow(clamp(1. - haut, 0., 1.), .62) * smoothstep(-.1, .16, y);
        float d = 1. - smoothstep(larg * .15, larg + .015, abs(x));
        float a = d * (1. - smoothstep(.35, 1.05, haut + (1. - n) * .55));
        float coeur = smoothstep(.35, 1., a);
        vec3 c = mix(vec3(.85, .10, .01), vec3(1., .42, .06), smoothstep(.1, .55, a)); c = mix(c, vec3(1., .80, .38), coeur * (1. - haut * .7));
        vec3 f = mix(vec3(.02, .16, .35), vec3(.35, .85, 1.), coeur); c = mix(c, f, spectre);
        gl_FragColor = vec4(c * a * 1.35, a); }`,
  });
  const flammes = [0, 1, 2].map(i => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.9 - i * 0.25, 2.3 - i * 0.35).translate(0, 1.05 - i * 0.16, 0), flammeMat(i * 7.3));
    m.position.y = 0.08; m.renderOrder = 5; scene.add(m); return m;
  });
  // Escarbilles : tout le mouvement est dans le vertex shader.
  const nbEsc = mobile ? 60 : 130, dEsc = [];
  for (let i = 0; i < nbEsc; i++) dEsc.push(R(), R(), R(), R());
  const geoEsc = new THREE.BufferGeometry();
  geoEsc.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(nbEsc * 3), 3));
  geoEsc.setAttribute("d", new THREE.Float32BufferAttribute(dEsc, 4));
  const escMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...uFeu, dp: { value: densite } },
    vertexShader: `attribute vec4 d; uniform float t, dp, force; varying float a; void main(){
      float k = fract(d.x + t * (.07 + d.y * .13)); float r = .15 + k * (.4 + d.z * 1.5); float w = d.w * 6.28 + t * (.4 + d.y) + k * 4.;
      vec3 p = vec3(cos(w) * r + sin(t * .7 + d.x * 9.) * k * .5, .5 + k * (3.4 + d.z * 4.), sin(w) * r);
      a = (1. - k) * smoothstep(0., .08, k) * (.5 + .5 * sin(t * 14. * d.y + d.x * 40.)) * force;
      vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = dp * min(9., (1.5 + d.z * 2.) * 9. / -m.z); a *= smoothstep(.8, 2.2, -m.z); }`,
    fragmentShader: "varying float a; uniform float spectre; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(mix(vec3(1., .42, .1), vec3(.3, .75, 1.), spectre) * a * (1. - r * 1.6), a); }",
  });
  const esc = new THREE.Points(geoEsc, escMat); esc.frustumCulled = false; scene.add(esc);

  // Gerbes de braises quand quelqu'un tape dans le feu, et brindilles lancées par les autres joueurs.
  const NB = mobile ? 220 : 460, gerbes = Array.from({ length: NB }, () => ({ vie: 0 })), jets = [];
  const geoGerbe = new THREE.BufferGeometry(), posG = new Float32Array(NB * 3), infoG = new Float32Array(NB * 2);
  geoGerbe.setAttribute("position", new THREE.BufferAttribute(posG, 3)); geoGerbe.setAttribute("d", new THREE.BufferAttribute(infoG, 2));
  const gerbeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { dp: escMat.uniforms.dp, spectre: uFeu.spectre },
    vertexShader: "attribute vec2 d; uniform float dp; varying float a; void main(){ a = d.x; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = d.x > 0. ? dp * min(26., d.y * 30. / -m.z) : 0.; a *= smoothstep(.3, 1.2, -m.z); }",
    fragmentShader: "varying float a; uniform float spectre; void main(){ float r = length(gl_PointCoord - .5) * 2.; float h = exp(-r * r * 9.) * 1.8 + exp(-r * 3.4) * .45; vec3 c = mix(vec3(.9, .14, .02), vec3(1., .66, .26), smoothstep(.2, .9, a)); c = mix(c, vec3(.35, .8, 1.), spectre); gl_FragColor = vec4(c * h * a * (1. - smoothstep(.8, 1., r)), h * a); }",
  });
  const ptsGerbe = new THREE.Points(geoGerbe, gerbeMat); ptsGerbe.frustumCulled = false; ptsGerbe.renderOrder = 6; scene.add(ptsGerbe);
  let coup = 0;                    // sursaut des flammes, retombe tout seul
  function gerbe(dx = 0, dz = 0) {
    let n = mobile ? 26 : 46; coup = Math.min(1.6, coup + 0.7);
    for (const g of gerbes) {
      if (g.vie > 0) continue;
      if (n-- <= 0) break;
      const a = Math.random() * TAU, l = Math.pow(Math.random(), 0.6) * 1.7, h = 2.2 + Math.random() * 4.6;
      Object.assign(g, { x: Math.cos(a) * 0.3, y: 0.35 + Math.random() * 0.4, z: Math.sin(a) * 0.3, vx: Math.cos(a) * l + dx, vy: h, vz: Math.sin(a) * l + dz, ph: Math.random() * 9, t: 0.7 + Math.random() * 1.5 });
      g.duree = g.vie = 0.9 + Math.random() * 2.1;
    }
  }
  function animerGerbes(dt) {
    coup *= Math.exp(-3.2 * dt);
    gerbes.forEach((g, i) => {
      infoG[i * 2] = 0;
      if (g.vie <= 0) return;
      g.vie -= dt;
      const f = Math.exp(-1.5 * dt); g.vx = g.vx * f + Math.sin(temps * 3.1 + g.ph * 5) * 2.2 * dt; g.vz = g.vz * f + Math.cos(temps * 2.7 + g.ph * 4) * 2.2 * dt; g.vy = g.vy * f - 1.5 * dt;
      g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
      if (g.y < 0.03) { g.y = 0.03; g.vx = g.vz = g.vy = 0; }
      posG.set([g.x, g.y, g.z], i * 3);
      const k = Math.max(0, g.vie / g.duree); infoG[i * 2] = Math.min(1, k * 1.6) * (0.72 + 0.28 * Math.sin(temps * 23 + g.ph * 7)); infoG[i * 2 + 1] = g.t * (0.5 + k * 0.5);
    });
    geoGerbe.attributes.position.needsUpdate = geoGerbe.attributes.d.needsUpdate = true;
    for (let i = jets.length; i--;) {
      const j = jets[i], k = (temps - j.t0) / 0.55; j.m.visible = k >= 0;
      if (k >= 1) { scene.remove(j.m); jets.splice(i, 1); gerbe(-j.de.x * 0.16, -j.de.z * 0.16); j.fin(); continue; }
      if (k >= 0) { j.m.position.set(j.de.x * (1 - k), 1 - k * 0.6 + Math.sin(k * Math.PI) * 0.9, j.de.z * (1 - k)); j.m.rotation.set(k * 9, 0, k * 5); }
    }
  }
  const geoBrindille = new THREE.CylinderGeometry(0.02, 0.03, 0.34, 5);

  // Pluie : traits qui tombent dans une boîte accrochée à la caméra, et éclaboussures au sol. Tout est dans les shaders.
  const uPluie = { t: uFeu.t, k: { value: 0 }, feu: uFeu.force, eclair: cielMat.uniforms.eclair, dp: escMat.uniforms.dp };
  {
    const n = mobile ? 700 : 1900, p = [], b = [];
    for (let i = 0; i < n; i++) { const x = R(), y = R(), z = R(); p.push(x, y, z, x, y, z); b.push(0, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("bout", new THREE.Float32BufferAttribute(b, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: uPluie,
      vertexShader: `attribute float bout; uniform float t, k, feu, eclair; varying vec4 c; void main(){
        vec3 v = vec3(-1.6, -13. - fract(position.x * 71.) * 3., .7), b = vec3(18., 11., 18.);
        vec3 q = position * b + v * t; vec3 o = cameraPosition - b * .5; q = o + mod(q - o, b); q += v * bout * .034;
        float d = distance(q, cameraPosition), l = length(q - vec3(0., 1., 0.));
        float vis = step(fract(position.z * 53.), k) * step(.02, q.y) * smoothstep(.8, 2.5, d) * (1. - smoothstep(6., 10., d));
        c = vec4(mix(vec3(.30, .38, .52), vec3(1., .55, .22), feu / (1. + l * l * .16)) + eclair * .8, vis * (.17 + eclair * .3) * (1. - bout * .7));
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
      fragmentShader: "varying vec4 c; void main(){ if (c.a < .003) discard; gl_FragColor = c; }",
    }));
    m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
    const e = mobile ? 150 : 420, q = []; for (let i = 0; i < e; i++) q.push(R(), R(), R());
    const ge = new THREE.BufferGeometry(); ge.setAttribute("position", new THREE.Float32BufferAttribute(q, 3));
    const pe = new THREE.Points(ge, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: uPluie,
      vertexShader: `uniform float t, k, feu, dp; varying float a, f; varying vec3 c; float h(float n){ return fract(sin(n) * 43758.5453); } void main(){
        float u = t * 2.6 + position.x * 9., n = floor(u); f = fract(u); float r = 1.3 + sqrt(h(n * 1.7 + position.y * 91.)) * 7.5, an = h(n * 2.3 + position.z * 57.) * 6.283;
        vec3 q = vec3(cos(an) * r, .04, sin(an) * r); a = step(position.z, k) * (1. - f) * .5; c = mix(vec3(.4, .48, .62), vec3(1., .6, .3), feu / (1. + r * r * .1));
        vec4 m = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * m; gl_PointSize = dp * (4. + f * 22.) / -m.z * 1.6; }`,
      fragmentShader: "varying float a, f; varying vec3 c; void main(){ vec2 p = (gl_PointCoord - .5) * 2.; p.y *= 2.6; float r = length(p); float g = smoothstep(.55, .85, r) * (1. - smoothstep(.85, 1., r)); if (g * a < .01) discard; gl_FragColor = vec4(c, g * a); }",
    }));
    pe.frustumCulled = false; pe.renderOrder = 4; scene.add(pe);
  }

  // Brume basse : de grands voiles qui dérivent entre les troncs.
  const uBrume = { t: uFeu.t, dens: { value: 1 }, eclair: cielMat.uniforms.eclair, sang: { value: 0 } };
  const brumeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uBrume,
    vertexShader: "varying vec2 v; varying vec3 w; void main(){ v = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: BRUIT + `varying vec2 v; varying vec3 w; uniform float t, dens, eclair, sang;
      void main(){ float n = nb(vec3(w.x*.22 + t*.05, w.y*.55 - t*.02, w.z*.22 + t*.03))*.65 + nb(vec3(w.x*.6 - t*.07, w.y*1.1, w.z*.6))*.35;
        float a = smoothstep(.36, .85, n) * smoothstep(0., .25, v.x) * smoothstep(1., .75, v.x) * pow(1. - v.y, 1.4) * smoothstep(0., .1, v.y);
        float pres = smoothstep(1.5, 5., distance(cameraPosition, w));
        gl_FragColor = vec4(mix(vec3(.055, .078, .11), vec3(.16, .016, .012), sang) + eclair * vec3(.3, .36, .5), a * .62 * dens * pres); }`.replace("smoothstep(1., .75, v.x)", "(1. - smoothstep(.75, 1., v.x))"),
  });
  for (let i = 0; i < (mobile ? 9 : 18); i++) {
    const a = i / (mobile ? 9 : 18) * TAU, d = 7.5 + (i % 3) * 3.2, m = new THREE.Mesh(new THREE.PlaneGeometry(13, 4.2).translate(0, 1.7, 0), brumeMat);
    m.position.set(Math.cos(a) * d, hauteur(Math.cos(a) * d, Math.sin(a) * d) - 0.2, Math.sin(a) * d);
    m.rotation.y = Math.PI / 2 - a; m.renderOrder = 3; scene.add(m);
  }

  // Yeux dans les bois : des paires de lueurs, éteintes la plupart du temps.
  const yeux = [];
  {
    const geo = new THREE.PlaneGeometry(1, 1);
    // Loin derrière les premiers troncs, et petites : elles doivent sembler au fond du bois.
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * TAU + R() * 0.15, d = 15 + R() * 8, g = new THREE.Group();
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, c: { value: new THREE.Color(i % 4 ? "#ffd9a0" : "#ff2a14") } },
        vertexShader: "varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "varying vec2 v; uniform float a; uniform vec3 c; void main(){ float r = length(vec2(v.x, v.y / max(.05, a) )); float h = exp(-r * r * 60.) * 1.6 + exp(-length(v) * 9.) * .16 * a; gl_FragColor = vec4(c * h, h); }",
      });
      const ec = 0.13 + R() * 0.12;
      for (const s of [-1, 1]) { const m = new THREE.Mesh(geo, mat); m.position.x = s * ec; m.scale.setScalar(0.62); g.add(m); }
      g.position.set(Math.cos(a) * d, hauteur(Math.cos(a) * d, Math.sin(a) * d) + 0.5 + R() * 2.6, Math.sin(a) * d);
      g.userData = { mat, jusqua: 0, depuis: 0, ph: R() * 9 };
      g.renderOrder = 6; scene.add(g); yeux.push(g);
    }
  }

  // ---------- Joueurs ----------
  const sieges = new Map();        // id -> siège
  const horloge = new THREE.Timer();
  let temps = 0;
  const cibles = [];

  function matierePerso(mat, teinte) {
    const m = mat.clone();
    const u = { fonte: { value: 0 }, teinte: { value: new THREE.Color(teinte) }, survol: { value: 0 }, bord: { value: new THREE.Color(0) }, lueur: { value: new THREE.Color(0) } };
    const lueur = m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.5;
    if (lueur) { m.emissive.set("#ff9a4a"); m.emissiveIntensity = 1.1; }
    m.roughness = 0.92;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRepos;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRepos = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRepos; uniform float fonte, survol; uniform vec3 teinte, bord, lueur;" + BRUIT)
        .replace("#include <map_fragment>", `#include <map_fragment>
          float nf = nb(vRepos * 9.) * .65 + nb(vRepos * 23.) * .35; float seuil = fonte * 1.5 - vRepos.y * .18;
          if (fonte > 0. && nf < seuil) discard;
          { float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); float crasse = .62 + .38 * nb(vRepos * 6. + 4.);
            float peau = smoothstep(.38, .5, g) * smoothstep(.06, .14, diffuseColor.r - diffuseColor.b);  // la teinte colore le costume, pas le visage
            diffuseColor.rgb = mix(vec3(g), diffuseColor.rgb, .6) * mix(teinte, vec3(1.), peau) * .66 * crasse; }
          if (fonte > 0.) diffuseColor.rgb *= smoothstep(0., .22, nf - seuil);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          totalEmissiveRadiance *= 1. - smoothstep(0., .3, fonte);
          float rim = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.2);
          totalEmissiveRadiance += (survol * vec3(.55, .2, .05) + lueur) * rim;
          if (fonte > 0.) totalEmissiveRadiance += bord * (1. - smoothstep(0., .14, nf - seuil)) * 2.5;`);
    };
    return { m, u };
  }

  const dosCarte = new THREE.TextureLoader().load("/clans/papier/dos.webp?v=1"); dosCarte.colorSpace = THREE.SRGBColorSpace; dosCarte.anisotropy = 4;
  const matCarte = new THREE.MeshStandardMaterial({ map: dosCarte, alphaTest: 0.5, roughness: 0.75 });
  const geoCarte = new THREE.BoxGeometry(0.34, 0.48, 0.015);
  const geoBuche = new THREE.CylinderGeometry(0.27, 0.31, 1.35, 10);

  const epaule = { id: null, c: null };
  function asseoir(j, angle, rayon, assisBuche) {
    const g = new THREE.Group();
    g.position.set(Math.cos(angle) * rayon, 0, Math.sin(angle) * rayon);
    g.rotation.y = Math.atan2(-g.position.x, -g.position.z);
    const s = { j, g, avatar: -1, angle, mats: [], mixer: null, tete: null, regard: null, yaw: 0, pitch: 0, geste: null, etat: "vivant", fonte: 0, survol: 0, buche: assisBuche, corps: new THREE.Group(), perche: null, hTete: 0 };
    if (assisBuche) {
      const b = new THREE.Mesh(geoBuche, ecorce);
      b.position.set(0, 0.25, -0.12); b.rotation.z = Math.PI / 2; b.castShadow = b.receiveShadow = true; g.add(b);
    }
    const zone = new THREE.Mesh(new THREE.CapsuleGeometry(0.78, 1.2, 2, 8), new THREE.MeshBasicMaterial({ visible: false }));
    zone.position.y = 1.25; zone.userData.id = j.id; g.add(zone); s.zone = zone;
    g.add(s.corps);
    scene.add(g);
    habiller(s, j.avatar);
    return s;
  }

  function habiller(s, numero) {
    if (s.avatar === numero) return;
    s.avatar = numero;
    s.corps.clear(); s.mats.forEach(x => x.m.dispose()); s.mats = [];
    const o = cloner(modeles[numero % PERSOS.length].scene), teinte = TEINTES[Math.floor(numero / PERSOS.length) % TEINTES.length], vus = new Map();
    o.traverse(m => {
      if (!m.isMesh) return;
      if (!vus.has(m.material)) vus.set(m.material, matierePerso(m.material, teinte));
      const x = vus.get(m.material); m.material = x.m;
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    });
    s.mats = [...vus.values()];
    // La carte secrète, tenue devant soi : les autres n'en voient que le dos.
    const main = o.getObjectByName("handslotr") || o.getObjectByName("handslot.r");
    if (main) { const c = new THREE.Mesh(geoCarte, matCarte); c.position.set(0, 0.16, 0.04); c.rotation.set(0.2, 0, 0); c.castShadow = true; main.add(c); s.carte = c; }
    s.tete = o.getObjectByName("head");
    s.bras = o.getObjectByName("upperarmr") || o.getObjectByName("upperarm.r");
    s.mixer = new THREE.AnimationMixer(o);
    const a = s.mixer.clipAction(clips[s.buche ? "Sit_Chair_Idle" : "Sit_Floor_Idle"]);
    a.time = R() * a.getClip().duration; a.play(); s.repos = s.action = a; s.tourne = 0;
    s.corps.add(o);
  }

  const corbeaux = creerCorbeaux(scene, mobile ? 110 : 210);
  const rodeur = creerRodeur(scene, piece("skull"));
  const cloche = creerCloche(scene);
  const vivant = creerDecor({ scene, poser, hauteur, corbeaux, cranes, tombes, arbres, masques: [new THREE.Box3().setFromObject(crypte)], bruit: BRUIT });

  // ---------- Placement ----------
  let moi = null, vue = "accueil", rayon = 3.6;
  function placer(liste, moiId) {
    // Le cercle tourne pour que je sois toujours assis côté caméra.
    const n = Math.max(liste.length, 1), k = Math.max(0, liste.findIndex(j => j.id === moiId));
    rayon = 3.05 + n * 0.15; vivant.disposer(n);
    const vus = new Set();
    liste.forEach((j, i) => {
      vus.add(j.id);
      const angle = Math.PI / 2 + ((i - k + n) % n) / n * TAU, buche = (j.id.charCodeAt(0) + j.id.charCodeAt(1)) % 3 !== 0;
      let s = sieges.get(j.id);
      if (!s) { s = asseoir(j, angle, rayon, buche); sieges.set(j.id, s); }
      s.j = j; s.angle = angle;
      s.g.position.set(Math.cos(angle) * rayon, 0, Math.sin(angle) * rayon);
      s.g.rotation.y = Math.atan2(-s.g.position.x, -s.g.position.z);
      habiller(s, j.avatar);
      if (j.sorti && !j.envol && s.etat === "vivant") s.etat = "sorti", s.fonte = 1, percher(s);
      if (!j.sorti && s.etat !== "vivant") { s.etat = "vivant"; s.fonte = 0; s.bordC = null; if (s.perche) { corbeaux.retirer(s.perche); s.perche = null; } animer(j.id, null, { fondu: 0 }); }
    });
    for (const [id, s] of sieges) if (!vus.has(id)) { scene.remove(s.g); s.mats.forEach(x => x.m.dispose()); s.mixer.stopAllAction(); if (s.perche) corbeaux.retirer(s.perche); s.zone.geometry.dispose(); s.zone.material.dispose(); sieges.delete(id); }
    moi = sieges.get(moiId) || null;
    cibles.length = 0;
    for (const s of sieges.values()) if (s !== moi) cibles.push(s.zone);
  }

  function percher(s) {
    if (s.perche) return;
    const p = new THREE.Vector3(0, s.buche ? 0.56 : 0.02, -0.1).applyMatrix4(s.g.matrixWorld.compose(s.g.position, s.g.quaternion, s.g.scale));
    s.perche = corbeaux.percher(p, s.g.rotation.y);
  }

  // Joue une animation du personnage (null : retour à la pose assise). Une animation sans boucle reste sur sa dernière image.
  function animer(id, nom, { boucle = false, fondu = 0.35, vitesse = 1 } = {}) {
    const s = sieges.get(id);
    if (!s?.mixer) return;
    const b = nom ? clips[nom] && s.mixer.clipAction(clips[nom]) : s.repos;
    if (!b || b === s.action) return;
    if (nom) { b.reset(); b.setLoop(boucle ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); b.clampWhenFinished = true; b.timeScale = vitesse; }
    b.enabled = true; b.setEffectiveWeight(1); b.play();
    if (fondu > 0) s.action.crossFadeTo(b, fondu, false); else s.action.stop();
    s.action = b;
  }

  // Le corps se défait en corbeaux.
  function envoler(id) {
    const s = sieges.get(id);
    if (!s || s.etat !== "vivant") return;
    s.etat = "envol"; s.debut = temps;
    corbeaux.nuee(s.g.position.clone().setY(1.1), mobile ? 48 : 95, temps); sangJusqua = temps + 3.6;
    secousse = Math.max(secousse, s === moi ? 1 : 0.35);
  }

  // ---------- Caméra ----------
  let yaw = 0, pitch = 0, yawVoulu = 0, pitchVoulu = 0, secousse = 0, attention = null, libreJusqua = 0, temoinDe = null, temoinJusqua = 0;
  const souris = { x: 0, y: 0, actif: false, t: 0 };
  const camPos = new THREE.Vector3(1.9, 1.75, -0.4), camCible = new THREE.Vector3(0, 1.3, -3);
  const visee = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let glisse = null;
  const YAWMAX = 1.12;
  const el = rendu.domElement;
  el.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { souris.x = e.clientX / innerWidth * 2 - 1; souris.y = e.clientY / innerHeight * 2 - 1; souris.actif = true; souris.t = temps; }
    if (glisse && glisse.id === e.pointerId) {
      const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
      if (Math.hypot(dx, dy) > 8) glisse.bouge = true;
      if (e.pointerType !== "mouse") {
        yawVoulu = clamp(glisse.yaw + dx / innerWidth * 1.9, -YAWMAX, YAWMAX); pitchVoulu = clamp(glisse.pitch + dy / innerHeight * 1.0, -0.3, 0.45);
        libreJusqua = temps + 5;
      }
    }
  });
  el.addEventListener("pointerdown", e => { glisse = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: yawVoulu, pitch: pitchVoulu, bouge: false }; el.setPointerCapture(e.pointerId); });
  let auClic = () => {}, auSurvol = () => {}, survole = null, cliquables = () => false;
  el.addEventListener("pointerup", e => {
    if (glisse && !glisse.bouge) { const c = sous(e.clientX, e.clientY); if (c?.id) auClic(c.id); else if (c?.feu) auFeu(); else if (c) auDecor(c.objet, c.x); }
    glisse = null;
  });
  el.addEventListener("pointercancel", () => { glisse = null; });
  const rayonS = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let auFeu = () => {}, auDecor = () => {}, bleuJusqua = 0;
  const LUNE = new THREE.Vector3(-0.42, 0.5, -1).normalize();        // même direction que dans le shader du ciel
  // Ce qu'il y a sous le curseur. Les zones des joueurs et du feu sont larges, exprès ; un objet vu nettement à côté d'eux passe avant.
  const frole = (x, z, r, haut) => {
    const o = rayonS.ray.origin, d = rayonS.ray.direction, p = d.x * d.x + d.z * d.z, t = ((x - o.x) * d.x + (z - o.z) * d.z) / p;
    return t > 0 && o.y + d.y * t < haut && Math.hypot(o.x + d.x * t - x, o.z + d.z * t - z) < r;
  };
  function sous(x, y) {
    const id = vue === "accueil" ? null : viser(x, y), feu = viserFeu(x, y);
    rayonS.setFromCamera(v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
    if (vue === "siege" && cloche.viser(rayonS.ray)) return { objet: "cloche", x: 0 };
    let cache = frole(0, 0, 0.34, 1.7);
    for (const s of sieges.values()) if (s !== moi && s.etat === "vivant" && frole(s.g.position.x, s.g.position.z, 0.42, (s.hTete || 1.3) + 0.75)) cache = true;
    const d = cache ? null : vivant.viser(rayonS.ray);
    if (d && d.objet !== "arbre") return d;
    // La lune ne passe pas à travers la crypte ni les gens ; les branches, si.
    return id ? { id } : feu ? { feu } : d || (!cache && LUNE.dot(rayonS.ray.direction) > 0.9966 ? { objet: "lune", x: 0 } : null);
  }
  const zoneFeu = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 1), touche = new THREE.Vector3();
  const viserFeu = (x, y) => { rayonS.setFromCamera(v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); return !!rayonS.ray.intersectSphere(zoneFeu, touche); };
  function viser(x, y) {
    rayonS.setFromCamera(v2.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam);
    const h = rayonS.intersectObjects(cibles, false)[0];
    return h && cliquables(h.object.userData.id) ? h.object.userData.id : null;
  }

  // Angle de regard (depuis mon siège) vers un autre joueur.
  function angleVers(s) {
    const p = tmp.copy(s.g.position).sub(cam.position);
    return clamp(-Math.atan2(p.x, -p.z), -YAWMAX, YAWMAX);
  }

  // ---------- Effets ----------
  const etatFeu = { force: 1, voulu: 1, spectre: 0, spectreVoulu: 0, vitesse: 3 };
  let eclairs = [], ombresLune = 3, fixe = 0, sang = 0, sangJusqua = 0;

  const grille = {
    uniforms: { tDiffuse: { value: null }, t: uFeu.t, peur: { value: 0 }, mort: { value: 0 } },
    vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform float t, peur, mort; varying vec2 v;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 d = v - .5; float r = dot(d, d); vec2 o = d * r * (.012 + peur * .05);
        vec3 c = vec3(texture2D(tDiffuse, v - o).r, texture2D(tDiffuse, v).g, texture2D(tDiffuse, v + o).b);
        float g = dot(c, vec3(.3, .59, .11)); c = mix(vec3(g), c, .84 - peur * .45 - mort * .5);
        c = mix(c, c * c * (3. - 2. * c), .35);
        c += vec3(-.006, 0., .008) * (1. - g);
        c *= 1. - smoothstep(.12, .62 - peur * .16, r) * (.86 + peur * .14);
        c += (h(v * vec2(1920., 1080.) + fract(t) * 91.) - .5) * (.028 + peur * .05);
        gl_FragColor = vec4(c, 1.); }`,
  };
  const chaine = new EffectComposer(rendu);
  chaine.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.7, 0.72);
  chaine.addPass(bloom);
  chaine.addPass(new OutputPass());
  const passeGrille = new ShaderPass(grille);
  chaine.addPass(passeGrille);
  // ShaderPass clone les uniforms : le temps doit rester partagé.
  passeGrille.uniforms.t = uFeu.t;

  let decale = 0;
  function taille() {
    const l = innerWidth, h = innerHeight;
    rendu.setSize(l, h); chaine.setPixelRatio(densite); chaine.setSize(l, h);
    if (decale && l > 760) cam.setViewOffset(l, h, -decale, 0, l, h); else cam.clearViewOffset();
    cam.aspect = l / h; cam.fov = l < h ? 68 : clamp(50 * 1.78 / Math.max(cam.aspect, 1.2), 46, 62); cam.updateProjectionMatrix();
  }
  addEventListener("resize", taille);
  taille();

  // ---------- Boucle ----------
  const qMonde = new THREE.Quaternion(), qInv = new THREE.Quaternion(), qRot = new THREE.Quaternion(), qB = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  let chaqueImage = () => {}, lenteur = 0, images = 0, regardsSurMoi = 0;

  function animerPerso(s, dt) {
    if (s.etat === "sorti") { s.corps.visible = false; s.zone.visible = false; return; }
    if (s.etat === "envol") {
      const k = (temps - s.debut) / 2.1;
      s.fonte = clamp(k, 0, 1);
      if (k >= 1) { s.etat = "sorti"; percher(s); }
    }
    if (s.etat === "mort") {
      const k = (temps - s.debut) / s.dureeMort;
      s.fonte = clamp(k, 0, 1);
      if (k >= 1) { s.etat = "sorti"; percher(s); }
    }
    s.corps.rotation.y = vers(s.corps.rotation.y, s.tourne || 0, 5, dt);
    if (s.carte) s.carte.visible = s.fonte < 0.35;      // la carte tenue en main part avec le corps
    s.corps.visible = s !== moi || vue !== "siege";
    s.survol = vers(s.survol, survole === s.j.id ? 1 : 0, 10, dt);
    for (const x of s.mats) { x.u.fonte.value = s.fonte; x.u.survol.value = s.survol; x.u.bord.value.set(s.bordC || 0); if (s.lueurC) x.u.lueur.value.copy(s.lueurC).multiplyScalar(s.lueurK); else x.u.lueur.value.setRGB(0, 0, 0); }
    s.mixer.update(dt);
    if (!s.tete) return;
    // Regard : la tête suit celui qui parle, en restant dans des limites humaines (sauf quand elle ne devrait pas).
    s.tete.getWorldPosition(tmp); s.hTete = tmp.y;
    let cy = 0, cp = 0, vit = 3.2;
    if (regardsSurMoi > temps && s !== moi) { tmp2.copy(cam.position); vit = 1.1; }
    else if (s.regard) tmp2.copy(s.regard);
    else tmp2.set(Math.sin(temps * 0.13 + s.angle * 5) * 2.4, 0.9, Math.cos(temps * 0.17 + s.angle * 3) * 2.4);
    tmp2.sub(tmp);
    cy = Math.atan2(tmp2.x, tmp2.z) - s.g.rotation.y; cy = Math.atan2(Math.sin(cy), Math.cos(cy));
    cp = -Math.atan2(tmp2.y, Math.hypot(tmp2.x, tmp2.z));
    const lim = regardsSurMoi > temps ? 1.9 : 1.15;
    s.yaw = vers(s.yaw, clamp(cy, -lim, lim), vit, dt); s.pitch = vers(s.pitch, clamp(cp, -0.5, 0.45), vit, dt);
    let gy = 0, gp = 0, gr = 0;
    if (s.geste) {
      const k = (temps - s.geste.t0) / s.geste.d, e = Math.sin(clamp(k, 0, 1) * Math.PI);
      if (k >= 1) s.geste = null;
      else if (s.geste.n === "oui") gp = Math.sin(k * TAU * 3) * 0.3 * e;
      else if (s.geste.n === "non") gy = Math.sin(k * TAU * 3) * 0.5 * e;
      else gr = Math.sin(k * TAU * 1.5) * 0.35 * e;
    }
    s.tete.parent.getWorldQuaternion(qMonde); qInv.copy(qMonde).invert();
    qB.setFromAxisAngle(Y, s.g.rotation.y);
    qRot.setFromAxisAngle(Y, s.g.rotation.y + s.yaw + gy).multiply(qB.clone().setFromAxisAngle(X, s.pitch + gp)).multiply(qB.clone().setFromAxisAngle(Z, gr)).multiply(qB.setFromAxisAngle(Y, -s.g.rotation.y));
    s.tete.quaternion.premultiply(qMonde).premultiply(qRot).premultiply(qInv);
  }

  // En portrait on recule et on monte un peu, sinon le feu mange l'écran et cache les voisins.
  const place = new THREE.Vector3(), maPlace = () => innerWidth < innerHeight ? place.set(0, 2.45, rayon + 2.5) : place.set(0, 1.92, rayon + 0.75);
  function animerCamera(dt) {
    const bascule = v => camPos.lerp(v, 1 - Math.exp(-2.4 * dt));
    if (vue === "accueil") {
      const portrait = innerWidth < innerHeight;
      bascule(tmp.set(portrait ? 0.25 : 0.95 + Math.sin(temps * 0.15) * 0.12, portrait ? 1.95 : 1.72, portrait ? 1.3 : 0.75));
      camCible.lerp(tmp.set(portrait ? 0 : 0.95, portrait ? 0.35 : 1.2, -3.1), 1 - Math.exp(-2.4 * dt));
      cam.position.copy(camPos); cam.lookAt(camCible);
      return;
    }
    if (vue === "corbeau") {
      const a = Math.sin(temps * 0.06) * 0.35;
      bascule(tmp.set(Math.sin(a) * 7.6, 4.7, Math.cos(a) * 7.6));
      cam.position.copy(camPos); cam.lookAt(0, 0.9, 0);
    } else bascule(tmp.copy(maPlace()));
    // Regard : la souris oriente la tête ; au doigt on glisse, et la tête revient seule vers celui qui parle.
    // Souris immobile depuis un moment : la tête se tourne d'elle-même vers celui qui est concerné.
    const suivi = vue === "siege" && attention && sieges.get(attention), libre = suivi && suivi !== moi && !document.querySelector(".fiche") && temps - souris.t > 2.2;
    // Quelqu'un part en corbeaux : tout le monde se tourne vers lui, souris ou pas.
    const parti = vue === "siege" && temps < temoinJusqua && sieges.get(temoinDe);
    if (parti) { yawVoulu = angleVers(parti); pitchVoulu = 0.05; }
    else if (!mobile && souris.actif && !libre) { yawVoulu = -souris.x * (vue === "corbeau" ? 0.35 : YAWMAX * Math.min(1, 0.45 + 0.55 * Math.abs(souris.x))); pitchVoulu = -souris.y * 0.22; }
    else if (temps > libreJusqua) { const s = vue === "siege" && attention && sieges.get(attention); yawVoulu = s && s !== moi ? angleVers(s) : 0; pitchVoulu = 0; }
    yaw = vers(yaw, yawVoulu, 4.2, dt); pitch = vers(pitch, pitchVoulu, 4.2, dt);
    if (vue === "siege") {
      cam.position.copy(camPos);
      cam.position.y += Math.sin(temps * 0.9) * 0.012;
      cam.rotation.set((innerWidth < innerHeight ? -0.2 : -0.12) + pitch, yaw, 0, "YXZ");
    } else { cam.rotateY(yaw); cam.rotateX(pitch); }
    if (secousse > 0.001) {
      if (!calme) { cam.rotation.z += Math.sin(temps * 47) * 0.012 * secousse; cam.position.x += Math.sin(temps * 61) * 0.03 * secousse; }
      secousse *= Math.exp(-1.8 * dt);
    }
  }

  function image() {
    horloge.update(); const brut = horloge.getDelta(), dt = Math.min(brut, 0.1);
    temps += dt;
    uFeu.t.value = temps; cielMat.uniforms.t.value = temps;
    // Le feu : vacillement irrégulier, force pilotée par les événements.
    etatFeu.force = vers(etatFeu.force, etatFeu.voulu, etatFeu.vitesse, dt);
    etatFeu.spectre = vers(etatFeu.spectre, temps < bleuJusqua ? 1 : etatFeu.spectreVoulu, temps < bleuJusqua ? 5 : 3, dt);
    const f = etatFeu.force, vac = 0.86 + 0.09 * Math.sin(temps * 9.1) + 0.07 * Math.sin(temps * 17.3 + 1) + 0.06 * Math.sin(temps * 5.3 + 2);
    animerGerbes(dt);
    uFeu.force.value = 0.12 + f * 0.88 * (1 - uPluie.k.value * 0.14) + coup * 0.16 * f; uFeu.spectre.value = etatFeu.spectre;
    feu.intensity = 74 * f * f * vac * (1 + coup * 0.35 - uPluie.k.value * 0.12) + 0.25;
    feu.color.set("#ff7d2c").lerp(tmpC.set("#4aa8ff"), etatFeu.spectre);
    feu.position.set(Math.sin(temps * 7) * 0.05, 1.1 + Math.sin(temps * 11) * 0.05, Math.cos(temps * 8) * 0.05);
    braise.emissiveIntensity = (0.12 + f * 1.3) * (0.8 + 0.3 * Math.sin(temps * 2.2));
    flammes.forEach((m, i) => { m.rotation.y = Math.atan2(cam.position.x, cam.position.z) + (i - 1) * 0.3; });
    lueurs.forEach(l => { l.intensity = l.userData.base * (0.75 + 0.25 * Math.sin(temps * 6 + l.userData.ph) * Math.sin(temps * 2.7 + l.userData.ph)) * Math.min(1, 0.15 + f); });
    // Éclairs.
    let e = 0;
    eclairs = eclairs.filter(x => temps < x.t + 0.5);
    for (const x of eclairs) if (temps > x.t) e = Math.max(e, x.f * Math.exp(-(temps - x.t) * 9));
    cielMat.uniforms.eclair.value = e;
    lune.intensity = 0.62 + e * 7; ciel.intensity = 0.55 + e * 2.2;
    sang = vers(sang, temps < sangJusqua ? 1 : 0, temps < sangJusqua ? 3.5 : 0.9, dt);
    cielMat.uniforms.sang.value = sang; uBrume.sang.value = sang;
    lune.color.set("#86a6de").lerp(tmpC.set("#ff2a18"), sang); lune.intensity += sang * 1.2;
    scene.fog.color.copy(NUIT).lerp(tmpC.set("#5a6f96"), e * 0.5).lerp(tmpC.set("#3a0806"), sang * 0.8);
    // Yeux : il y en a toujours quelques-uns quelque part, même quand rien d'autre ne se passe.
    if (temps > prochainsYeux) { if (prochainsYeux && vue !== "accueil") ouvrirYeux(2 + Math.floor(Math.random() * 2), 5 + Math.random() * 3); prochainsYeux = temps + 9 + Math.random() * 9; }
    for (const y of yeux) {
      const u = y.userData, on = temps > u.depuis && temps < u.jusqua ? 1 : 0, clin = Math.sin(temps * 0.9 + u.ph) > 0.985 ? 0 : 1;
      u.mat.uniforms.a.value = vers(u.mat.uniforms.a.value, on * clin, on * clin ? 2.2 : 14, dt);
      y.visible = u.mat.uniforms.a.value > 0.01;
      if (y.visible) y.lookAt(cam.position);
    }
    passeGrille.uniforms.peur.value = vers(passeGrille.uniforms.peur.value, fixe > temps ? 1 : clamp(1 - f, 0, 1) * 0.6, 3, dt);
    passeGrille.uniforms.mort.value = vers(passeGrille.uniforms.mort.value, vue === "corbeau" ? 1 : 0, 1.5, dt);
    for (const s of sieges.values()) animerPerso(s, dt);
    animerCamera(dt);
    cam.updateMatrixWorld(); cloche.animer(temps, dt, cam, yaw);
    corbeaux.animer(temps, dt, cam);
    rodeur.animer(temps, dt, cam);
    vivant.animer(temps, dt, cam);
    dome.position.copy(cam.position);
    // La lune ne bouge pas : ses ombres (toute la forêt) ne sont calculées qu'au début.
    if (ombresLune > 0 && --ombresLune === 0) { lune.shadow.autoUpdate = false; scene.traverse(o => { if (o.name === "foret") o.castShadow = false; }); }
    if (!mobile && souris.actif && !glisse) {
      const c = sous((souris.x + 1) / 2 * innerWidth, (souris.y + 1) / 2 * innerHeight), id = c?.id || null;
      if (id !== survole) { survole = id; auSurvol(id); }
      cloche.survoler(c?.objet === "cloche");
      el.dataset.vise = id ? "joueur" : c?.feu ? "feu" : c ? "decor" : "";
    }
    chaqueImage(temps);
    chaine.render(dt);
    // Machine lente : on baisse la finesse, puis on coupe les ombres du feu.
    images++;
    if (images > 60 && brut < 0.5) {
      lenteur = lenteur * 0.97 + brut * 0.03;
      if (lenteur > 0.034 && images % 90 === 0) {
        if (densite > 0.8) { densite = Math.max(0.75, densite * 0.8); rendu.setPixelRatio(densite); escMat.uniforms.dp.value = densite; taille(); }
        else if (feu.castShadow) feu.castShadow = false;
        else bloom.enabled = false;
      }
    }
  }
  // Chaque paire qui s'ouvre est placée là où la caméra peut la voir : au fond, sans tronc ni crypte au milieu,
  // et à l'écart des autres (les trouées sont rares, sinon tout le monde s'y entasse). Pas de place : elle reste fermée.
  let prochainsYeux = 0;
  const forets = scene.children.filter(o => o.name === "foret"), rayonY = new THREE.Raycaster(), dirY = new THREE.Vector3(), placeY = new THREE.Vector3(), ECART = 0.14;
  function ouvrirYeux(n, duree) {
    const ouverts = yeux.filter(y => temps <= y.userData.jusqua + 1).map(y => y.position.clone().sub(cam.position).normalize());
    const libres = yeux.filter(y => temps > y.userData.jusqua + 1);
    for (let i = 0, e = 0; i < n && ouverts.length < 7 && e < 14 * n; e++) {
      const y = libres[i], a = -Math.PI / 2 + (Math.random() - 0.5) * (i % 3 ? 1.5 : 2.6), d = 13 + Math.random() * 8, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!y) break;
      placeY.set(x, hauteur(x, z) + 0.7 + Math.random() * 2.4, z);
      dirY.copy(placeY).sub(cam.position); rayonY.far = dirY.length() - 0.2; dirY.normalize();
      if (ouverts.some(o => o.angleTo(dirY) < ECART)) continue;
      rayonY.set(cam.position, dirY);
      if (rayonY.intersectObjects([...forets, crypte], true).length) continue;
      y.position.copy(placeY); ouverts.push(dirY.clone());
      y.userData.depuis = temps + i * 0.3; y.userData.jusqua = temps + duree - (i % 4) * 0.2; i++;
    }
  }
  const tmpC = new THREE.Color();
  rendu.setAnimationLoop(image);

  const projete = new THREE.Vector3();
  return {
    placer, envoler, rodeur, camera: cam, calme, mobile,
    get temps() { return temps; },
    vue(v) { if (v !== vue) { vue = v; if (v === "siege" && camPos.y < 3) camPos.copy(maPlace()); } },
    // Décale l'image vers la droite quand un panneau occupe la gauche.
    decaler(px) { if (px !== decale) { decale = px; taille(); } },
    surClic(f) { auClic = f; }, surFeu(f) { auFeu = f; }, surDecor(f) { auDecor = f; }, decor: vivant, cloche,
    piedCloche: () => vue === "siege" ? cloche.pied(cam) : null,
    lune(duree) { if (temps < sangJusqua) return false; sangJusqua = temps + duree; return true; },
    posLune: LUNE.clone().multiplyScalar(40),
    // Une ombre se tient tout près de moi, un instant, d'un côté ou de l'autre.
    silhouette(cote) {
      cam.getWorldDirection(tmp); const a = Math.atan2(tmp.x, tmp.z) - cote * 0.24, p = new THREE.Vector3(cam.position.x + Math.sin(a) * 2.1, -0.4, cam.position.z + Math.cos(a) * 2.1);
      p.ech = 0.8; p.lueur = 0.11;
      rodeur.montrer([p], 1.5); fixe = temps + 1.5;
    },
    flammesBleues(duree) { bleuJusqua = temps + duree; for (let i = 0; i < 3; i++) gerbe(); },
    // Quelqu'un tape dans le feu : moi (la gerbe part tout de suite) ou un autre (il lance une brindille).
    gerbe,
    lancer(id, retard, fin) {
      const s = sieges.get(id); if (!s) return;
      const m = new THREE.Mesh(geoBrindille, ecorce); m.visible = false; scene.add(m); jets.push({ m, de: s.g.position.clone(), t0: temps + retard, fin });
    },
    pluie(k) { uPluie.k.value = k; scene.fog.density = 0.052 + k * 0.012; }, surSurvol(f) { auSurvol = f; }, peutCliquer(f) { cliquables = f; },
    chaqueImage(f) { chaqueImage = f; },
    attention(id) { attention = id; },
    temoin(id, duree) { temoinDe = id; temoinJusqua = temps + duree; },
    // Tout le monde regarde un joueur (ou un point), ou retourne à ses pensées.
    regarder(id, sauf) {
      const s = id && sieges.get(id);
      for (const x of sieges.values()) {
        const v = x.j.id === id ? (sauf && sieges.get(sauf)) : s;
        x.regard = v ? (v === moi ? new THREE.Vector3(0, 1.7, rayon + 0.4) : v.g.position.clone().setY(1.5)) : null;
      }
    },
    geste(id, n) { const s = sieges.get(id); if (s) s.geste = { n, t0: temps, d: 1.9 }; },
    // Position écran au-dessus d'une tête : { x, y, devant }.
    ecran(id, dessus = 1.02) {
      const s = sieges.get(id);
      if (!s) return null;
      projete.copy(s.g.position); projete.y = s.etat === "sorti" ? 1.05 : (s.hTete || 1.2) + dessus;
      projete.project(cam);
      return { x: (projete.x + 1) / 2 * innerWidth, y: (1 - projete.y) / 2 * innerHeight, devant: projete.z < 1, moi: s === moi };
    },
    position(id) { return sieges.get(id)?.g.position; },
    // Commandes des événements.
    feu(force, spectre = 0, vitesse = 3) { Object.assign(etatFeu, { voulu: force, spectreVoulu: spectre, vitesse }); },
    eclair(force = 1) { if (!calme) for (const [d, f] of [[0, 1], [0.13, 0.5], [0.32, 0.85]]) eclairs.push({ t: temps + d, f: f * force }); },
    yeux: ouvrirYeux,
    // doux : on me fixe, sans l'effet de peur à l'écran.
    fixer(duree, doux = false) { regardsSurMoi = temps + duree; if (!doux) fixe = temps + duree; },
    secouer(f) { secousse = Math.max(secousse, f); },
    lieu: () => { const a = Math.random() * TAU; return new THREE.Vector3(Math.cos(a) * 14, 2, Math.sin(a) * 14); },
    rayon: () => rayon,
    // Pour les jeux posés sur cette scène : gestes en plus, morts mises en scène, lueurs.
    monde: scene,
    async gestes(url) { const g = await chargeur.loadAsync(url); for (const a of g.animations) clips[a.name] = a; },
    animer,
    // Mort scriptée : le corps se défait après `apres` secondes, bord des brûlures de la couleur voulue, puis un corbeau se pose.
    mourir(id, { apres = 0, duree = 2.2, bord = null } = {}) {
      const s = sieges.get(id);
      if (!s || s.etat !== "vivant") return;
      s.etat = "mort"; s.debut = temps + apres; s.dureeMort = duree; s.bordC = bord;
    },
    lueur(id, couleur, k = 1) { const s = sieges.get(id); if (s) { s.lueurC = couleur ? new THREE.Color(couleur) : null; s.lueurK = k; } },
    // Le corps se tourne vers un autre joueur (null : face au feu).
    tourner(id, vers) {
      const s = sieges.get(id), v = vers && sieges.get(vers);
      if (!s) return;
      if (!v) { s.tourne = 0; return; }
      const a = Math.atan2(v.g.position.x - s.g.position.x, v.g.position.z - s.g.position.z) - s.g.rotation.y;
      s.tourne = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.3, 1.3);
    },
    // Un corbeau vivant posé sur l'épaule d'un joueur (null : il s'envole).
    epaule(id) {
      if (id === epaule.id) return;
      if (epaule.c) { corbeaux.retirer(epaule.c); epaule.c = null; }
      epaule.id = id;
      const s = id && sieges.get(id);
      if (!s || s === moi) return;
      const p = s.g.position, n = Math.hypot(p.x, p.z) || 1, h = (s.hTete || 1.2) + 0.1, ux = -p.x / n, uz = -p.z / n;
      epaule.c = corbeaux.percher(new THREE.Vector3(p.x + uz * 0.56 + ux * 0.22, h, p.z - ux * 0.56 + uz * 0.22), s.g.rotation.y);
      epaule.c.scale.setScalar(1.3);
      // Une lueur froide derrière lui, sinon il disparaît dans la nuit.
      const l = new THREE.PointLight(0x9fb4ff, 6, 2, 1.6); l.position.set(0, 0.75, 0.45); epaule.c.add(l);
    },
    estMoi: id => sieges.get(id) === moi && vue === "siege",
    corps(id) { return sieges.get(id)?.corps; },
  };
}
