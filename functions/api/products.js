import { json, getConfig, publicProduct } from '../_lib/util.js';

export async function onRequestGet({ env }) {
  const cfg = await getConfig(env);
  const { results } = await env.DB.prepare(
    "SELECT * FROM products WHERE estado IN ('disponible','vendido') ORDER BY fecha_creacion DESC"
  ).all();
  return json(
    { config: { titulo: cfg.titulo, whatsapp: cfg.whatsapp, fecha_viaje: cfg.fecha_viaje },
      products: results.map(r => publicProduct(r, cfg.fecha_viaje)) },
    200, { 'cache-control': 'public, max-age=30' }
  );
}