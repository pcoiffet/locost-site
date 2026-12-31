// Format des messages de position, vérifié à l'arrivée par la page et par le serveur (casino-serveur/).
// i identifiant, n pseudo, p perso, c teint, x z r position et angle, s siège (-1 : debout), g k d dernier geste, son numéro et son détail (quel objet, quel tirage…), o couronne, h horloge de l'envoyeur.
const nombre = (v, min, max) => (typeof v === "number" && v >= min && v <= max ? v : null);
export function lireEtat(m) {
  if (!m || typeof m !== "object" || typeof m.i !== "string" || m.i.length > 24) return null;
  const e = { i: m.i, n: String(m.n ?? "").slice(0, 16), p: nombre(m.p, 0, 11), c: nombre(m.c, 0, 6), x: nombre(m.x, -60, 60), z: nombre(m.z, -60, 60), r: nombre(m.r, -7, 7), s: nombre(m.s, -1, 63), g: nombre(m.g, 0, 15), k: nombre(m.k, 0, 1e9), d: nombre(m.d ?? 0, 0, 1e5), o: nombre(m.o ?? 0, 0, 3), h: nombre(m.h, 0, 1e13) };
  return Object.values(e).includes(null) || !Number.isInteger(e.p) || !Number.isInteger(e.c) || !Number.isInteger(e.s) || !Number.isInteger(e.g) || !Number.isInteger(e.d) || !Number.isInteger(e.o) ? null : e;
}
