// Ce qui rôde autour du feu. Le tirage dépend du code de la salle et de l'heure du serveur : tout le monde sursaute en même temps.
import * as THREE from "three";

const PAS = 34;                    // un événement par tranche de 34 secondes environ
const hacher = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const alea = (g, k) => { let x = Math.imul(g ^ (k * 0x9e3779b9), 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

export function creerFrayeurs(scene, sons) {
  const minuteries = new Set();
  const apres = (s, f) => { const m = setTimeout(() => { minuteries.delete(m); f(); }, s * 1000); minuteries.add(m); };
  const derriere = (a, r) => new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
  let fait = null, occupe = false, silence = false, pluie = 0, sonPluie = -1, foudre = null;
  const normal = () => { scene.feu(1, 0, 1.6); sons.boucle("feu", 1); sons.boucle("grillons", 1); sons.boucle("nappe", 1); sons.boucle("vent", 1); silence = false; occupe = false; };

  const E = {
    yeux(r) { sons.jouer("craquement", { pos: derriere(r(1) * 6.28, 11), vol: 0.8 }); scene.yeux(5 + Math.floor(r(2) * 9), 7); apres(8, () => { occupe = false; }); },
    hurlement(r) { sons.boucle("grillons", 0, 0.5); sons.jouer("hurlement", { pos: derriere(r(1) * 6.28, 16), vol: 1.5, vitesse: 0.85 + r(2) * 0.25 }); apres(3.5, () => scene.yeux(4, 5)); apres(9, normal); },
    // Il attend entre les arbres. Si on le fixe, il n'est plus là.
    rodeur(r) { sons.jouer("craquement", { pos: derriere(-Math.PI / 2 + (r(1) - 0.5) * 2.4, 10), vol: 1 }); scene.rodeur.montrer([derriere(-Math.PI / 2 + (r(1) - 0.5) * 2.4, scene.rayon() + 3.2)], 16, true); apres(17, () => { occupe = false; }); },
    regard() { sons.boucle("feu", 0.25, 1); sons.boucle("grillons", 0, 0.4); sons.boucle("nappe", 3.2, 2); scene.fixer(5); sons.jouer("respiration", { vol: 0.75 }); apres(5.5, normal); },
    eclair(r) { scene.rodeur.montrer([0, 1, 2, 3].map(i => derriere(-Math.PI / 2 + (i - 1.5) * 0.62 + (r(i + 1) - 0.5) * 0.3, scene.rayon() + 2.8 + r(i + 5) * 1.6)), 0.62); scene.eclair(); sons.jouer("tonnerre", { vol: 1.5, delai: 0.35 }); scene.secouer(0.35); apres(6, () => { occupe = false; }); },
    // Le feu se meurt ; quand il revient, ce qui se tenait derrière vous n'y est plus.
    noir(r) {
      sons.jouer("souffle", { vol: 1.3 }); scene.feu(0.13, 1, 2.6); sons.boucle("feu", 0.12, 0.6); sons.boucle("grillons", 0, 0.3); sons.boucle("nappe", 3, 2);
      apres(1.1, () => { sons.jouer("coeur", { vol: 1.2 }); scene.yeux(12, 5); scene.rodeur.montrer([0, 1, 2].map(i => derriere(-Math.PI / 2 + (i - 1) * 0.95 + (r(i + 1) - 0.5) * 0.4, scene.rayon() + 1.9)), 5.2); });
      apres(6.3, () => { sons.jouer("choc", { vol: 0.7 }); normal(); });
    },
    sursaut() {
      silence = true;
      sons.jouer("souffle", { vol: 1.2 }); scene.feu(0, 0, 5); for (const b of ["feu", "grillons", "nappe", "vent"]) sons.boucle(b, 0, 0.4);
      apres(3.2, () => { scene.feu(0.55, 0, 40); scene.rodeur.visageAFace(0.5); scene.secouer(1); sons.jouer("sursaut", { vol: 0.95 }); });
      apres(3.75, () => { scene.feu(0, 0, 40); }); apres(4.6, () => { normal(); });
    },
  };

  // Frayeurs envoyées par un mort : elles n'arrivent que sur l'écran de la victime.
  Object.assign(E, {
    murmure(r) { sons.boucle("grillons", 0, 0.5); sons.boucle("feu", 0.35, 0.8); sons.murmurer(); apres(4.5, normal); },
    souffle(r) { sons.jouer("souffle", { vol: 1.3 }); scene.feu(0.1, 0, 5); sons.boucle("feu", 0.1, 0.5); sons.boucle("grillons", 0, 0.3); apres(0.7, () => { sons.jouer("respiration", { vol: 1 }); scene.yeux(9, 4); }); apres(4.6, normal); },
    silhouette(r) { sons.jouer("coeur", { vol: 1 }); scene.feu(0.5, 0, 4); apres(0.9, () => { scene.silhouette(r(1) < 0.5 ? -1 : 1); scene.secouer(0.5); sons.jouer("choc", { vol: 0.9 }); }); apres(3, normal); },
  });

  return {
    // Si quelque chose rôde déjà, la frayeur attend son tour (dix secondes au plus).
    hanter(genre, graine, essais = 20) { if (occupe) { if (essais > 0) apres(0.5, () => this.hanter(genre, graine, essais - 1)); } else this.jouer(genre, graine); },
    // Orage : 75 secondes tous les quarts d'heure, à la même heure pour toute la salle.
    orage(code, maintenant) {
      const t = maintenant / 1000, g = hacher(code), p = (t + g % 900) % 900, k = Math.max(0, Math.min(1, p / 14, (75 - p) / 14));
      if (k !== pluie) { pluie = k; scene.pluie(k); }
      const v = silence ? 0 : k; if (Math.abs(v - sonPluie) > 0.04 || (v !== sonPluie && (v === 0 || v === 1))) { sonPluie = v; sons.boucle("pluie", v, 0.6); }
      // La foudre tombe plus ou moins loin : l'éclair d'abord, le tonnerre ensuite.
      const c = Math.floor(t / 9), h = hacher(code + "foudre" + c);
      if (k < 0.6 || foudre === c || t % 9 < alea(h, 1) * 6) return;
      foudre = c;
      if (occupe || t % 9 > 8 || alea(h, 2) > 0.62) return;
      const loin = alea(h, 3); scene.eclair(1 - loin * 0.55);
      sons.jouer("tonnerre", { vol: 1.3 - loin * 0.8, delai: 0.25 + loin * 2.4, vitesse: 1.1 - loin * 0.35 });
      if (loin < 0.25) scene.secouer(0.3);
    },
    jouer(nom, graine = 1) { if (occupe) return; occupe = true; E[nom](k => alea(graine, k)); },
    // maintenant : heure du serveur en ms ; tension : 0 au début de la manche, 1 quand il reste deux camps.
    suivre(code, maintenant, manche, tension) {
      const t = maintenant / 1000, tranche = Math.floor(t / PAS), g = hacher(code + ":" + manche + ":" + tranche), quand = 6 + alea(g, 1) * (PAS - 14);
      if (fait === tranche || t % PAS < quand) return;
      const retard = t % PAS - quand; fait = tranche;
      if (retard > 2.5 || occupe) return;       // arrivé trop tard dans la tranche : on ne rejoue pas à contretemps
      const x = alea(g, 2) * 100;
      if (x < 12 * tension && !scene.calme) return this.jouer("sursaut", g);
      const liste = tension > 0.45 ? ["noir", "regard", "eclair", "rodeur", "noir", "hurlement"] : ["yeux", "hurlement", "rodeur", "eclair", "regard", "noir"];
      this.jouer(liste[Math.floor(alea(g, 3) * liste.length)], g);
    },
    arreter() { minuteries.forEach(clearTimeout); minuteries.clear(); scene.rodeur.cacher(); normal(); },
  };
}
