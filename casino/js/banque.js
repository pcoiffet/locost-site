// Le lien avec la base : connexion Discord, solde, mises. La page envoie des intentions, la base répond par un état complet.
// ?banque=local&compte=2 : base de test sur la même adresse (outils/serveur.py du projet), jamais présente en ligne.
const cfg = window.TROLL_CONFIG || {}, options = new URLSearchParams(location.search), LOCAL = options.get("banque") === "local";
const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js", RETOUR = "connexion-retour";
let chargement = null;
export const bibliotheque = () => (window.supabase ? Promise.resolve() : chargement ??= new Promise((ok, non) => { const e = document.createElement("script"); e.src = LIB; e.onload = ok; e.onerror = () => { chargement = null; non(new Error("bibliothèque absente")); }; document.head.append(e); }));

export function creerBanque() {
  // canaux : dernier état reçu de chaque table. Ce qui est commun (solde, heure, ouverture) est recopié partout.
  let client = null, ecart = 0, finesse = Infinity, numero = 0, dernier = 0; const suiveurs = new Set(), canaux = {}, recus = {}, retenues = {};
  const connexion = async () => { if (!client) { await bibliotheque(); client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle); } return client; };
  async function appel(canal, f, args = {}) {
    const n = ++numero, t0 = Date.now(); let data;
    if (LOCAL) { const r = await fetch(`/rpc/${f}?compte=${options.get("compte") || 0}`, { method: "POST", body: JSON.stringify(args) }); data = await r.json(); if (!r.ok) throw Object.assign(new Error(data.message), { hint: data.hint }); }
    else { const r = await (await connexion()).rpc(f, args); if (r.error) throw r.error; data = r.data; }
    // L'heure du serveur : on garde la mesure faite avec la réponse la plus rapide.
    const t1 = Date.now(); if (t1 - t0 < finesse) { finesse = t1 - t0; ecart = data.heure - (t0 + t1) / 2; } finesse += 2;
    // Une réponse en retard n'écrase pas une plus récente.
    if (n > (recus[canal] || 0)) { recus[canal] = n; canaux[canal] = data; }
    if (n > dernier) { dernier = n; const { heure, vrai, ouvert, connecte, moi } = data; for (const c of Object.values(canaux)) Object.assign(c, { heure, vrai, ouvert, connecte, moi }); }
    for (const s of suiveurs) s(canal); return data;
  }
  return {
    get etat() { return canaux.roulette || null; }, suivre: (f) => suiveurs.add(f), heure: () => Date.now() + ecart,
    entrer: () => appel("roulette", "cs_entrer"), lire: () => appel("roulette", "cs_etat"), miser: (tour, cases) => appel("roulette", "cs_miser", { p_tour: tour, p_cases: cases }), lancer: (tour) => appel("roulette", "cs_lancer", { p_tour: tour }), recharger: () => appel("roulette", "cs_recharger"),
    // Le blackjack : t vaut 1 ou 2, une table chacun.
    bj: (t) => canaux[`bj${t}`] || null, bjLire: (t) => appel(`bj${t}`, "cs_bj_etat", { p_tapis: t }), bjMiser: (t, tour, place, mise) => appel(`bj${t}`, "cs_bj_miser", { p_tapis: t, p_tour: tour, p_place: place, p_mise: mise }), bjLancer: (t, tour) => appel(`bj${t}`, "cs_bj_lancer", { p_tapis: t, p_tour: tour }),
    bjJouer: (t, tour, num, vu, action) => appel(`bj${t}`, "cs_bj_jouer", { p_tapis: t, p_tour: tour, p_num: num, p_vu: vu, p_action: action }),
    machine: (m, mise) => appel("machine", "cs_machine", { p_machine: m, p_mise: mise }),
    // La base paie dès le tirage : chaque jeu retient ici ce qu'il ne faut pas encore montrer (bille qui roule, cartes à retourner, rouleaux qui tournent).
    retenir(jeu, v) { retenues[jeu] = v; }, solde() { const m = canaux.roulette?.moi; return m ? m.solde - Object.values(retenues).reduce((a, b) => a + b, 0) : null; },
    // Discord ne connaît qu'une adresse de retour, celle du Troll du mois : elle nous renvoie ici.
    async seConnecter() { sessionStorage.setItem(RETOUR, "/casino/"); const { error } = await (await connexion()).auth.signInWithOAuth({ provider: "discord", options: { redirectTo: `${location.origin}/qui-ma-troll/troll-du-mois/` } }); if (error) { sessionStorage.removeItem(RETOUR); throw error; } },
    async retour() { if (LOCAL || !/[#?&](access_token|code|error)=/.test(location.hash + location.search)) return; try { await (await connexion()).auth.getSession(); } finally { history.replaceState(null, "", location.pathname); } },
  };
}
