import { json, getConfig, str } from '../../_lib/util.js';

export async function onRequestGet({ env }) { return json(await getConfig(env)); }

export async function onRequestPut({ request, env }) {
  const b = await request.json();
  const titulo = str(b.titulo, 80) || 'Todo en venta';
  const whatsapp = String(b.whatsapp || '').replace(/\D/g, '').slice(0, 15);
  const fecha = String(b.fecha_viaje || '');
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return json({ error: 'Fecha inválida' }, 400);
  const up = env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value');
  await env.DB.batch([up.bind('titulo', titulo), up.bind('whatsapp', whatsapp), up.bind('fecha_viaje', fecha)]);
  return json({ ok: true });
}