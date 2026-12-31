// La salle du casino : retient où est chacun et le répète aux autres. Aucune valeur ici, ni sel ni cartes.
import { DurableObject } from "cloudflare:workers";
import { lireEtat } from "../../casino/js/messages.js";

const ORIGINES = ["https://www.locost.fr", "https://locost.fr"];
const PLACES = 30, DEBIT = 25;            // connexions au total, messages par seconde et par connexion

export default {
  async fetch(requete, env) {
    const url = new URL(requete.url);
    if (url.pathname !== "/salle") return new Response("La Saline", { status: url.pathname === "/" ? 200 : 404 });
    if (requete.headers.get("Upgrade") !== "websocket") return new Response("WebSocket attendu", { status: 426 });
    if (!ORIGINES.includes(requete.headers.get("Origin"))) return new Response("Origine refusée", { status: 403 });
    return env.SALLE.get(env.SALLE.idFromName("principale")).fetch(requete);
  },
};

export class Salle extends DurableObject {
  debits = new Map();                     // perdu quand la salle s'endort, sans conséquence

  async fetch() {
    if (this.ctx.getWebSockets().length >= PLACES) return new Response("Salle pleine", { status: 503 });
    const [client, serveur] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(serveur);    // hibernation : la salle s'endort entre deux messages sans couper personne
    const presents = this.ctx.getWebSockets().map((s) => s.deserializeAttachment()).filter(Boolean);
    if (presents.length) serveur.send(JSON.stringify(presents));
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, brut) {
    if (typeof brut !== "string" || brut.length > 400) return ws.close(1009, "Message trop long");
    const seconde = Math.floor(Date.now() / 1000), d = this.debits.get(ws);
    if (d?.s === seconde) { if (++d.n > DEBIT) return; } else this.debits.set(ws, { s: seconde, n: 1 });
    let m; try { m = JSON.parse(brut); } catch { return; }
    if (m?.t === "b") return this.partir(ws);
    const e = m?.t === "e" && lireEtat(m); if (!e) return;
    const avant = ws.deserializeAttachment();
    if (avant && avant.i !== e.i) return;                                             // un joueur ne parle que pour lui
    // Même joueur sur une nouvelle connexion (réseau coupé, page rechargée) : l'ancienne s'efface.
    if (!avant) for (const s of this.ctx.getWebSockets()) if (s !== ws && s.deserializeAttachment()?.i === e.i) { s.serializeAttachment(null); s.close(1000, "Remplacé"); }
    const etat = { t: "e", ...e }; ws.serializeAttachment(etat); this.dire(ws, etat);
  }

  webSocketClose(ws) { this.partir(ws); }
  webSocketError(ws) { this.partir(ws); }

  partir(ws) { const e = ws.deserializeAttachment(); this.debits.delete(ws); if (!e) return; ws.serializeAttachment(null); this.dire(ws, { t: "b", i: e.i }); }
  dire(sauf, m) { const s = JSON.stringify(m); for (const ws of this.ctx.getWebSockets()) if (ws !== sauf) try { ws.send(s); } catch {} }
}
