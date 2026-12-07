import { json, str, int, KEY_RE, adminProduct } from '../../../_lib/util.js';

export async function onRequestGet({ env }) {
  const { results } = await env.DB.prepare('SELECT * FROM products ORDER BY fecha_creacion DESC').all();
  return json({ products: results.map(adminProduct) });
}

export async function onRequestPost({ request, env }) {
  const b = await request.json();
  const nombre = str(b.nombre, 120), precio = int(b.precio_final);
  const fotos = (Array.isArray(b.fotos) ? b.fotos : []).filter(k => KEY_RE.test(k)).slice(0, 12);
  if (!nombre || !precio || b.precio_confirmado !== true) return json({ error: 'Falta nombre o precio confirmado' }, 400);
  if (!fotos.length) return json({ error: 'Falta al menos una foto' }, 400);
  const minimo = Math.min(int(b.precio_minimo) || precio, precio);
  const id = crypto.randomUUID(), now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO products(id,nombre,descripcion,categoria,precio_final,precio_minimo,precio_sugerido_min,precio_sugerido_max,
      precio_confirmado,cantidad,fotos,estado,fecha_creacion,fecha_actualizacion) VALUES(?,?,?,?,?,?,?,?,1,?,?,'disponible',?,?)`
  ).bind(id, nombre, str(b.descripcion, 600), str(b.categoria, 40), precio, minimo,
    b.precio_sugerido_min == null ? null : int(b.precio_sugerido_min), b.precio_sugerido_max == null ? null : int(b.precio_sugerido_max),
    Math.max(1, int(b.cantidad, 999)), JSON.stringify(fotos), now, now).run();
  await env.DB.batch(fotos.map(k => env.DB.prepare('DELETE FROM photo_uploads WHERE key=?').bind(k)));
  return json({ id });
}