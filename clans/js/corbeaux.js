// Les corbeaux : nuée qui emporte un joueur éliminé, corbeau perché à sa place, quelques-uns qui tournent au-dessus du feu.
import * as THREE from "three";

const TAU = Math.PI * 2;

// Silhouette d'oiseau en vol ; l'attribut "aile" (0 au corps, 1 au bout) sert au battement dans le shader.
function oiseau() {
  const v = [], a = [];
  const tri = (...p) => p.forEach(([x, y, z, w = 0]) => { v.push(x, y, z); a.push(w); });
  // Corps : fuseau à quatre faces, bec et queue.
  const av = [0, 0.02, 0.3], ar = [0, 0.01, -0.24], h = [0, 0.075, 0.04], b = [0, -0.06, 0.04], g = [-0.065, 0, 0.04], d = [0.065, 0, 0.04];
  for (const p of [av, ar]) { tri(p, h, g); tri(p, d, h); tri(p, b, d); tri(p, g, b); }
  tri([-0.02, 0.025, 0.29], [0.02, 0.025, 0.29], [0, 0, 0.41]);
  tri([0, 0.01, -0.18], [-0.1, 0, -0.43], [0.1, 0, -0.43]);
  for (const s of [-1, 1]) {
    tri([0, 0.03, 0.15], [s * 0.34, 0.03, 0.17, 0.5], [0, 0.03, -0.1]);
    tri([s * 0.34, 0.03, 0.17, 0.5], [s * 0.3, 0.03, -0.14, 0.45], [0, 0.03, -0.1]);
    tri([s * 0.34, 0.03, 0.17, 0.5], [s * 0.72, 0.03, 0.02, 1], [s * 0.3, 0.03, -0.14, 0.45]);
    // Rémiges : le bord déchiqueté qui fait « corbeau » et non « mouette ».
    tri([s * 0.72, 0.03, 0.02, 1], [s * 0.66, 0.03, -0.2, 0.95], [s * 0.5, 0.03, -0.08, 0.7]);
    tri([s * 0.55, 0.03, -0.05, 0.75], [s * 0.5, 0.03, -0.25, 0.72], [s * 0.36, 0.03, -0.1, 0.52]);
    tri([s * 0.4, 0.03, -0.08, 0.55], [s * 0.33, 0.03, -0.25, 0.5], [s * 0.2, 0.03, -0.1, 0.3]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
  geo.setAttribute("aile", new THREE.Float32BufferAttribute(a, 1));
  return geo;
}

function perchoir() {
  const g = new THREE.Group(), noir = new THREE.MeshStandardMaterial({ color: "#0b0b10", roughness: 0.55, flatShading: true });
  const corps = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1).scale(0.8, 0.95, 1.55), noir); corps.position.y = 0.26; corps.rotation.x = -0.5;
  const queue = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 4).scale(1, 1, 0.35), noir); queue.position.set(0, 0.13, -0.27); queue.rotation.x = -2.2;
  const tete = new THREE.Group(); tete.position.set(0, 0.43, 0.13);
  tete.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.095, 1), noir));
  const bec = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.17, 5), new THREE.MeshStandardMaterial({ color: "#1d1a1a", roughness: 0.4 })); bec.position.set(0, -0.01, 0.15); bec.rotation.x = Math.PI / 2; tete.add(bec);
  const oeil = new THREE.MeshBasicMaterial({ color: "#ff3a1c" });
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), oeil); o.position.set(s * 0.068, 0.025, 0.06); tete.add(o); }
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 4), noir); p.position.set(s * 0.05, 0.08, 0.02); g.add(p); }
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0).scale(0.28, 0.75, 1.75), noir); w.position.set(s * 0.115, 0.27, -0.05); w.rotation.x = -0.55; g.add(w); }
  g.add(corps, queue, tete);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { tete, ph: Math.random() * 9 };
  g.scale.setScalar(1.25);
  return g;
}

export function creerCorbeaux(scene, max) {
  const u = { t: { value: 0 }, brume: { value: 0.03 } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute float aile, phase; uniform float t; varying float vA; varying vec3 vP;
      void main(){ vec3 p = position; float b = sin(t * (13. + fract(phase) * 5.) + phase); float plane = smoothstep(-.4, .5, sin(t * 1.3 + phase * 2.));
        float k = b * mix(.35, 1., plane) + .12;
        p.y += aile * aile * k * .46 + aile * k * .16; p.x *= 1. - aile * abs(k) * .22;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); vP = w.xyz; vA = aile; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying float vA; varying vec3 vP; uniform float brume;
      void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); vec3 L = vec3(0., 1., 0.) - vP; float d = length(L);
        float feu = abs(dot(n, L / d)) * 5. / (1. + d * d * .9); float lune = pow(abs(n.y), 3.) * .006;
        vec3 c = vec3(.0012, .001, .0015) + vec3(.55, .17, .04) * feu * .10 + vec3(.35, .45, .7) * lune;
        gl_FragColor = vec4(mix(c, vec3(.002, .002, .003), 1. - exp(-pow(distance(cameraPosition, vP) * brume, 2.))), 1.); 
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geo = oiseau(), ph = new Float32Array(max);
  for (let i = 0; i < max; i++) ph[i] = Math.random() * 40;
  geo.setAttribute("phase", new THREE.InstancedBufferAttribute(ph, 1));
  const inst = new THREE.InstancedMesh(geo, mat, max);
  inst.frustumCulled = false; scene.add(inst);

  // Plumes qui retombent lentement.
  const nbPl = 40, geoPl = new THREE.PlaneGeometry(0.05, 0.24, 1, 3), plumes = new THREE.InstancedMesh(geoPl, new THREE.MeshStandardMaterial({ color: "#0c0c12", side: THREE.DoubleSide, roughness: 0.6 }), nbPl);
  plumes.frustumCulled = false; scene.add(plumes);
  const listePl = Array.from({ length: nbPl }, () => ({ vie: 0 }));

  const vols = Array.from({ length: max }, () => ({ actif: false, p: new THREE.Vector3(), v: new THREE.Vector3() }));
  const RONDE = 5;                 // ceux qui tournent en permanence, très haut
  for (let i = 0; i < RONDE; i++) vols[i] = { ...vols[i], actif: true, ronde: true, r: 5 + i * 1.7, h: 8 + i * 0.9, w: 0.16 + i * 0.02, o: i * 1.9 };
  const perches = new Set(), o = new THREE.Object3D(), cible = new THREE.Vector3(), rien = new THREE.Matrix4().makeScale(0, 0, 0);

  return {
    // fuite : ils s'arrachent d'un arbre et filent, sans le tourbillon des départs.
    nuee(centre, n, t, fuite = false) {
      let k = 0;
      for (const v of vols) {
        if (v.ronde || v.actif) continue;
        if (k++ >= n) break;
        const a = Math.random() * TAU, h = Math.random();
        v.actif = true; v.fuite = fuite; v.t0 = t + (fuite ? 0.1 + Math.random() * 0.5 : h * 1.0 + Math.random() * 0.85);
        v.c = centre.clone();
        { const e = fuite ? 0.4 + Math.random() * 0.9 : 0.32; v.p.set(centre.x + Math.cos(a) * e, centre.y - 0.75 + h * 1.5, centre.z + Math.sin(a) * e); }
        v.v.set(Math.cos(a) * (1.4 + Math.random() * 1.8), 0.6 + Math.random() * 1.8, Math.sin(a) * (1.4 + Math.random() * 1.8));
        v.sens = Math.random() < 0.75 ? 1 : -1; v.taille = 0.55 + Math.random() * 0.65; v.fin = 6.5 + Math.random() * 2.5;
        // La plupart partent vers la lune, quelques-uns foncent droit sur la caméra et passent au-dessus.
        // Chassés d'un arbre, ils passent tous au-dessus de la clairière : c'est là que le feu les éclaire.
        if (fuite) { v.taille = 1 + Math.random() * 0.6; v.but = new THREE.Vector3((Math.random() - 0.5) * 11, 2.9 + Math.random() * 1.6, 13); }
        else v.but = Math.random() < 0.72 ? new THREE.Vector3(-20 + Math.random() * 16, 15 + Math.random() * 9, -38 + Math.random() * 12) : new THREE.Vector3((Math.random() - 0.5) * 9, 3.6 + Math.random() * 3, 14);
      }
      let m = 0;
      for (const q of listePl) { if (q.vie > 0 || m++ > (fuite ? 5 : 24)) continue; q.vie = 7; q.t0 = t + 0.4 + Math.random() * 1.8; q.p = centre.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0.6 + Math.random() * 1.8, (Math.random() - 0.5) * 2)); q.ph = Math.random() * 9; }
    },
    percher(p, tour) { const c = perchoir(); c.position.copy(p); c.rotation.y = tour; scene.add(c); perches.add(c); return c; },
    retirer(c) { scene.remove(c); c.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); perches.delete(c); },
    animer(t, dt) {
      u.t.value = t;
      vols.forEach((v, i) => {
        if (!v.actif || (!v.ronde && t < v.t0)) { inst.setMatrixAt(i, rien); return; }
        if (v.ronde) {
          const a = t * v.w + v.o;
          v.p.set(Math.cos(a) * v.r, v.h + Math.sin(t * 0.4 + v.o) * 0.7, Math.sin(a) * v.r - 3);
          cible.set(-Math.sin(a), Math.cos(t * 0.4 + v.o) * 0.1, Math.cos(a)); o.scale.setScalar(0.85);
        } else {
          const age = t - v.t0;
          if (age > v.fin) { v.actif = false; inst.setMatrixAt(i, rien); return; }
          // D'abord un tourbillon autour du siège, puis tous filent vers la lune.
          const dx = v.p.x - v.c.x, dz = v.p.z - v.c.z, r = Math.hypot(dx, dz) + 0.01, k = Math.min(1, (age + (v.fuite ? 1.5 : 0)) / 3.1), tw = (1 - k) * 10;
          v.v.x += (-dz / r * tw * v.sens - dx / r * tw * 0.55 * Math.max(0, r - 0.6)) * dt;
          v.v.z += (dx / r * tw * v.sens - dz / r * tw * 0.55 * Math.max(0, r - 0.6)) * dt;
          v.v.y += ((v.fuite ? 0.1 : 1.25) - v.v.y * 0.4) * dt;
          if (k > 0.55) { cible.copy(v.but).sub(v.p).normalize().multiplyScalar(9); v.v.lerp(cible, 1 - Math.exp(-(k - 0.5) * 2.6 * dt)); }
          v.v.x += Math.sin(t * 5 + i) * 2 * dt; v.v.y += Math.cos(t * 6 + i * 2) * 2 * dt;
          v.p.addScaledVector(v.v, dt); if (v.p.y < 0.2) v.p.y = 0.2;
          cible.copy(v.v); o.scale.setScalar(v.taille * Math.min(1, age * 4 + 0.15));
        }
        o.position.copy(v.p); o.lookAt(cible.add(v.p)); o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      listePl.forEach((q, i) => {
        if (q.vie <= 0 || t < q.t0) { plumes.setMatrixAt(i, rien); return; }
        q.vie -= dt; q.p.y = Math.max(0.03, q.p.y - dt * 0.42); const pose = q.p.y <= 0.031;
        if (!pose) { q.p.x += Math.sin(t * 1.7 + q.ph) * dt * 0.5; q.p.z += Math.cos(t * 1.3 + q.ph) * dt * 0.4; }
        o.position.copy(q.p); o.rotation.set(pose ? -Math.PI / 2 : Math.sin(t * 1.7 + q.ph) * 0.9 - 1.2, q.ph, Math.cos(t * 1.7 + q.ph) * (pose ? 0 : 0.7)); o.scale.setScalar(Math.min(1, q.vie)); o.updateMatrix(); plumes.setMatrixAt(i, o.matrix);
      });
      plumes.instanceMatrix.needsUpdate = true;
      for (const c of perches) {
        // Mouvements de tête saccadés, comme un vrai corbeau.
        const k = Math.floor(t * 1.4 + c.userData.ph), s = Math.sin(k * 12.9898) * 43758.5; const a = (s - Math.floor(s) - 0.5) * 2;
        c.userData.tete.rotation.y += (a * 1.2 - c.userData.tete.rotation.y) * Math.min(1, dt * 16); c.userData.tete.rotation.z = a * 0.2;
      }
    },
  };
}
