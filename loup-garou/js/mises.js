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
  const parts = [], lumieres = [], emetteurs = [], restes = [];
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

  return { lanterne, bucher, poison, griffes, tir, tacher, anneau, feuDeJoie, nuitDesLoups, nettoyer, tic };
}
