import { KEY_RE } from '../_lib/util.js';

export async function onRequestGet({ params, env }) {
  const key = (Array.isArray(params.path) ? params.path : [params.path]).join('/');
  if (!KEY_RE.test(key)) return new Response('No encontrada', { status: 404 });
  const o = await env.PHOTOS.get(key);
  if (!o) return new Response('No encontrada', { status: 404 });
  const h = new Headers();
  o.writeHttpMetadata(h);
  h.set('etag', o.httpEtag);
  h.set('cache-control', 'public, max-age=31536000, immutable');
  return new Response(o.body, { headers: h });
}