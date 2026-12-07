import { json, str, int, KEY_RE, parseFotos } from '../../../_lib/util.js';

const ESTADOS = ['disponible', 'vendido', 'oculto'];

export async function onRequestPut({ request, env, params }) {
  const b = await request.json();
  const cur = await env.DB.prepare('SELECT * FROM products WHERE id=?').bind(params.id).first();
  if (!cur) return json({ error: 'No existe' }, 404);
  const set = {}; let removed = [];
  if ('nombre' in b) { const v = str(b.nombre, 120); if (!v) return json({ error: 'Nombre vacío' }, 400); set.nombre = v; }
  if ('descripcion' in b) set.descripcion = str(b.descripcion, 600);
  if ('categoria' in b) set.categoria = str(b.categoria, 40);
  if ('cantidad' in b) set.cantidad = Math.max(1, int(b.cantidad, 999));
  if ('precio_final' in b) { const v = int(b.precio_final); if (!v) return json({ error: 'Precio inválido' }, 400); set.precio_final = v; set.precio_confirmado = 1; }
  if ('precio_minimo' in b) set.precio_minimo = int(b.precio_minimo);
  if ('estado' in b) { if (!ESTADOS.includes(b.estado)) return json({ error: 'Estado inválido' }, 400); set.estado = b.estado; }
  if ('fotos' in b) {
    const f = (Array.isArray(b.fotos) ? b.fotos : []).filter(k => KEY_RE.test(k)).slice(0, 12);
    if (!f.length) return json({ error: 'Debe quedar al menos una foto' }, 400);
    set.fotos = JSON.stringify(f);
    removed = parseFotos(cur).filter(k => !f.includes(k));
  }
  if ('precio_final' in set || 'precio_minimo' in set) {
    const fin = set.precio_final ?? cur.precio_final;
    set.precio_minimo = Math.min((set.precio_minimo ?? cur.precio_minimo) || fin, fin);
  }
  set.fecha_actualizacion = new Date().toISOString();
  const cols = Object.keys(set);
  await env.DB.prepare(`UPDATE products SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).bind(...cols.map(c => set[c]), params.id).run();
  if (removed.length) { await env.PHOTOS.delete(removed); await env.DB.batch(removed.map(k => env.DB.prepare('DELETE FROM photo_uploads WHERE key=?').bind(k))); }
  return json({ ok: true });
}

export async function onRequestDelete({ env, params }) {
  const cur = await env.DB.prepare('SELECT fotos FROM products WHERE id=?').bind(params.id).first();
  if (!cur) return json({ error: 'No existe' }, 404);
  await env.DB.prepare('DELETE FROM products WHERE id=?').bind(params.id).run();
  const keys = parseFotos(cur);
  if (keys.length) { await env.PHOTOS.delete(keys); await env.DB.batch(keys.map(k => env.DB.prepare('DELETE FROM photo_uploads WHERE key=?').bind(k))); }
  return json({ ok: true });
}