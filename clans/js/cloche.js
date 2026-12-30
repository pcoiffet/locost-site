// La vieille cloche pendue au-dessus de mon siège : le buzzer. Elle suit mon regard, donc reste à portée de clic ;
// une fois sonnée, elle remonte dans les branches jusqu'au prochain tour de feu. Aucune règle ici : jeu.js décide.
import * as THREE from "three";

const vers = (a, b, v, dt) => a + (b - a) * (1 - Math.exp(-v * dt));

export function creerCloche(scene) {
  const g = new THREE.Group(), balancier = new THREE.Group(), battant = new THREE.Group();
  const bronze = new THREE.MeshStandardMaterial({ color: "#8a6a3a", emissive: "#5a3818", emissiveIntensity: 0.9, roughness: 0.5, metalness: 0.35, side: THREE.DoubleSide });
  const patine = new THREE.MeshStandardMaterial({ color: "#4f5a48", emissive: "#2a3226", roughness: 0.9 });
  const corde = new THREE.MeshStandardMaterial({ color: "#6b5236", emissive: "#1c140c", roughness: 1 });
  const fer = new THREE.MeshStandardMaterial({ color: "#2a2623", emissive: "#0c0a09", roughness: 0.8 });
  const bois = new THREE.MeshStandardMaterial({ color: "#4a3422", emissive: "#160e08", roughness: 1, flatShading: true });
  // Profil d'une vraie cloche : cerveau arrondi, taille, puis la pince qui s'évase. Hauteur 1, l'origine est à l'attache.
  const profil = [[0, 0], [0.13, -0.005], [0.22, -0.04], [0.265, -0.11], [0.285, -0.24], [0.305, -0.42], [0.345, -0.6], [0.41, -0.75], [0.485, -0.85], [0.5, -0.89], [0.47, -0.9], [0.43, -0.86], [0.33, -0.7], [0.27, -0.45], [0.24, -0.15], [0, -0.08]];
  const robe = new THREE.Mesh(new THREE.LatheGeometry(profil.map(([x, y]) => new THREE.Vector2(x, y)), 36), bronze);
  balancier.add(robe);
  for (const [r, y, e] of [[0.29, -0.2, 0.012], [0.3, -0.25, 0.008], [0.425, -0.745, 0.014], [0.455, -0.79, 0.009]]) { const a = new THREE.Mesh(new THREE.TorusGeometry(r, e, 6, 40).rotateX(Math.PI / 2), y < -0.5 ? patine : bronze); a.position.y = y; balancier.add(a); }
  const anse = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.026, 8, 16), fer); anse.position.y = 0.05; balancier.add(anse);
  const joug = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.11, 0.13, 4, 1, 1), bois); joug.position.y = 0.16; balancier.add(joug);
  const tige = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 6), fer); tige.position.y = -0.36; battant.add(tige);
  const boule = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), fer); boule.position.y = -0.76; battant.add(boule);
  const tirant = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 5), corde); tirant.position.y = -0.98; battant.add(tirant);
  const noeud = new THREE.Mesh(new THREE.IcosahedronGeometry(0.036, 0), corde); noeud.position.y = -1.14; battant.add(noeud);
  battant.position.y = -0.1; balancier.add(battant); g.add(balancier);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 7, 5), corde); c.position.set(s * 0.3, 3.68, 0); g.add(c); }
  g.visible = false; scene.add(g);

  const HAUT = 1.35, dec = new THREE.Vector3(), centre = new THREE.Vector3(), sphere = new THREE.Sphere(), touche = new THREE.Vector3();
  let voulue = false, sortie = 0, t0 = -99, force = 0, temps = 0, yawAvant = 0, elan = 0, vise = 0, survol = false, echelle = 1;
  return {
    montrer(v) { voulue = v; },
    survoler(v) { survol = v; },
    // Un coup de cloche : fort quand c'est moi, un simple frisson quand un autre sonne la sienne.
    sonner(f = 1) { t0 = temps; force = f; },
    viser(rayon) { return g.visible && sortie > 0.6 && !!rayon.intersectSphere(sphere.set(centre, echelle * 0.62), touche); },
    // Point sous la cloche, pour y accrocher son étiquette ; nul quand elle est remontée.
    pied(cam) { if (!g.visible || sortie < 0.9) return null; dec.copy(centre); dec.y -= echelle * 0.72; dec.project(cam); return { x: (dec.x + 1) / 2 * innerWidth, y: (1 - dec.y) / 2 * innerHeight }; },
    animer(t, dt, cam, yaw) {
      temps = t;
      // Elle attend d'avoir fini de sonner avant de remonter.
      sortie = vers(sortie, voulue || t - t0 < 2.6 && force === 1 ? 1 : 0, voulue ? 2.4 : 1.6, dt);
      g.visible = sortie > 0.01; if (!g.visible) return;
      const portrait = innerWidth < innerHeight, d = 1.9, h = d * Math.tan(cam.fov * Math.PI / 360), l = h * cam.aspect;
      echelle = 2 * h * (portrait ? 0.095 : 0.15) / HAUT;
      const px = portrait ? 0.76 : Math.max(0.5, 1 - 0.36 / cam.aspect), py = (portrait ? 0.5 : 0.72) + (1 - sortie) * 1.1;
      dec.set(px * l, py * h, -d).applyQuaternion(cam.quaternion); g.position.copy(cam.position).add(dec); g.scale.setScalar(echelle); g.rotation.y = yaw - 0.35;
      const k = t - t0, a = force * Math.exp(-k * 0.75);
      elan = vers(elan, THREE.MathUtils.clamp((yaw - yawAvant) / Math.max(dt, 0.001), -2, 2) * 0.12, 5, dt); yawAvant = yaw; vise = vers(vise, survol ? 1 : 0, 8, dt);
      balancier.rotation.z = Math.sin(t * 0.8) * 0.025 + elan + (k < 8 ? Math.sin(k * 5.4) * 0.62 * a : 0) + Math.sin(t * 9) * 0.03 * vise;
      battant.rotation.z = -balancier.rotation.z * 0.6 + (k < 8 ? Math.sin(k * 5.4 - 0.9) * 0.5 * a : 0);
      bronze.emissiveIntensity = 0.9 + vise * 1.3 + (k < 3 ? a * 0.9 : 0);
      centre.set(0, -0.5, 0).multiplyScalar(echelle).add(g.position);
    },
  };
}
