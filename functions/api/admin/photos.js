import { json, KEY_RE } from '../../_lib/util.js';

export async function onRequestDelete({ request, env }) {
  const b = await request.json().catch(() => ({}));
  const keys = [...new Set((Array.isArray(b.keys) ? b.keys : []).filter(k => KEY_RE.test(k)))].slice(0, 100);
  if (keys.length) {
    await env.PHOTOS.delete(keys);
    await env.DB.batch(keys.map(k => env.DB.prepare('DELETE FROM photo_uploads WHERE key=?').bind(k)));
  }
  return json({ ok: true, deleted: keys.length });
}