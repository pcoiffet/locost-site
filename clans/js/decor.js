// Le décor qui réagit au clic : crânes pendus, tombes, bougies, arbres. Aucun son ni réseau ici : jeu.js s'en charge.
import * as THREE from "three";

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
const doux = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const DUREE_BOUGIE = 9;            // une bougie soufflée se rallume seule : il faut toutes les éteindre dans ce délai
const DUREE = { crane: 3.4, tombe: 4.6, arbre: 4 };

// Sépare une géométrie en morceaux d'un seul tenant (les flammes des bougies KayKit font partie du même maillage).
function morceaux(geo) {
  const p = geo.attributes.position, idx = geo.index.array, cle = new Map(), pere = [], id = [];
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 1000)).join();
    if (!cle.has(k)) { cle.set(k, pere.length); pere.push(pere.length); }
    id.push(cle.get(k));
  }
  const tete = a => { while (pere[a] !== a) a = pere[a] = pere[pere[a]]; return a; };
  for (let i = 0; i < idx.length; i += 3) { pere[tete(id[idx[i + 1]])] = tete(id[idx[i]]); pere[tete(id[idx[i + 2]])] = tete(id[idx[i]]); }
  const lots = new Map();
  for (let i = 0; i < idx.length; i += 3) { const t = tete(id[idx[i]]); if (!lots.has(t)) lots.set(t, []); lots.get(t).push(idx[i], idx[i + 1], idx[i + 2]); }
  return [...lots.values()];
}
const extrait = (geo, idx) => { const g = geo.clone(); g.setIndex(idx); g.computeBoundingBox(); g.boundingSphere = null; return g; };
const boite = (geo, idx) => { const b = new THREE.Box3(), v = new THREE.Vector3(); for (const i of idx) b.expandByPoint(v.fromBufferAttribute(geo.attributes.position, i)); return b; };

export function creerDecor({ scene, poser, hauteur, corbeaux, cranes, tombes, arbres, masques, bruit }) {
  let temps = 0;
  const actifs = new Map();        // « objet + numéro » -> début de l'animation

  // ---------- Crânes pendus : la mâchoire est découpée dans le modèle ----------
  const lueurMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } },
    vertexShader: "varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "varying vec2 v; uniform float a; void main(){ float r = length(v) * 2.; float h = (exp(-r * r * 14.) * 2.2 + exp(-r * 4.) * .5 * (1. - smoothstep(.7, 1., r))) * a; gl_FragColor = vec4(vec3(1., .3, .06) * h, h); }",
  });
  const listeCranes = cranes.map(poteau => {
    const m = poteau.getObjectByName("post_skull_skull"), geo = m.geometry, p = geo.attributes.position, haut = [], bas = [];
    for (let i = 0; i < geo.index.count; i += 3) {
      const t = [0, 1, 2].map(k => geo.index.getX(i + k)), y = (p.getY(t[0]) + p.getY(t[1]) + p.getY(t[2])) / 3;
      (y < -1.13 ? bas : haut).push(...t);
    }
    m.geometry = extrait(geo, haut);
    const gond = new THREE.Group(), machoire = new THREE.Mesh(extrait(geo, bas), m.material);
    gond.position.set(0, -1.05, -0.12); machoire.position.set(0, 1.05, 0.12); machoire.castShadow = true;
    const fond = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8).scale(1, 0.55, 1), new THREE.MeshBasicMaterial({ color: "#050304" })); fond.position.set(0, -1.02, 0.02);
    gond.add(machoire); m.add(gond, fond);
    const mat = lueurMat();
    for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat); o.position.set(s * 0.165, -0.97, 0.36); o.renderOrder = 6; m.add(o); }
    m.updateWorldMatrix(true, false);
    return { m, gond, mat, centre: new THREE.Vector3(0, -0.8, 0).applyMatrix4(m.matrixWorld) };
  });
  function animerCrane(i, k) {
    const c = listeCranes[i], e = Math.exp(-k * 1.1) * (1 - doux((k - 2.6) / 0.8));
    c.m.rotation.set(Math.sin(k * 5.2) * 0.42 * e, Math.sin(k * 3.1) * 0.5 * e, Math.sin(k * 4.3 + 1) * 0.16 * e);
    c.gond.rotation.x = k > 0.35 && k < 2.5 ? Math.abs(Math.sin((k - 0.35) * 8.8)) * 0.5 : 0;
    c.mat.uniforms.a.value = doux(k / 0.25) * (1 - doux((k - 2.4) / 0.9)) * (0.85 + 0.15 * Math.sin(temps * 31));
  }

  // ---------- Tombes : une main d'os sort de terre ----------
  const osMat = new THREE.MeshStandardMaterial({ color: "#d8ccb0", emissive: "#d8ccb0", emissiveIntensity: 0.035, roughness: 0.85, flatShading: true });
  const terreMat = new THREE.MeshStandardMaterial({ color: "#2b1d13", roughness: 1, flatShading: true });
  const geoMotte = new THREE.DodecahedronGeometry(1);
  const os = (l, r) => {
    const g = new THREE.Group(), t = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.72, l, 6), osMat); t.position.y = l / 2; g.add(t);
    for (const y of [0, l]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), osMat); b.position.y = y; g.add(b); }
    return g;
  };
  function creerMain() {
    const g = new THREE.Group(), bras = new THREE.Group(), poignet = new THREE.Group(), doigts = [];
    for (const s of [-1, 1]) { const o = os(0.52, 0.036); o.position.x = s * 0.045; o.rotation.z = -s * 0.03; bras.add(o); }
    poignet.position.y = 0.55; bras.add(poignet); g.add(bras);
    const carpe = new THREE.Mesh(new THREE.DodecahedronGeometry(0.062), osMat); carpe.scale.set(1.3, 0.8, 0.7); poignet.add(carpe);
    [[-0.075, 0.27, 0.95], [-0.025, 0.1, 1.08], [0.027, -0.06, 1], [0.078, -0.24, 0.8]].forEach(([x, z, l]) => {
      const m = os(0.17, 0.022); m.position.set(x * 0.6, 0.03, 0); m.rotation.z = z * 0.8; poignet.add(m);
      const ph = []; let parent = m, y = 0.18;
      for (const lo of [0.1, 0.075, 0.055]) { const a = new THREE.Group(); a.position.y = y; a.add(os(lo * l, 0.019)); parent.add(a); ph.push(a); parent = a; y = lo * l + 0.008; }
      doigts.push(ph);
    });
    const pouce = new THREE.Group(); pouce.position.set(-0.06, 0.03, 0.01); pouce.rotation.z = 0.95;
    const p1 = os(0.11, 0.022), p2 = new THREE.Group(); p2.position.y = 0.12; p2.add(os(0.075, 0.019)); p1.add(p2); pouce.add(p1); poignet.add(pouce);
    const bosse = new THREE.Mesh(geoMotte, terreMat); bosse.scale.set(0.24, 0.09, 0.2);
    const mottes = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(geoMotte, terreMat), a = Math.random() * TAU; m.scale.setScalar(0.018 + Math.random() * 0.035); m.userData = { a, v: 0.4 + Math.random() * 0.9, h: 1.5 + Math.random() * 1.9 }; return m; });
    const tout = new THREE.Group(); tout.add(g, bosse, ...mottes); tout.scale.setScalar(1.75); scene.add(tout);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { tout, g, bras, poignet, doigts, pouce, p2, bosse, mottes };
  }
  const listeTombes = tombes.map(([o, avance]) => {
    const dir = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.rotation.y), pied = o.position.clone().addScaledVector(dir, avance);
    pied.y = hauteur(pied.x, pied.z);
    return { o, pied, main: null, geste: 0, zone: new THREE.Box3().setFromObject(o).expandByScalar(0.08) };
  });
  function animerTombe(i, k, cam) {
    const t = listeTombes[i], m = t.main ??= creerMain(), fin = DUREE.tombe;
    m.tout.visible = true; m.tout.position.copy(t.pied);
    m.tout.rotation.y = Math.atan2(cam.position.x - t.pied.x, cam.position.z - t.pied.z) + (t.geste ? Math.PI : 0);
    const sortie = k < 0.55 ? doux(k / 0.55) * 0.62 + Math.sin(k * 34) * 0.012 : 0.62 + doux((k - 0.55) / 0.35) * 0.38, rentre = 1 - Math.pow(clamp((k - fin + 0.75) / 0.75, 0, 1), 2);
    m.g.position.y = -1.08 * (1 - sortie * rentre);
    const g = clamp((k - 0.9) / 0.3, 0, 1) * clamp((fin - 0.75 - k) / 0.25, 0, 1), plis = [0.12, 0.12, 0.12, 0.12];
    m.bras.rotation.set(0, 0, 0); m.poignet.rotation.set(0, 0, 0); m.pouce.rotation.x = 0; m.p2.rotation.z = 0;
    if (t.geste === 0) { m.bras.rotation.z = Math.sin((k - 0.9) * 8.5) * 0.2 * g; m.poignet.rotation.z = Math.sin((k - 0.9) * 8.5 - 0.7) * 0.42 * g; }
    else if (t.geste === 1) { plis.fill(0.12 + 1.45 * g); plis[1] = 0.03; m.p2.rotation.z = -1.2 * g; m.poignet.rotation.x = Math.sin(k * 5) * 0.07 * g; }
    else { plis.fill(0.12 + 1.45 * g); plis[0] = 0.1 + (0.5 + 0.5 * Math.sin((k - 0.9) * 7)) * 1.05 * g; m.p2.rotation.z = -0.9 * g; }
    // Doigts crispés à la sortie, puis ils s'ouvrent.
    const griffe = 0.85 * (1 - doux((k - 0.6) / 0.4));
    m.doigts.forEach((ph, n) => ph.forEach((a, j) => { a.rotation.x = plis[n] * (j ? 1.05 : 0.95) + griffe * (0.8 + n * 0.08); }));
    m.bosse.position.y = -0.09 * (1 - doux(k / 0.2)) - 0.1 * doux((k - fin + 0.5) / 0.5);
    for (const x of m.mottes) { const u = x.userData, y = u.h * k - 4.9 * k * k; x.visible = y > -0.04 && k < 1.2; x.position.set(Math.sin(u.a) * u.v * k + Math.sin(u.a) * 0.08, y, Math.cos(u.a) * u.v * k + Math.cos(u.a) * 0.08); }
  }

  // ---------- Bougies : cinq crânes, trois mèches chacun ----------
  // Angle de l'arc selon le nombre de joueurs assis, calculé pour qu'aucun siège ni le feu ne cache une bougie : il faut les cinq.
  const ARC = [-1.1, -1.1, -1.1, -1.14, -1.1, -0.74, -1.1, -0.88, -1.22, -1, -1.1];
  const flammeGeo = new THREE.PlaneGeometry(0.34, 0.44).translate(0, 0.14, 0), fumeeGeo = new THREE.PlaneGeometry(0.5, 1.5, 1, 1).translate(0, 0.75, 0);
  const bougies = Array.from({ length: 5 }, (_, i) => {
    const a = -1.1 + (i - 2) * 0.1, d = 6.15 + (i % 2) * 0.32, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const o = poser("skull_candle", x, z, Math.atan2(-x, 4 - z) + (i % 2 ? 0.25 : -0.2), 0.62);
    let m = null; o.traverse(q => { if (q.isMesh) m ??= q; });
    const lots = morceaux(m.geometry), feux = lots.filter(l => l.length < 90 && boite(m.geometry, l).getSize(new THREE.Vector3()).x < 0.1), geo = m.geometry;
    m.geometry = extrait(geo, lots.filter(l => !feux.includes(l)).flat());
    const u = { a: { value: 1 }, t: { value: 0 }, g: { value: i * 3.7 } }, uf = { k: { value: 1 }, t: u.t, g: u.g };
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: u,
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec2 v; uniform float a, t, g; void main(){ float y = v.y * 1.5 - .22; float x = (v.x - .5) * 2.; x += sin(t * 7. + g + y * 4.) * .07 * y + sin(t * 13. + g * 2.) * .03 * y;
        float l = .26 * sqrt(clamp(y / .22, 0., 1.)) * pow(clamp(1. - y / (.85 * max(a, .05)), 0., 1.), .7); float c = l > .001 ? 1. - smoothstep(l * .3, l + .02, abs(x)) : 0.;
        float halo = exp(-dot(vec2(x, (y - .3) * 1.1), vec2(x, (y - .3) * 1.1)) * 9.) * .22 * (1. - smoothstep(.7, 1., abs(x)));
        gl_FragColor = vec4((mix(vec3(1., .42, .08), vec3(1., .85, .5), c * (1. - y)) * c * 1.3 + vec3(1., .4, .1) * halo) * a, c * a); }`,
    });
    const fum = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: uf,
      vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: bruit + `varying vec2 v; uniform float k, t, g; void main(){ float y = v.y; float x = v.x - .5 + (nb(vec3(y * 4. - t * 1.3, g, t * .4)) - .5) * .55 * y;
        float l = .02 + y * .1; float f = exp(-x * x / (l * l)) * smoothstep(0., .05, y) * (1. - smoothstep(k * 1.6 - .25, k * 1.6, y)) * (1. - y) * (1. - smoothstep(.35, 1., k)); gl_FragColor = vec4(vec3(.32, .35, .4), f * .42); }`,
    });
    o.updateMatrixWorld(true);
    const feuxM = feux.map(l => { const b = boite(geo, l), f = new THREE.Mesh(flammeGeo, mat); f.position.set((b.min.x + b.max.x) / 2, b.min.y + 0.03, (b.min.z + b.max.z) / 2); f.renderOrder = 5; m.add(f); return f; });
    const fumee = new THREE.Mesh(fumeeGeo, fum); fumee.position.set(x, o.position.y + 0.62, z); fumee.renderOrder = 6; fumee.visible = false; scene.add(fumee);
    return { o, m, u, uf, feux: feuxM, fumee, eteinte: -99, centre: new THREE.Vector3(x, o.position.y + 0.4, z) };
  });
  const lampe = new THREE.PointLight("#ff9440", 5, 5.5, 2); scene.add(lampe);
  let arc = null;
  function disposer(n) {
    const base = ARC[Math.min(n, 10)]; if (base === arc) return;
    arc = base; lampe.position.set(Math.cos(base) * 5.9, 1.05, Math.sin(base) * 5.9);
    bougies.forEach((b, i) => {
      const a = base + (i - 2) * 0.1, d = 6.15 + (i % 2) * 0.32, x = Math.cos(a) * d, z = Math.sin(a) * d, y = hauteur(x, z);
      b.o.position.set(x, y, z); b.o.rotation.y = Math.atan2(-x, 4 - z) + (i % 2 ? 0.25 : -0.2); b.fumee.position.set(x, y + 0.62, z); b.centre.set(x, y + 0.4, z);
    });
  }
  disposer(4);
  let auBleu = () => {}, repos = -99;
  const allumee = b => temps - b.eteinte > DUREE_BOUGIE;

  // ---------- Arbres : on secoue, les corbeaux s'en vont ----------
  const m4 = new THREE.Matrix4(), tr = new THREE.Matrix4(), axe = new THREE.Vector3();
  function animerArbre(i, k) {
    const a = arbres[i], f = Math.exp(-k * 1.7) * (1 - doux((k - 3) / 1));
    axe.set(Math.cos(i * 2.4), 0, Math.sin(i * 2.4));
    m4.makeRotationAxis(axe, Math.sin(k * 19) * 0.05 * f).setPosition(a.x, a.y, a.z).multiply(tr.makeTranslation(-a.x, -a.y, -a.z)).multiply(a.m);
    a.inst.setMatrixAt(a.k, m4); a.inst.instanceMatrix.needsUpdate = true;
  }

  // ---------- Viser ----------
  const sphere = new THREE.Sphere(), touche = new THREE.Vector3();
  function viser(rayon) {
    const o = rayon.origin, d = rayon.direction, plat = d.x * d.x + d.z * d.z;
    let mieux = null, loin = Infinity;
    const garder = (dist, objet, x) => { if (dist < loin) { loin = dist; mieux = { objet, x }; } };
    for (const b of masques) if (rayon.intersectBox(b, touche)) garder(touche.distanceTo(o), null, 0);
    listeCranes.forEach((c, i) => { if (rayon.intersectSphere(sphere.set(c.centre, 0.55), touche)) garder(touche.distanceTo(o), "crane", i); });
    // Les crânes se touchent presque : c'est le plus près du curseur qui compte, pas le plus près de la caméra.
    let pres = 0.36, elue = -1;
    bougies.forEach((b, i) => { const e = rayon.distanceToPoint(b.centre); if (e < pres) { pres = e; elue = i; } });
    if (elue >= 0) garder(bougies[elue].centre.distanceTo(o), "bougie", elue);
    listeTombes.forEach((t, i) => { if (rayon.intersectBox(t.zone, touche)) garder(touche.distanceTo(o), "tombe", i); });
    if (plat > 1e-6) arbres.forEach((a, i) => {
      if (a.d > 19) return;
      const t = ((a.x - o.x) * d.x + (a.z - o.z) * d.z) / plat; if (t <= 0 || t > loin) return;
      const y = o.y + d.y * t - a.y; if (y < 0 || y > a.s * 3) return;
      if (Math.hypot(o.x + d.x * t - a.x, o.z + d.z * t - a.z) < 0.17 * a.s + 0.08) garder(t, "arbre", i);
    });
    return mieux?.objet ? mieux : null;
  }

  return {
    viser, disposer, surBleu(f) { auBleu = f; },
    NB_GESTES: 3,
    // x : numéro de l'objet, plus 100 fois le geste pour une tombe. Renvoie faux s'il est déjà en train de réagir.
    jouer(objet, x) {
      if (objet === "bougie") {
        const b = bougies[x]; if (!b || !allumee(b) || temps < repos) return false;
        b.eteinte = temps;
        if (bougies.every(q => !allumee(q))) { repos = temps + 11; for (const q of bougies) q.eteinte = temps + 2; auBleu(); }
        return true;
      }
      const i = objet === "tombe" ? x % 100 : x, liste = { crane: listeCranes, tombe: listeTombes, arbre: arbres }[objet];
      if (!liste?.[i] || actifs.has(objet + i)) return false;
      actifs.set(objet + i, { objet, i, t0: temps });
      if (objet === "tombe") listeTombes[i].geste = Math.floor(x / 100) % 3;
      if (objet === "arbre") { const a = arbres[i]; corbeaux.nuee(new THREE.Vector3(a.x, a.y + Math.min(3.4, a.s * 2.2), a.z), 20, temps, true); }
      return true;
    },
    position(objet, x) { return objet === "crane" ? listeCranes[x]?.centre : objet === "bougie" ? bougies[x]?.centre : objet === "tombe" ? listeTombes[x % 100]?.pied : arbres[x] && new THREE.Vector3(arbres[x].x, 3, arbres[x].z); },
    animer(t, dt, cam) {
      temps = t;
      for (const [cle, a] of actifs) {
        const k = t - a.t0, fini = k >= DUREE[a.objet];
        if (a.objet === "crane") animerCrane(a.i, fini ? 99 : k);
        else if (a.objet === "arbre") animerArbre(a.i, fini ? 99 : k);
        else if (fini) listeTombes[a.i].main.tout.visible = false;
        else animerTombe(a.i, k, cam);
        if (fini) actifs.delete(cle);
      }
      let lum = 0;
      for (const b of bougies) {
        const k = t - b.eteinte, v = b.u.a.value += ((allumee(b) ? 1 : 0) - b.u.a.value) * (1 - Math.exp(-(allumee(b) ? 3 : 16) * dt));
        lum += v; b.u.t.value = t;
        const cap = Math.atan2(cam.position.x - b.centre.x, cam.position.z - b.centre.z);
        for (const f of b.feux) { f.visible = v > 0.02; f.rotation.y = cap - b.o.rotation.y; }
        b.fumee.visible = k > 0 && k < 3.2; if (b.fumee.visible) { b.uf.k.value = k / 3.2; b.fumee.rotation.y = cap; }
      }
      lampe.intensity = lum * (1 + 0.12 * Math.sin(t * 8.3) * Math.sin(t * 3.1));
    },
  };
}
