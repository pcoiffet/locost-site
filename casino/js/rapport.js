// Lit ce que « Qui m'a troll ? » publie déjà : la dernière semaine, et l'élu du dernier mois clos. Rien n'est écrit.
const image = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const json = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error(`${u} : ${r.status}`); return r.json(); };
const R = "/qui-ma-troll/";

export async function semaine() {
  // La liste des semaines est dans la page du rapport : l'écran suit donc le rapport du dimanche tout seul.
  const page = new DOMParser().parseFromString(await (await fetch(R, { cache: "no-cache" })).text(), "text/html"), n = JSON.parse(page.querySelector("#semaines").textContent).filter((s) => !s.page).at(-1).n;
  const d = await json(`${R}donnees/S${n}.json`), classes = d.joueurs.filter((j) => j.sem).sort((a, b) => b.sem.score - a.sem.score), q = d.sem.at(-1);
  await Promise.all(classes.map(async (j) => { j.visage = await image(`${R}visages/${j.cle}.webp`); }));
  if (classes[0]) classes[0].pleurs = await image(`${R}pleurs/${classes[0].cle}.webp`);
  return { n, du: q.du, au: q.au, classes, joueurs: d.joueurs, trophees: d.troph || [], records: d.records || [], pire: d.pire?.texte ? d.pire : null };
}

// Le Troll du mois : le plus de voix, puis le score, sur le dernier mois dont le vote est fermé (heure de Paris).
export async function trollDuMois() {
  const c = window.TROLL_CONFIG, ici = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }).slice(0, 7), { mois } = await json(`${R}troll-du-mois/donnees/mois.json`, { cache: "no-cache" });
  for (const m of mois.filter((x) => x < ici)) {
    const [d, votes] = await Promise.all([json(`${R}troll-du-mois/donnees/${m}.json`), json(`${c.supabaseUrl}/rest/v1/votes?select=cible&mois=eq.${m}`, { headers: { apikey: c.supabaseCle } })]), voix = {};
    for (const v of votes) voix[v.cible] = (voix[v.cible] || 0) + 1;
    const [elu] = d.joueurs.filter((j) => voix[j.cle]).sort((a, b) => voix[b.cle] - voix[a.cle] || b.score - a.score);
    if (elu) return { mois: d.titre, nom: elu.nom, voix: voix[elu.cle], portrait: await image(elu.pleure || elu.avatar) };
  }
  return null;
}
