import { json } from '../../_lib/util.js';

const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function onRequestPost({ request, env }) {
  const fd = await request.formData();
  const f = fd.get('file');
  if (!f || typeof f === 'string') return json({ error: 'Falta el archivo' }, 400);
  const ext = TYPES[f.type];
  if (!ext) return json({ error: 'Formato no soportado (usa JPG, PNG o WebP)' }, 415);
  if (f.size > 10 * 1024 * 1024) return json({ error: 'La foto supera 10 MB' }, 413);
  const key = 'p/' + crypto.randomUUID() + '.' + ext;
  await env.PHOTOS.put(key, await f.arrayBuffer(), { httpMetadata: { contentType: f.type } });
  await env.DB.prepare('INSERT INTO photo_uploads(key,created_at) VALUES(?,?)').bind(key, Date.now()).run();
  return json({ key, url: '/img/' + key });
}