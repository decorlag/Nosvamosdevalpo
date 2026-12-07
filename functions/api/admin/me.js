import { json } from '../../_lib/util.js';

export async function onRequestGet({ env }) {
  try {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const { results } = await env.DB.prepare(
      `SELECT u.key FROM photo_uploads u
       WHERE u.created_at < ?
       AND NOT EXISTS (SELECT 1 FROM products p WHERE instr(p.fotos, '"' || u.key || '"') > 0)`
    ).bind(cutoff).all();
    if (results.length) {
      const keys = results.map(r => r.key);
      await env.PHOTOS.delete(keys);
      await env.DB.batch(keys.map(k => env.DB.prepare('DELETE FROM photo_uploads WHERE key=?').bind(k)));
    }
  } catch (e) {}
  return json({ ok: true });
}