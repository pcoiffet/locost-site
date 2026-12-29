// Le rôdeur : une grande forme à tête de crâne et bois de cerf, faite de géométries simples. Il ne bouge que quand on ne le voit pas.
import * as THREE from "three";

function silhouette(crane) {
  const g = new THREE.Group();
  const noir = new THREE.MeshStandardMaterial({ color: "#07070a", roughness: 1, flatShading: true });
  const os = new THREE.MeshStandardMaterial({ color: "#6f675a", roughness: 0.9, flatShading: true, emissive: "#15130f" });
  const branche = (de, a, r1, r2, mat) => {
    const p = new THREE.Vector3(...de), q = new THREE.Vector3(...a), d = q.clone().sub(p);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, d.length(), 6), mat);
    m.position.copy(p).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m);
  };
  // Manteau en lambeaux.
  const geo = new THREE.CylinderGeometry(0.2, 0.62, 2.7, 13, 7, true), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 5) * 0.12 + Math.sin(a * 3 + y * 3) * 0.08;
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k * 0.75);
    if (y < -1.3) p.setY(i, y + Math.abs(Math.sin(a * 6.5)) * 0.4);
  }
  geo.computeVertexNormals();
  const manteau = new THREE.Mesh(geo, noir); noir.side = THREE.DoubleSide; manteau.position.y = 1.4; g.add(manteau);
  const epaules = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1).scale(1.05, 0.55, 0.7), noir); epaules.position.set(0, 2.68, 0); g.add(epaules);
  for (const s of [-1, 1]) {
    branche([s * 0.36, 2.7, 0], [s * 0.6, 1.85, 0.12], 0.075, 0.05, noir);
    branche([s * 0.6, 1.85, 0.12], [s * 0.52, 0.95, 0.34], 0.05, 0.035, noir);
    for (let i = 0; i < 4; i++) branche([s * 0.52, 0.97, 0.34], [s * (0.44 + i * 0.07), 0.6, 0.38 + (i % 2) * 0.05], 0.018, 0.005, noir);
    // Bois.
    branche([s * 0.13, 3.3, 0], [s * 0.42, 3.75, -0.08], 0.038, 0.028, os);
    branche([s * 0.42, 3.75, -0.08], [s * 0.5, 4.35, 0.02], 0.028, 0.01, os);
    branche([s * 0.42, 3.75, -0.08], [s * 0.82, 4.05, 0.05], 0.024, 0.008, os);
    branche([s * 0.3, 3.55, -0.04], [s * 0.25, 3.95, 0.16], 0.02, 0.007, os);
    branche([s * 0.62, 3.9, -0.02], [s * 0.72, 4.35, 0], 0.016, 0.005, os);
  }
  const os2 = [], yeux = [];
  const boite = new THREE.Box3().setFromObject(crane), t = boite.getSize(new THREE.Vector3()), c = crane.clone(), e = 0.5 / t.y;
  c.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.onBeforeCompile = () => {}; m.material.color.set("#8c8478"); m.material.emissive.set("#ffc9a0"); m.material.emissiveMap = m.material.map; m.material.emissiveIntensity = 0.03; os2.push(m.material); } });
  c.position.set(0, 2.88 - boite.min.y * e, 0.12); c.scale.set(e * 0.85, e * 1.15, e); c.rotation.set(0, 0, 0); g.add(c);
  const lueur = new THREE.MeshBasicMaterial({ color: "#ff5a26", transparent: true });
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), lueur); o.position.set(s * 0.1, 3.14, 0.31); g.add(o); yeux.push(o); }
  // Orbites vides, visibles de près.
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8).scale(1, 1.15, 0.45), new THREE.MeshBasicMaterial({ color: "#020101" })); o.position.set(s * 0.1, 3.14, 0.285); g.add(o); }
  g.userData = { os2, yeux };
  g.visible = false;
  return g;
}

export function creerRodeur(scene, crane) {
  const formes = Array.from({ length: 5 }, () => { const g = silhouette(crane); scene.add(g); return { g, jusqua: 0, vu: 0, fuit: false }; });
  const v = new THREE.Vector3(), d = new THREE.Vector3();
  let auVu = () => {}, face = null, t = 0;
  return {
    surVu(f) { auVu = f; },
    // Une ou plusieurs formes, à des positions données, pour une durée. fuit : disparaît dès qu'on la fixe.
    montrer(places, duree, fuit = false) { places.slice(0, formes.length).forEach((p, i) => { const f = formes[i]; f.g.position.copy(p); f.g.scale.setScalar(p.ech || 1); f.g.visible = true; f.g.userData.os2.forEach(m => { m.emissiveIntensity = p.lueur || 0.03; }); f.jusqua = t + duree; f.vu = 0; f.fuit = fuit; }); },
    cacher() { formes.forEach(f => { f.g.visible = false; }); face = null; },
    visageAFace(duree) { face = t + duree; const u = formes[4].g.userData; u.os2.forEach(m => { m.emissiveIntensity = 0.13; }); u.yeux.forEach(o => o.scale.setScalar(0.42)); },
    animer(temps, dt, cam) {
      t = temps;
      if (face) {
        const f = formes[4];
        if (t > face) { f.g.visible = false; face = null; }
        else { cam.getWorldDirection(d); f.g.visible = true; f.jusqua = face; f.fuit = false; f.g.scale.setScalar(1); f.g.position.copy(cam.position).addScaledVector(d, 1.0 + Math.sin(t * 70) * 0.03); f.g.position.y = cam.position.y - 3.13 + d.y; f.g.lookAt(cam.position.x, f.g.position.y, cam.position.z); return; }
      }
      for (const f of formes) {
        if (!f.g.visible) continue;
        if (t > f.jusqua) { f.g.visible = false; continue; }
        f.g.lookAt(cam.position.x, f.g.position.y, cam.position.z);
        if (f.fuit) {
          v.copy(f.g.position).setY(2.6).sub(cam.position).normalize(); cam.getWorldDirection(d);
          if (v.dot(d) > 0.955) f.vu += dt; 
          if (f.vu > 0.9) { f.g.visible = false; auVu(f.g.position); }
        }
      }
    },
  };
}
