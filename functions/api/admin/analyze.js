import { json, str, int, KEY_RE } from '../../_lib/util.js';

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false,
    required: ['fotos', 'nombre', 'descripcion', 'cantidad', 'categoria', 'precio_min', 'precio_max'],
    properties: {
      fotos: { type: 'array', items: { type: 'integer' } },
      nombre: { type: 'string' }, descripcion: { type: 'string' },
      cantidad: { type: 'integer' }, categoria: { type: 'string' },
      precio_min: { type: 'integer' }, precio_max: { type: 'integer' }
    } } } }
};

const SYSTEM = `Eres asistente de ventas de segunda mano en Chile. Recibirás fotos numeradas ("Foto 1", "Foto 2"...).
Varias fotos pueden mostrar el MISMO artículo (otro ángulo, detalle, contraportada, etiqueta): agrúpalas en un solo ítem. Nunca mezcles artículos distintos.
Cada foto debe aparecer en exactamente un ítem. Para cada ítem entrega:
- fotos: números de las fotos del ítem.
- nombre: corto y claro, en español.
- descripcion: 1 o 2 frases honestas. No inventes marca, modelo, medidas ni estado que no se vean.
- cantidad: unidades iguales que se ven del artículo (1 si es una sola).
- categoria: una o dos palabras en plural (Libros, Cocina, Electrónica, Muebles, Ropa, Juguetes, Decoración, Herramientas, Otros).
- precio_min y precio_max: rango orientativo de segunda mano en pesos chilenos (CLP) para el ítem completo (todas sus unidades). Es solo una estimación a partir de la foto, no un precio de mercado verificado.`;

const toDataUrl = async (env, key) => {
  const o = await env.PHOTOS.get(key);
  if (!o) throw new Error('Foto no encontrada: ' + key);
  const bytes = new Uint8Array(await o.arrayBuffer());
  let bin = ''; for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return `data:${o.httpMetadata?.contentType || 'image/jpeg'};base64,${btoa(bin)}`;
};

export async function onRequestPost({ request, env }) {
  if (!env.OPENAI_API_KEY) return json({ error: 'Falta el secret OPENAI_API_KEY en Cloudflare' }, 500);
  const b = await request.json();
  const keys = (Array.isArray(b.keys) ? b.keys : []).filter(k => KEY_RE.test(k)).slice(0, 24);
  if (!keys.length) return json({ error: 'No hay fotos para analizar' }, 400);

  const origin = new URL(request.url).origin;
  const detail = env.AI_IMAGE_DETAIL || 'auto';
  const content = [{ type: 'text', text: `Analiza estas ${keys.length} foto(s).` }];
  for (let i = 0; i < keys.length; i++) {
    const url = env.ANALYZE_WITH_BASE64 === '1' ? await toDataUrl(env, keys[i]) : `${origin}/img/${keys[i]}`;
    content.push({ type: 'text', text: `Foto ${i + 1}:` }, { type: 'image_url', image_url: { url, detail } });
  }

  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.OPENAI_API_KEY },
    body: JSON.stringify({
      model: env.OPENAI_MODEL || 'gpt-4.1-mini',
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content }],
      response_format: { type: 'json_schema', json_schema: { name: 'catalogo', strict: true, schema: SCHEMA } }
    })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: 'OpenAI: ' + (j.error?.message || r.status) }, 502);
  const msg = j.choices?.[0]?.message;
  if (!msg || msg.refusal || !msg.content) return json({ error: 'OpenAI no devolvió resultado' }, 502);
  let data; try { data = JSON.parse(msg.content); } catch (e) { return json({ error: 'Respuesta de OpenAI no válida' }, 502); }

  const used = new Set(), items = [];
  for (const g of data.items || []) {
    const idx = [...new Set((g.fotos || []).map(Number))].filter(n => n >= 1 && n <= keys.length && !used.has(n));
    if (!idx.length) continue;
    idx.forEach(n => used.add(n));
    const lo = int(g.precio_min), hi = int(g.precio_max);
    items.push({
      keys: idx.map(n => keys[n - 1]), nombre: str(g.nombre, 120), descripcion: str(g.descripcion, 600),
      cantidad: Math.max(1, int(g.cantidad, 999)), categoria: str(g.categoria, 40),
      precio_min: Math.min(lo, hi || lo), precio_max: Math.max(lo, hi)
    });
  }
  keys.forEach((k, i) => { if (!used.has(i + 1)) items.push({ keys: [k], nombre: '', descripcion: '', cantidad: 1, categoria: '', precio_min: 0, precio_max: 0 }); });
  return json({ items });
}