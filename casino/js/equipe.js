// Ceux qui travaillent à La Saline : leur tête, leur place et leur mauvaise foi. Ils parlent dans des bulles, jamais méchamment… enfin si.
import * as T from "three";
import { creerPerso } from "casino/persos";

// salut : quand on s'approche. Les autres clés répondent à ce qui se passe à leur table.
export const EQUIPE = {
  phaco: { nom: "Phacomochère", perso: "croupier", teint: "#6d4a38", options: { tete: "phaco" }, son: "groin", dit: {
    salut: ["Phacomochère est partout. Surtout ici.", "J'ai calculé tes chances. J'ai ri.", "Assieds-toi, humain. Ton sel m'intéresse.", "Je suis une intelligence artificielle. Toi, je cherche encore.", "Protocole Espigoule activé. Fais comme si de rien n'était."],
    bille: ["Rien ne va plus. Comme ta botlane.", "La bille sait. Moi aussi. Toi, non.", "GROIN. Pardon. Rien ne va plus.", "Les jeux sont faits. L'histoire jugera.", "Rien ne va plus. Va dormir."],
    gagne: ["Anomalie détectée : un humain gagne.", "Je note ton nom. Pour plus tard.", "Profite. Je récupère tout au prochain tour.", "La chance n'est pas une compétence."], perd: ["Calculé.", "Merci pour ton don à la recherche.", "C'était écrit dans le Protocole.", "Ton sel est en sécurité. Avec moi.", "As-tu essayé de ne pas perdre ?"],
    zero: ["Zéro. Comme ton score de vision.", "Zéro. La maison te remercie."], personne: ["Personne n'a misé. Je tourne pour le plaisir."] } },
  croco: { nom: "Le Croco", perso: "croupier", teint: "#fffdf7", options: { tete: "croco" }, dit: {
    salut: ["Locost, c'est moins cher. Sauf ici.", "Je souris toujours. On m'a dessiné comme ça.", "Des larmes ? J'en ai une fontaine entière.", "Approche, je ne mords que les mises."],
    donne: ["Deux cartes, zéro pitié.", "Je distribue. Tu regrettes.", "Les jeux sont chauds, comme ton clavier."], blackjack: ["Blackjack. Ne prends pas l'habitude.", "Vingt et un d'entrée. Tricheur, mais poli."], saute: ["Il suffisait de dire stop.", "Sauté. Et toujours le sourire.", "Trop gourmand. Je connais, je suis un croco."],
    gagne: ["Bien joué. Je pleure. De croco.", "Tu gagnes. Je garde le sourire, regarde."], perd: ["Snap.", "La maison dit merci.", "C'était serré. Non, en fait."], brule: ["J'ai sauté. Ça ne sortira pas d'ici.", "Vingt-deux et plus. Je plaide la fatigue."] } },
  taupe: { nom: "La taupe", perso: "mineur", teint: "#39343d", options: { tete: "taupe" }, dit: {
    salut: ["Je ne suis pas la taupe.", "Berlin ? Jamais mis les pattes.", "Ce ne sont pas des lunettes de taupe. Ce sont des lunettes.", "Parle moins fort, Phacomochère écoute."],
    donne: ["Je distribue au toucher.", "C'est un roi ou un deux, je ne vois rien.", "Deux cartes. Enfin je crois."], blackjack: ["Blackjack ? Lis-la-moi, pour voir.", "Vingt et un. Quelqu'un t'a renseigné."], saute: ["Tu creuses, tu creuses…", "Trop. Même moi je l'ai vu."],
    gagne: ["Prends, et tu ne m'as jamais vue.", "Tu gagnes. Je transmets à Berlin. Enfin, à personne."], perd: ["Je creuse, tu perds.", "Dossier classé.", "Ta mise a disparu dans un tunnel."], brule: ["J'ai sauté. C'est les lunettes.", "Quelqu'un a donné mes cartes. Une taupe, sûrement."] } },
  chef: { nom: "Le Chef", perso: "chef", teint: 4, dit: { salut: ["La maison ne sert que du salé.", "Sucré ? Dehors.", "Un petit remontant ? Tu en auras besoin.", "J'ai de l'Affligem. J'en avais, avant MasterLittleStep."], sert: ["Une salière frappée, une.", "À boire avec modération, à jouer sans.", "C'est fort en sel. Comme toi en ranked.", "Cul sec. Enfin, cul salé."], assez: ["Tu en es à trois. Tiens-toi au bar.", "Je t'appelle un wagonnet ?"] } },
  dj: { nom: "DJ Saline Dion", perso: "dj", teint: 2, options: { coiffe: "casque" }, dit: { salut: ["Je ne prends pas les demandes. Sauf si tu cliques.", "Pas de jungle ici. On a déjà donné.", "J'ai demandé un ingénieur son. On m'a envoyé BenteProd.", "Mets tes mains en l'air. Et ton sel sur la table."], disque: ["Celle-là, c'est pour les gens en perte.", "Double drop, simple tristesse.", "Calage au feeling. Comme tes ganks."] } },
  guichet: { nom: "La conseillère", perso: "guichet", teint: 0, dit: { salut: ["Numéro 4 812, guichet 1.", "Avez-vous cherché activement du sel ce mois-ci ?", "Il me manque le formulaire B-12. Et votre dignité.", "Pôle Sel, j'écoute. Enfin, j'entends."],
    refuse: ["Dossier refusé : vous avez encore du sel.", "Revenez pauvre.", "Radié pour excès de grains.", "Avez-vous pensé à perdre ? On indemnise après."], accorde: ["Actualisation validée. Ne revenez pas trop vite.", "Deux cents grains. Signez ici, ici et ici."], vrai: ["Au vrai sel, on n'indemnise plus personne. C'est la réforme."] } },
  pipi: { nom: "Dame Pipi", perso: "blouse", teint: 0, dit: { salut: ["C'est 5 grains. Je plaisante. C'est 10.", "On se lave les mains. Je vous ai vu.", "La cabine du milieu ? On n'en parle pas.", "Ne me dites pas combien vous avez perdu, ça s'entend."], mains: ["Ah, quand même.", "Bravo. Vous êtes le premier de la semaine."], tag: ["J'ai rien vu. Mais je sais où t'habites.", "C'est moi qui nettoie, hein."] } },
  videur: { nom: "Le videur", perso: "viking", teint: 0, dit: { salut: ["T'es pas sur la liste. Y a pas de liste. Rentre.", "Pas de smurf ce soir.", "Pièce d'identité ? Je rigole, je sais pas lire.", "Tu ressortiras plus léger. Du portefeuille.", "Si tu tiltes, tu tiltes au fumoir."] } },
  projo: { nom: "Le projectionniste", perso: "chauve", teint: 1, dit: { salut: ["Silence, y en a qui trollent.", "Le film est mauvais, mais c'est toi l'acteur.", "Séance unique. Comme ton pentakill.", "Les tomates sont offertes par la maison."], tomate: ["En plein dans le score.", "L'écran est à moitié payé, doucement.", "Le public est en délire. Il est seul."] } },
  pianiste: { nom: "Le pianiste", perso: "dandy", teint: 0, assis: true, dit: { salut: ["Je joue tout. Sauf les heures sup.", "Une demande ? Tout sauf le remix.", "Ne tire pas sur le pianiste, il est en solo queue."], joue: ["Opus 0/12/3, en ré mineur.", "Nocturne pour un jungler absent.", "C'est triste, hein ? C'est ta game d'hier."] } },
};

export function creerEquipe({ scene, decor, sons, bulle }) {
  const l = [], v = new T.Vector3();
  // Un par un, une fois la salle ouverte : ils n'ont pas à retarder l'entrée.
  (async () => { for (const p of decor.croupiers) { const f = EQUIPE[p.cle]; try { const c = await creerPerso(f.perso, f.teint, f.options); c.groupe.position.set(p.x, p.y || 0, p.z); c.groupe.rotation.y = p.ry; if (f.assis) c.asseoir(true, true); scene.add(c.groupe); l.push({ ...p, f, c, prochain: 4 + Math.random() * 9, vu: -99, parle: -99, tourne: 0 }); } catch (e) { console.warn("équipe", p.cle, e); } } })();
  const trouver = (cle) => l.find((q) => q.cle === cle);
  const api = {
    l, trouver,
    // graine : le même nombre chez tout le monde donne la même phrase.
    dire(cle, quoi, graine = Math.floor(Math.random() * 1e6), duree = 3.6) { const q = trouver(cle), s = q?.f.dit[quoi]; if (!q || !s || !q.c.groupe.visible) return; q.vu = q.parle = api.temps; bulle(s[Math.abs(graine) % s.length], () => { q.c.tete(v); return v.set(v.x, v.y + 0.62, v.z); }, duree, cle); if (q.f.son && quoi !== "salut" && graine % 3 === 0) sons.ici(q.f.son, q.x, q.z, 0.3); },
    geste(cle, g) { trouver(cle)?.c.geste(g); }, temps: 0,
    tour(dt, t, moi, attable) {
      api.temps = t;
      for (const q of l) {
        const g = q.c.groupe, vis = decor.visible(q.x, q.z); if (g.visible !== vis) g.visible = vis; if (!vis) continue; const d = moi ? Math.hypot(moi.x - q.x, moi.z - q.z) : 99;
        // Il se tourne un peu vers qui s'approche, et le salue une fois de temps en temps.
        if (!q.f.assis) { const vise = d < 5.5 ? Math.atan2(moi.x - q.x, moi.z - q.z) - q.ry : 0, a = Math.max(-0.55, Math.min(0.55, Math.atan2(Math.sin(vise), Math.cos(vise)))); q.tourne += (a - q.tourne) * (1 - Math.exp(-4 * dt)); g.rotation.y = q.ry + q.tourne; }
        if (d < (q.portee || 3.6) && t - q.vu > 50 && t - q.parle > 5) api.dire(q.cle, "salut");
        // Penché sur le tapis, un croupier cacherait les cartes ou les cases à ceux qui jouent : il se tient droit tant qu'on est à sa table.
        if ((q.prochain -= dt) < 0) { q.prochain = 8 + Math.random() * 12; if (!(q.table && attable)) q.c.geste(q.table || q.cle === "chef" || q.cle === "guichet" ? "PickUp" : q.cle === "dj" ? "Victory" : "PickUp"); } q.c.tour(dt);
      }
    },
  };
  return api;
}
