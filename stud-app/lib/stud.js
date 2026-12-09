// Shared helpers for the Stud functions. R2 bucket is bound as env.STUD.
export const MANIFEST = 'tracks.json';

export async function lireManifeste(env) {
  const obj = await env.STUD.get(MANIFEST);
  if (!obj) return { prods: [] };
  try { return await obj.json(); } catch { return { prods: [] }; }
}

export async function ecrireManifeste(env, data) {
  await env.STUD.put(MANIFEST, JSON.stringify(data, null, 2), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

// Constant-time string comparison (avoids timing leaks on the password)
function egal(a, b) {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i] || 0) ^ (eb[i] || 0);
  return diff === 0;
}

// Admin check: the password lives only in the ADMIN_MDP secret on Cloudflare, never in the code.
export function estAdmin(request, env) {
  const recu = request.headers.get('X-Stud-Mdp') || '';
  return Boolean(env.ADMIN_MDP) && egal(recu, env.ADMIN_MDP);
}

// Turn a title into a safe file name: "Nuit blanche (v2)" -> "nuit-blanche-v2"
export function slug(texte) {
  return (texte || 'prod')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'prod';
}

// Serve an R2 object with HTTP Range support (needed to seek in the audio player)
export async function servirObjet(request, env, cle) {
  const obj = await env.STUD.get(cle, { range: request.headers, onlyIf: request.headers });
  if (!obj) return new Response('Introuvable', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('ETag', obj.httpEtag);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Cache-Control', 'private, max-age=86400');
  if (!('body' in obj)) return new Response(null, { status: 304, headers });
  if (obj.range && request.headers.has('Range')) {
    const { offset = 0, length = obj.size - offset } = obj.range;
    headers.set('Content-Range', `bytes ${offset}-${offset + length - 1}/${obj.size}`);
    headers.set('Content-Length', String(length));
    return new Response(obj.body, { status: 206, headers });
  }
  headers.set('Content-Length', String(obj.size));
  return new Response(obj.body, { headers });
}
