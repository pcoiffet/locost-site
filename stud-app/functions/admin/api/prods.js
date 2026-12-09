// Admin API (password in the X-Stud-Mdp header):
//   POST   multipart form: fichier (mp3), titre, date, bpm, cle, note, duree, pochette (image, optional)
//   PATCH  JSON { fichier, titre?, date?, bpm?, cle?, note? }   -> edit a prod's details
//   DELETE JSON { fichier }                                     -> remove the mp3, its cover and its entry
import { lireManifeste, ecrireManifeste, json, estAdmin, slug } from '../../../lib/stud.js';

const MAX_MP3 = 50 * 1024 * 1024; // the whole request is held in memory (128 MB per Worker)

export const onRequest = async ({ request, env }) => {
  if (!estAdmin(request, env)) return json({ erreur: 'mot de passe refusé' }, 401);
  if (!env.STUD) return json({ erreur: 'bucket R2 non relié (binding STUD manquant)' }, 500);
  const m = request.method;
  if (m === 'GET') return json(await lireManifeste(env)); // used to check the password
  if (m === 'POST') return ajouter(request, env);
  if (m === 'PATCH') return modifier(request, env);
  if (m === 'DELETE') return supprimer(request, env);
  return json({ erreur: 'méthode non gérée' }, 405);
};

const texte = (v, max = 120) => String(v || '').trim().slice(0, max);
const nombre = (v) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : null);

async function ajouter(request, env) {
  const form = await request.formData();
  const fichier = form.get('fichier');
  if (!fichier || typeof fichier === 'string') return json({ erreur: 'aucun mp3 reçu' }, 400);
  if (!/\.mp3$/i.test(fichier.name) && fichier.type !== 'audio/mpeg') return json({ erreur: 'le fichier doit être un mp3' }, 400);
  if (fichier.size > MAX_MP3) return json({ erreur: 'mp3 trop lourd (50 Mo max)' }, 413);

  const titre = texte(form.get('titre')) || fichier.name.replace(/\.mp3$/i, '');
  const data = await lireManifeste(env);

  // Unique file name derived from the title
  const base = slug(titre);
  let nom = base;
  for (let i = 2; data.prods.some((p) => p.fichier === `prods/${nom}.mp3`); i++) nom = `${base}-${i}`;
  const cle = `prods/${nom}.mp3`;
  await env.STUD.put(cle, fichier.stream(), { httpMetadata: { contentType: 'audio/mpeg' } });

  let pochette = '';
  const image = form.get('pochette');
  if (image && typeof image !== 'string' && image.size > 0) {
    if (!/^image\/(jpeg|png|webp)$/.test(image.type)) return json({ erreur: 'pochette : jpg, png ou webp' }, 400);
    if (image.size > 5 * 1024 * 1024) return json({ erreur: 'pochette trop lourde (5 Mo max)' }, 413);
    const ext = image.type.split('/')[1].replace('jpeg', 'jpg');
    pochette = `pochettes/${nom}.${ext}`;
    await env.STUD.put(pochette, image.stream(), { httpMetadata: { contentType: image.type } });
  }

  const prod = {
    fichier: cle,
    titre,
    date: /^\d{4}-\d{2}-\d{2}$/.test(form.get('date')) ? form.get('date') : new Date().toISOString().slice(0, 10),
    bpm: nombre(form.get('bpm')),
    cle: texte(form.get('cle'), 12),
    duree: texte(form.get('duree'), 8),
    note: texte(form.get('note'), 200),
    pochette,
  };
  data.prods.push(prod);
  await ecrireManifeste(env, data);
  return json({ ok: true, prod });
}

async function modifier(request, env) {
  const corps = await request.json().catch(() => ({}));
  const data = await lireManifeste(env);
  const prod = data.prods.find((p) => p.fichier === corps.fichier);
  if (!prod) return json({ erreur: 'prod introuvable' }, 404);
  if ('titre' in corps && texte(corps.titre)) prod.titre = texte(corps.titre);
  if ('date' in corps && /^\d{4}-\d{2}-\d{2}$/.test(corps.date)) prod.date = corps.date;
  if ('bpm' in corps) prod.bpm = nombre(corps.bpm);
  if ('cle' in corps) prod.cle = texte(corps.cle, 12);
  if ('note' in corps) prod.note = texte(corps.note, 200);
  await ecrireManifeste(env, data);
  return json({ ok: true, prod });
}

async function supprimer(request, env) {
  const corps = await request.json().catch(() => ({}));
  const data = await lireManifeste(env);
  const prod = data.prods.find((p) => p.fichier === corps.fichier);
  if (!prod) return json({ erreur: 'prod introuvable' }, 404);
  await env.STUD.delete([prod.fichier, prod.pochette].filter(Boolean));
  data.prods = data.prods.filter((p) => p !== prod);
  await ecrireManifeste(env, data);
  return json({ ok: true });
}
