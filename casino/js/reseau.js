// Qui est là, et où. Trois transports pour les mêmes messages :
//   cloudflare : le vrai serveur (dossier casino-serveur/), dès que SERVEUR est rempli ;
//   supabase   : dépannage pendant le prototype, limité à 100 messages par seconde pour tout le projet ;
//   local      : entre onglets d'un même navigateur (?reseau=local), pour les tests.
// Messages : "e" = mon état complet, "q" = qui est là ?, "b" = je m'en vais.
import { lireEtat } from "casino/messages";

const SERVEUR = "";                                  // ex. "wss://la-saline.<compte>.workers.dev/salle"
const RETARD = 170, RETARD_MAX = 420, SILENCE = 13000, REPOS = 4000;   // ms : lissage, joueur considéré parti, battement quand on ne bouge pas

function local(recu) { const c = new BroadcastChannel("la-saline"); c.onmessage = (e) => recu(e.data); return { nom: "local", cadence: 10, pret: () => true, envoyer: (m) => c.postMessage(m), fermer: () => c.close() }; }

function cloudflare(recu, url, ouvert) {
  let ws, essais = 0, fini = false;
  const ouvrir = () => {
    ws = new WebSocket(url);
    ws.onopen = () => { essais = 0; ouvert(); };
    ws.onmessage = (e) => { try { const m = JSON.parse(e.data); (Array.isArray(m) ? m : [m]).forEach(recu); } catch {} };
    ws.onclose = () => { if (!fini) setTimeout(ouvrir, Math.min(15000, 500 * 2 ** essais++) * (0.7 + Math.random() * 0.6)); };
  };
  ouvrir();
  return { nom: "cloudflare", cadence: 10, pret: () => ws.readyState === 1, envoyer: (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, fermer: () => { fini = true; ws.close(); } };
}

async function supabase(recu, ouvert) {
  const cfg = window.TROLL_CONFIG;
  if (!window.supabase) await new Promise((ok, non) => { const e = document.createElement("script"); e.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"; e.onload = ok; e.onerror = non; document.head.append(e); });
  const c = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseCle, { auth: { persistSession: false, storageKey: "saline-proto" }, realtime: { params: { eventsPerSecond: 12 } } });
  const canal = c.channel("la-saline-proto", { config: { broadcast: { self: false, ack: false } } }); let ok = false;
  canal.on("broadcast", { event: "m" }, ({ payload }) => recu(payload)).subscribe((s) => { ok = s === "SUBSCRIBED"; if (ok) ouvert(); });
  return { nom: "supabase", cadence: 6, pret: () => ok, envoyer: (m) => { if (ok) canal.send({ type: "broadcast", event: "m", payload: m }); }, fermer: () => c.removeAllChannels() };
}

export async function creerReseau({ moi, arrive, change, part }) {
  const autres = new Map(), choix = new URLSearchParams(location.search), voulu = choix.get("reseau"), serveur = choix.get("serveur") || SERVEUR;
  let dernier = "", dernierEnvoi = 0, reponse = 0;
  const envoyer = (force) => {
    if (!t?.pret()) return; const e = moi(), cle = `${e.x},${e.z},${e.r},${e.s},${e.k},${e.p},${e.c},${e.n}`, h = performance.now();
    if (!force && cle === dernier && h - dernierEnvoi < REPOS) return;
    dernier = cle; dernierEnvoi = h; t.envoyer({ t: "e", ...e, h: Math.round(h) });
  };
  const recu = (m) => {
    if (m?.t === "q") { if (!reponse) reponse = setTimeout(() => { reponse = 0; envoyer(true); }, Math.random() * 250); return; }
    if (m?.t === "b") { if (autres.has(m.i)) { autres.delete(m.i); part(m.i); } return; }
    const e = m?.t === "e" && lireEtat(m); if (!e || e.i === moi().i) return;
    const ici = performance.now(); let a = autres.get(e.i);
    if (!a) { if (autres.size >= 30) return; autres.set(e.i, (a = { snaps: [], ecart: ici - e.h })); a.etat = e; a.vu = ici; a.snaps.push(e); arrive(e.i, e); return; }
    if (e.h < a.etat.h - 5000) { a.snaps.length = 0; a.ecart = ici - e.h; }            // il a rechargé la page : son horloge repart de zéro
    else if (e.h <= a.etat.h) return;
    a.ecart = Math.min(a.ecart + 0.5, ici - e.h); a.gigue = Math.max((a.gigue || 0) * 0.985, ici - e.h - a.ecart); const avant = a.etat; a.etat = e; a.vu = ici;
    // Après une pause, le dernier point date de plusieurs secondes : on le rapproche, sinon le départ se ferait au ralenti.
    const d = a.snaps.at(-1); if (d && e.h - d.h > 350) a.snaps.push({ ...d, h: e.h - 130 });
    a.snaps.push(e); if (a.snaps.length > 12) a.snaps.shift(); change(e.i, e, avant);
  };
  const ouvert = () => { t?.envoyer({ t: "q", i: moi().i }); envoyer(true); };
  let t = null;
  if (voulu === "local") t = local(recu);
  else if (serveur && voulu !== "supabase") t = cloudflare(recu, serveur, () => ouvert());
  else t = await supabase(recu, () => ouvert()).catch(() => local(recu));      // hors ligne : on se promène seul
  if (t.pret()) ouvert();
  const boucle = setInterval(() => envoyer(false), 1000 / t.cadence);
  const menage = setInterval(() => { const h = performance.now(); for (const [i, a] of autres) if (h - a.vu > SILENCE) { autres.delete(i); part(i); } }, 1500);
  addEventListener("pagehide", () => t.envoyer({ t: "b", i: moi().i }));
  addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
  return {
    get nom() { return t.nom; }, get relie() { return t.pret(); }, get nombre() { return autres.size; },
    pousser: () => envoyer(true),
    // Position lissée : on affiche les autres avec un léger retard, entre deux points connus. Plus son réseau est irrégulier, plus le retard grandit.
    position(i, sortie) {
      const a = autres.get(i); if (!a) return null; const ici = performance.now(), vise = Math.min(RETARD_MAX, Math.max(RETARD, 125 + (a.gigue || 0) * 1.1)); a.retard ??= vise; a.retard += Math.max(-0.4, Math.min(1.6, vise - a.retard));
      const h = ici - a.ecart - a.retard, s = a.snaps; let k = s.length - 1; while (k > 0 && s[k - 1].h > h) k--;
      const q = s[k], p = s[k - 1]; if (!p || h >= q.h) return Object.assign(sortie, { x: q.x, z: q.z, r: q.r });
      const f = Math.max(0, Math.min(1, (h - p.h) / (q.h - p.h))); let dr = q.r - p.r; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      return Object.assign(sortie, { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, r: p.r + dr * f });
    },
    fermer() { clearInterval(boucle); clearInterval(menage); t.envoyer({ t: "b", i: moi().i }); t.fermer(); },
  };
}
