// Le lien avec la base : connexion Discord, solde, mises. La page envoie des intentions, la base répond par un état complet.
// ?banque=local&compte=2 : base de test sur la même adresse (outils/serveur.py du projet), jamais présente en ligne.
const cfg = window.TROLL_CONFIG || {}, options = new URLSearchParams(location.search), LOCAL = options.get("banque") === "local";
const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js", RETOUR = "connexion-retour";
let chargement = null;
export const bibliotheque = () => (window.supabase ? Promise.resolve() : chargement ??= new Promise((ok, non) => { const e = document.createElement("script"); e.src = LIB; e.onload = ok; e.onerror = () => { chargement = null; non(new Error("bibliothèque absente")); }; document.head.append(e); }));

export function creerBanque() {
  let client = null, ecart = 0, finesse = Infinity, etat = null, numero = 0, recu = 0; const suiveurs = new Set();
  const connexion = async () => { if (!client) { await bibliotheque(); client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle); } return client; };
  async function appel(f, args = {}) {
    const n = ++numero, t0 = Date.now(); let data;
    if (LOCAL) { const r = await fetch(`/rpc/${f}?compte=${options.get("compte") || 0}`, { method: "POST", body: JSON.stringify(args) }); data = await r.json(); if (!r.ok) throw Object.assign(new Error(data.message), { hint: data.hint }); }
    else { const r = await (await connexion()).rpc(f, args); if (r.error) throw r.error; data = r.data; }
    // L'heure du serveur : on garde la mesure faite avec la réponse la plus rapide.
    const t1 = Date.now(); if (t1 - t0 < finesse) { finesse = t1 - t0; ecart = data.heure - (t0 + t1) / 2; } finesse += 2;
    if (n > recu) { recu = n; etat = data; for (const s of suiveurs) s(etat); } return data;      // une réponse en retard n'écrase pas une plus récente
  }
  return {
    get etat() { return etat; }, suivre: (f) => suiveurs.add(f), heure: () => Date.now() + ecart,
    entrer: () => appel("cs_entrer"), lire: () => appel("cs_etat"), miser: (tour, cases) => appel("cs_miser", { p_tour: tour, p_cases: cases }), lancer: (tour) => appel("cs_lancer", { p_tour: tour }), recharger: () => appel("cs_recharger"),
    // Discord ne connaît qu'une adresse de retour, celle du Troll du mois : elle nous renvoie ici.
    async seConnecter() { sessionStorage.setItem(RETOUR, "/casino/"); const { error } = await (await connexion()).auth.signInWithOAuth({ provider: "discord", options: { redirectTo: `${location.origin}/qui-ma-troll/troll-du-mois/` } }); if (error) { sessionStorage.removeItem(RETOUR); throw error; } },
    async retour() { if (LOCAL || !/[#?&](access_token|code|error)=/.test(location.hash + location.search)) return; try { await (await connexion()).auth.getSession(); } finally { history.replaceState(null, "", location.pathname); } },
  };
}
