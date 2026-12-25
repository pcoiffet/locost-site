"use strict";
/* Le bandeau rouge du vote, sur toutes les pages du rapport pendant les 7 derniers jours du mois. window.VOTE_MOIS sert aussi à rapport.js. */
window.VOTE_MOIS = (() => {
  const NOMS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const paris = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const lire = d => Object.fromEntries(paris.formatToParts(d).map(x => [x.type, +x.value]));
  const minuit = (a, m0, j) => { const t = Date.UTC(a, m0, j), p = lire(new Date(t)); return t - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t); };   // midnight in Paris, same calendar as the Supabase rules
  const p = lire(new Date()), m0 = p.month - 1, debut = minuit(p.year, m0 + 1, -6), fin = minuit(p.year, m0 + 1, 1);
  const cle = `${p.year}-${String(p.month).padStart(2, "0")}`, nom = NOMS[m0];
  return {
    cle, nom, fin, de: (/^[aeiou]/.test(nom) ? "d'" : "de ") + nom, dernierJour: `${new Date(Date.UTC(p.year, m0 + 1, 0)).getUTCDate()} ${nom}`, premier: `1er ${NOMS[(m0 + 1) % 12]}`,
    ouvert: () => Date.now() >= debut && Date.now() < fin,
    reste() {
      const mn = Math.max(0, Math.floor((fin - Date.now()) / 60000)), j = Math.floor(mn / 1440), h = Math.floor(mn / 60) % 24;
      return j ? `encore ${j} j${h ? ` ${h} h` : ""}` : h ? `encore ${h} h ${mn % 60} min` : `encore ${mn} min`;
    },
  };
})();
{
  const V = window.VOTE_MOIS;
  const afficher = () => {
    let a = document.querySelector(".bandeau-vote");
    if (!V.ouvert()) { a?.remove(); return; }
    if (!a) {
      a = document.createElement("a"); a.className = "bandeau-vote"; a.href = "/qui-ma-troll/#vote";
      a.innerHTML = "<b></b><span></span><i></i>"; document.querySelector(".tete").after(a);
    }
    let choix = null; try { choix = localStorage.getItem("qtq-vote-" + V.cle); } catch {}
    const [b, s, i] = a.children;
    b.textContent = choix ? `Vote enregistré contre ${choix}` : `Qui est le Troll ${V.de}\u00a0?`;
    s.textContent = V.reste(); i.textContent = choix ? "Changer d'avis" : "Voter";
  };
  afficher(); setInterval(afficher, 30000); addEventListener("vote-change", afficher);
}
