// Mises en scène 3D du loup-garou, posées sur la scène du jeu des clans : flammes du bûcher, brume du poison,
// éclair du fusil, sang des griffes, anneaux sous les pieds, feu d'artifice de fin. Ne connaît pas les règles.
import * as THREE from "three";

export function creerMises(scene) {
  const monde = scene.monde, mobile = scene.mobile;
  // Une tache douce, blanche : chaque particule la teinte.
  const tache = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, "rgba(255,255,255,1)"); d.addColorStop(0.35, "rgba(255,255,255,0.55)"); d.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = d; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const parts = [], lumieres = [], emetteurs = [], restes = [], objets = [];
  let maintenant = 0, avant = 0;
  const R = (a, b) => a + Math.random() * (b - a);

  function particule(p, { couleur, taille = 0.5, vie = 1, v = new THREE.Vector3(0, 1, 0), croit = 1.6, add = true, opacite = 1 }) {
    if (parts.length > (mobile ? 260 : 600)) return;
    const m = new THREE.SpriteMaterial({ map: tache, color: couleur, transparent: true, depthWrite: false, opacity: 0, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true });
    const s = new THREE.Sprite(m); s.position.copy(p); s.scale.setScalar(taille);
    monde.add(s);
    parts.push({ s, t0: maintenant, vie, v, taille, croit, opacite });
  }
  function lumiere(p, couleur, force, vie, forme = k => 1 - k) {
    const l = new THREE.PointLight(couleur, 0, 9, 1.6); l.position.copy(p); monde.add(l);
    lumieres.push({ l, t0: maintenant, vie, force, forme });
  }
  // Nombre de particules à émettre cette image pour un débit donné (par seconde), indépendant des images par seconde.
  const debit = (parSeconde, dt) => { const x = parSeconde * dt * (mobile ? 0.5 : 1); return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); };
  // Appelle f(k, dt) chaque image pendant `duree` secondes (k de 0 à 1), après `retard`.
  function pendant(duree, f, retard = 0) { emetteurs.push({ t0: maintenant + retard, duree, f }); }
  const pied = id => scene.position(id)?.clone();

  // ---------- Morts ----------

  function bucher(id) {
    const p = pied(id); if (!p) return;
    lumiere(p.clone().setY(1.1), 0xff7a2a, 14, 5.2, k => Math.min(1, k * 6) * (1 - k) * (0.8 + Math.random() * 0.4));
    pendant(4.4, (k, dt) => {
      const f = Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5) * (1 - Math.max(0, k - 0.75) * 4);
      for (let i = debit(150 * f, dt); i > 0; i--) {
        const a = Math.random() * 6.283, r = R(0.1, 0.55);
        particule(p.clone().add(new THREE.Vector3(Math.cos(a) * r, R(0, 0.4), Math.sin(a) * r)),
          { couleur: new THREE.Color().setHSL(R(0.02, 0.09), 1, R(0.5, 0.62)), taille: R(0.5, 1.1), vie: R(0.6, 1.2), v: new THREE.Vector3(R(-0.2, 0.2), R(1.4, 2.8), R(-0.2, 0.2)), croit: 0.35, opacite: 0.6 });
      }
      for (let i = debit(14, dt); i > 0; i--) particule(p.clone().setY(R(0.6, 1.6)), { couleur: 0xffc47a, taille: 0.06, vie: R(1, 1.8), v: new THREE.Vector3(R(-0.6, 0.6), R(1.5, 3), R(-0.6, 0.6)), croit: 1 });
    });
    pendant(3.5, (k, dt) => { for (let i = debit(9, dt); i > 0; i--) particule(p.clone().setY(R(1.2, 2)), { couleur: 0x2a2622, taille: R(0.7, 1.1), vie: R(2, 3), v: new THREE.Vector3(R(-0.15, 0.15), R(0.5, 0.9), R(-0.15, 0.15)), croit: 2.4, add: false, opacite: 0.55 }); }, 1.6);
    tacher(id, 0x050302, 0.9, 0.85);
  }

  function poison(id) {
    const p = pied(id); if (!p) return;
    lumiere(p.clone().setY(1.2), 0x5dff6a, 1.8, 4.5, k => Math.sin(k * Math.PI));
    pendant(3.8, (k, dt) => {
      for (let i = debit(30, dt); i > 0; i--) {
        const a = Math.random() * 6.283, r = R(0.15, 0.6);
        particule(p.clone().add(new THREE.Vector3(Math.cos(a) * r, R(0.3, 1.5), Math.sin(a) * r)),
          { couleur: new THREE.Color().setHSL(R(0.28, 0.36), 0.9, R(0.35, 0.5)), taille: R(0.4, 0.8), vie: R(1.4, 2.4), v: new THREE.Vector3(R(-0.1, 0.1), R(0.25, 0.6), R(-0.1, 0.1)), croit: 2, opacite: 0.24 });
      }
    });
    tacher(id, 0x0c2a08, 0.7, 0.6);
  }

  function griffes(id) {
    const p = pied(id); if (!p) return;
    tacher(id, 0x3a0206, 1.1, 0.85);
    for (let i = 0; i < 14; i++) particule(p.clone().setY(R(0.6, 1.3)), { couleur: 0x8a0a0a, taille: R(0.05, 0.12), vie: R(0.5, 0.9), v: new THREE.Vector3(R(-1.4, 1.4), R(0.5, 2), R(-1.4, 1.4)), croit: 0.6, add: false });
  }

  // Le coup de fusil : éclair et fumée chez le tireur, poussière chez la cible.
  function tir(tireur, cible) {
    const a = pied(tireur), b = pied(cible);
    if (a) {
      const bout = a.clone().setY(1.35).add(b ? b.clone().sub(a).setY(0).normalize().multiplyScalar(0.6) : new THREE.Vector3());
      lumiere(bout, 0xfff0c0, 40, 0.18, k => (1 - k) * (1 - k));
      particule(bout, { couleur: 0xffe7a0, taille: 0.9, vie: 0.12, v: new THREE.Vector3(), croit: 0.5 });
      for (let i = 0; i < 8; i++) particule(bout.clone(), { couleur: 0x8a857d, taille: R(0.3, 0.5), vie: R(1.4, 2.4), v: new THREE.Vector3(R(-0.3, 0.3), R(0.2, 0.6), R(-0.3, 0.3)), croit: 3, add: false, opacite: 0.45 });
    }
    if (b) for (let i = 0; i < 10; i++) particule(b.clone().setY(R(0.9, 1.5)), { couleur: 0xb8ad9a, taille: R(0.15, 0.3), vie: R(0.6, 1.2), v: new THREE.Vector3(R(-0.8, 0.8), R(0, 0.9), R(-0.8, 0.8)), croit: 2.5, add: false, opacite: 0.6 });
  }

  // Une tache au sol sous un joueur (sang, cendre, poison), jusqu'à la fin de la partie.
  function tacher(id, couleur, taille, opacite) {
    const p = pied(id); if (!p) return;
    const m = new THREE.Mesh(new THREE.CircleGeometry(taille, 24), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.copy(p).setY(p.y + 0.03); m.scale.setScalar(0.01);
    monde.add(m); restes.push(m);
    pendant(0.8, k => { m.scale.setScalar(0.2 + 0.8 * Math.sqrt(k)); m.material.opacity = opacite * k; });
  }

  // ---------- Anneaux sous les pieds (accusé, vision) ----------

  const anneaux = new Map();
  function anneau(id, couleur) {
    let a = anneaux.get(id);
    if (!couleur) { if (a) a.voulu = 0; return; }
    if (!a) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.95, 40), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; monde.add(m);
      a = { m, k: 0, voulu: 1, id }; anneaux.set(id, a);
    }
    a.m.material.color.set(couleur); a.voulu = 1;
  }

  // ---------- La lanterne du maire ----------

  // Une petite lanterne dorée qui flotte à côté de sa tête. Un seul maire à la fois.
  let porte = null;
  const lanterne3d = (() => {
    const g = new THREE.Group(), or = new THREE.MeshStandardMaterial({ color: 0x9a6a1c, metalness: 0.7, roughness: 0.4, emissive: 0x3a2204 });
    const verre = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.17, 6), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
    const toit = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.11, 6), or); toit.position.y = 0.14;
    const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.035, 6), or); pied.position.y = -0.1;
    const anse = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16), or); anse.position.y = 0.23;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tache, color: 0xffb648, transparent: true, depthWrite: false, opacity: 0.5, blending: THREE.AdditiveBlending })); halo.scale.setScalar(0.8);
    const l = new THREE.PointLight(0xffc060, 1.6, 4, 1.8);
    g.add(verre, toit, pied, anse, halo, l); g.visible = false; monde.add(g);
    return g;
  })();
  function lanterne(id) { porte = id; if (!id) lanterne3d.visible = false; }

  // ---------- Cupidon : la flèche, le fil rose, le cœur brisé ----------

  const ROSE = () => new THREE.Color().setHSL(R(0.92, 0.98), 1, R(0.58, 0.75));
  const formeCoeur = (() => {
    const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(-0.7, 0, -0.55, 0.55, -0.24, 0.5); s.bezierCurveTo(-0.08, 0.48, 0, 0.34, 0, 0.24);
    s.bezierCurveTo(0, 0.34, 0.08, 0.48, 0.24, 0.5); s.bezierCurveTo(0.55, 0.55, 0.7, 0, 0, -0.5); return s;
  })();
  const enleverApres = (o, s) => setTimeout(() => monde.remove(o), s * 1000);
  // La poitrine d'un joueur ; pour moi, un peu devant la caméra.
  function buste(id, h = 1.25) {
    const p = pied(id); if (!p) return null;
    const n = Math.hypot(p.x, p.z) || 1, k = scene.estMoi(id) ? 0.9 : 0;
    return new THREE.Vector3(p.x - p.x / n * k, h - k * 0.25, p.z - p.z / n * k);
  }
  function eclatRose(p, n = 16) {
    lumiere(p.clone(), 0xff6f9c, 5, 1.2);
    for (let i = 0; i < n; i++) particule(p.clone(), { couleur: ROSE(), taille: R(0.08, 0.2), vie: R(0.7, 1.5), v: new THREE.Vector3(R(-1, 1), R(0, 1.4), R(-1, 1)), croit: 0.5 });
  }
  function fleche(de, vers, retard = 0) {
    const a = buste(de, 1.4), b = buste(vers); if (!a || !b) return;
    if (de === vers) return pendant(0.3, () => eclatRose(b, 2), retard);
    const g = new THREE.Group(), rose = new THREE.MeshBasicMaterial({ color: 0xff5f8f, side: THREE.DoubleSide });
    const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.85, 5), new THREE.MeshBasicMaterial({ color: 0xffd9e4 })); tige.rotation.x = Math.PI / 2;
    const pointe = new THREE.Mesh(new THREE.ShapeGeometry(formeCoeur), rose); pointe.scale.setScalar(0.2); pointe.position.z = 0.48; pointe.rotation.x = Math.PI / 2;
    g.add(tige, pointe); g.visible = false; monde.add(g); objets.push(g);
    const c = a.clone().lerp(b, 0.5).setY(Math.max(a.y, b.y) + 0.9), q = new THREE.Vector3();
    const courbe = (k, o) => o.set(0, 0, 0).addScaledVector(a, (1 - k) * (1 - k)).addScaledVector(c, 2 * k * (1 - k)).addScaledVector(b, k * k);
    pendant(0.9, k => {
      g.visible = true; courbe(k, g.position); g.lookAt(courbe(k + 0.03, q));
      particule(g.position.clone(), { couleur: 0xff7aa8, taille: 0.16, vie: 0.7, v: new THREE.Vector3(0, 0.1, 0), croit: 0.4, opacite: 0.8 });
    }, retard);
    setTimeout(() => { if (g.parent) { monde.remove(g); eclatRose(b); } }, (retard + 0.92) * 1000);
  }
  // Le fil qui relie les amoureux, souple, avec une lueur qui le parcourt ; seuls eux et Cupidon le voient.
  const N_FIL = 40;
  let fil = null;
  function lien(a, b) {
    const cle = a && b ? a + b : "";
    if ((fil?.cle || "") === cle) return;
    if (fil) { monde.remove(fil.m, fil.halo); fil.m.geometry.dispose(); fil.m.material.dispose(); fil.halo.material.dispose(); fil = null; }
    if (!cle) return;
    const g = new THREE.BufferGeometry(), ix = [];
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N_FIL * 6), 3));
    for (let i = 0; i < N_FIL - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff5f8f, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tache, color: 0xff7aa8, transparent: true, depthWrite: false, opacity: 0.8, blending: THREE.AdditiveBlending })); halo.scale.setScalar(0.35);
    monde.add(m, halo); fil = { cle, a, b, m, halo };
  }
  function ticFil(t) {
    const a = buste(fil.a, 1.1), b = buste(fil.b, 1.1);
    fil.m.visible = fil.halo.visible = !!(a && b);
    if (!a || !b) return;
    const v = fil.m.geometry.attributes.position, p = new THREE.Vector3(), creux = Math.min(0.45, a.distanceTo(b) * 0.09);
    const point = k => { const s = Math.sin(k * Math.PI); p.lerpVectors(a, b, k); p.y += s * (Math.sin(t * 1.7 + k * 9) * 0.035 - creux); };
    for (let i = 0; i < N_FIL; i++) { point(i / (N_FIL - 1)); v.setXYZ(i * 2, p.x, p.y + 0.012, p.z); v.setXYZ(i * 2 + 1, p.x, p.y - 0.012, p.z); }
    v.needsUpdate = true; point((t * 0.22) % 1); fil.halo.position.copy(p);
    fil.m.material.opacity = 0.6 + 0.25 * Math.sin(t * 3);
  }
  // Mort de chagrin : un cœur bat au-dessus de la tête, se fend, et ses deux moitiés tombent.
  function coeurBrise(id) {
    const p = buste(id, 2.75); if (!p) return;
    const g = new THREE.Group(), moities = [-1, 1].map(s => {
      // Une moitié = la forme entière dont l'autre côté est rabattu sur une cassure en zigzag.
      const geo = new THREE.ShapeGeometry(formeCoeur, 12), a = geo.attributes.position;
      for (let i = 0; i < a.count; i++) { const z = Math.sin(a.getY(i) * 22) * 0.05; if ((a.getX(i) - z) * s < 0) a.setX(i, z); }
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff3f6e, transparent: true, side: THREE.DoubleSide }));
      g.add(m); return [m, s];
    });
    g.position.copy(p); g.scale.setScalar(0.001); monde.add(g); objets.push(g); enleverApres(g, 4.6);
    lumiere(p.clone(), 0xff4f7e, 4, 4);
    pendant(4.4, k => {
      const bat = 1 + 0.18 * Math.max(0, Math.sin(k * 34)) * Math.max(0, 1 - k * 2.4), f = Math.max(0, (k - 0.42) / 0.58);
      g.quaternion.copy(scene.camera.quaternion); g.scale.setScalar(0.62 * bat * Math.min(1, k * 12));
      for (const [m, s] of moities) { m.position.set(s * (0.05 * Math.min(1, f * 10) + f * 0.35), -f * f * 1.6, 0); m.rotation.z = -s * f * 0.9; m.material.opacity = 1 - f * f; }
    });
  }
  // Victoire des amoureux : des cœurs qui montent de partout.
  function pluieDeCoeurs() {
    scene.feu(1.4, 0, 1.5);
    lumiere(new THREE.Vector3(0, 2.4, 0), 0xff6f9c, 9, 7, k => Math.sin(k * Math.PI));
    const geo = new THREE.ShapeGeometry(formeCoeur, 8);
    for (let i = 0; i < (mobile ? 16 : 34); i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: ROSE(), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      const a = Math.random() * 6.283, r = R(0.4, 3.4), ph = Math.random() * 9;
      m.scale.setScalar(R(0.12, 0.34)); monde.add(m); objets.push(m); enleverApres(m, 9);
      pendant(4, k => { m.position.set(Math.cos(a) * r + Math.sin(k * 7 + ph) * 0.2, 0.3 + k * 4.4, Math.sin(a) * r); m.quaternion.copy(scene.camera.quaternion); m.material.opacity = Math.sin(k * Math.PI); }, R(0, 4));
    }
    setTimeout(() => scene.feu(1, 0, 3), 7000);
  }

  // ---------- Salvateur, Idiot ----------

  // Un dôme bleu pâle autour du protégé (affiché chez le seul salvateur).
  let dome = null;
  function bouclier(id) {
    if ((dome?.id || null) === (id || null)) return;
    if (dome) { monde.remove(dome.m); dome.m.geometry.dispose(); dome.m.material.dispose(); dome = null; }
    const p = id && pied(id); if (!p) return;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.15, 28, 18), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader: "varying vec3 n, v, p; void main(){ vec4 w = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -w.xyz; p = position; gl_Position = projectionMatrix * w; }",
      fragmentShader: "varying vec3 n, v, p; uniform float t, k; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.2), o = .5 + .5 * sin(p.y * 16. - t * 3.); gl_FragColor = vec4(vec3(.35, .62, 1.) * (f * .9 + o * .07) * k, 1.); }",
    }));
    m.position.copy(p).setY(0.95); monde.add(m); dome = { id, m, t0: maintenant };
    lumiere(p.clone().setY(1.6), 0x7fb4ff, 3, 2.4, k => Math.sin(k * Math.PI));
  }
  // Le bonnet d'âne, accroché à la tête : il suit tous ses mouvements.
  const bonnets = new Map();
  function bonnet(id) {
    if (bonnets.has(id)) return;
    const tete = scene.corps(id)?.getObjectByName("head"); if (!tete) return;
    const g = new THREE.Group(), papier = new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.9, emissive: 0x2a2418 }), dedans = new THREE.MeshStandardMaterial({ color: 0xc98a8a, roughness: 0.9 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.15, 14), papier); cone.position.y = 1.45; g.add(cone);
    for (const s of [-1, 1]) {
      const o = new THREE.Group(), e = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8).scale(0.75, 2.4, 0.4), papier), i = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8).scale(0.7, 2.4, 0.4), dedans);
      i.position.z = 0.045; o.add(e, i); o.position.set(s * 0.58, 1.4, 0); o.rotation.z = -s * 0.6; g.add(o);
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; }); tete.add(g); bonnets.set(id, g);
  }

  // ---------- Fin de partie ----------

  function feuDeJoie() {
    scene.feu(2.2, 0, 1.2);
    for (let i = 0; i < 6; i++) setTimeout(() => scene.gerbe(R(-0.3, 0.3), R(-0.3, 0.3)), i * 380);
    lumiere(new THREE.Vector3(0, 2, 0), 0xffb35a, 10, 6, k => Math.sin(Math.min(1, k * 3) * Math.PI * 0.5) * (1 - k));
    // Pluie dorée : des étincelles qui montent haut, puis retombent doucement.
    pendant(5, (k, dt) => {
      for (let i = debit(90, dt); i > 0; i--) particule(new THREE.Vector3(R(-0.4, 0.4), 1, R(-0.4, 0.4)),
        { couleur: new THREE.Color().setHSL(R(0.09, 0.14), 1, R(0.55, 0.7)), taille: R(0.07, 0.14), vie: R(2.2, 3.4), v: new THREE.Vector3(R(-1.6, 1.6), R(3.5, 6), R(-1.6, 1.6)), croit: 0.6 });
    });
    setTimeout(() => scene.feu(1, 0, 3), 6000);
  }
  function nuitDesLoups() {
    scene.lune(16); scene.feu(0.25, 0, 1.5); scene.yeux(10, 9);
    lumiere(new THREE.Vector3(0, 3, 0), 0xff2020, 5, 8, k => Math.sin(Math.min(1, k * 4) * Math.PI * 0.5) * (1 - k * k));
    pendant(6, (k, dt) => { for (let i = debit(14, dt); i > 0; i--) { const a = Math.random() * 6.283, r = R(2, 6); particule(new THREE.Vector3(Math.cos(a) * r, R(0.1, 0.5), Math.sin(a) * r), { couleur: 0x5a0808, taille: R(1.2, 2.2), vie: R(2.5, 4), v: new THREE.Vector3(0, R(0.05, 0.2), 0), croit: 1.5, add: false, opacite: 0.35 }); } });
    setTimeout(() => scene.feu(1, 0, 3), 8000);
  }

  function nettoyer() {
    for (const o of objets) monde.remove(o);
    objets.length = 0; lien(null); bouclier(null);
    for (const b of bonnets.values()) b.removeFromParent();
    bonnets.clear();
    for (const m of restes) { monde.remove(m); m.geometry.dispose(); m.material.dispose(); }
    restes.length = 0;
    for (const a of anneaux.values()) a.voulu = 0;
  }

  // ---------- Boucle ----------

  function tic(t) {
    maintenant = t; const dt = Math.min(0.1, Math.max(0, t - avant)); avant = t;
    for (let i = emetteurs.length - 1; i >= 0; i--) {
      const e = emetteurs[i], k = (t - e.t0) / e.duree;
      if (k < 0) continue;
      if (k >= 1) { emetteurs.splice(i, 1); continue; }
      e.f(k, dt);
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const x = parts[i], k = (t - x.t0) / x.vie;
      if (k >= 1) { monde.remove(x.s); x.s.material.dispose(); parts.splice(i, 1); continue; }
      x.s.position.addScaledVector(x.v, dt);
      x.s.scale.setScalar(x.taille * (1 + (x.croit - 1) * k));
      x.s.material.opacity = x.opacite * Math.min(1, k * 8) * (1 - k);
    }
    for (let i = lumieres.length - 1; i >= 0; i--) {
      const x = lumieres[i], k = (t - x.t0) / x.vie;
      if (k >= 1) { monde.remove(x.l); x.l.dispose(); lumieres.splice(i, 1); continue; }
      x.l.intensity = x.force * Math.max(0, x.forme(k));
    }
    if (fil) ticFil(t);
    if (dome) { const u = dome.m.material.uniforms; u.t.value = t; u.k.value = Math.min(1, (t - dome.t0) * 1.4) * (0.85 + 0.15 * Math.sin(t * 2)); }
    const pm = porte && scene.position(porte);
    if (pm) {
      // À droite de sa tête vu du feu, un peu en avant.
      const n = Math.hypot(pm.x, pm.z) || 1, ux = -pm.x / n, uz = -pm.z / n;
      lanterne3d.visible = !scene.estMoi?.(porte);
      lanterne3d.position.set(pm.x + uz * 0.85 + ux * 0.25, 2.15 + Math.sin(t * 1.4) * 0.06, pm.z - ux * 0.85 + uz * 0.25);
      lanterne3d.rotation.set(Math.sin(t * 1.1) * 0.1, t * 0.4, Math.cos(t * 0.9) * 0.1);
    }
    for (const [id, a] of anneaux) {
      a.k += (a.voulu - a.k) * Math.min(1, dt * 4);
      const p = scene.position(id);
      if (!p || a.voulu === 0 && a.k < 0.01) { monde.remove(a.m); a.m.geometry.dispose(); a.m.material.dispose(); anneaux.delete(id); continue; }
      a.m.position.set(p.x, p.y + 0.05, p.z);
      a.m.material.opacity = a.k * (0.55 + 0.3 * Math.sin(t * 5));
      a.m.scale.setScalar(1 + 0.06 * Math.sin(t * 5));
    }
  }

  return { fleche, lien, coeurBrise, pluieDeCoeurs, bouclier, bonnet, lanterne, bucher, poison, griffes, tir, tacher, anneau, feuDeJoie, nuitDesLoups, nettoyer, tic };
}
