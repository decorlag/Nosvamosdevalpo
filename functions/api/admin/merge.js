import { json, str, int, KEY_RE } from '../../_lib/util.js';

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false,
    required: ['fotos', 'nombre', 'descripcion', 'cantidad', 'categoria', 'precio_min', 'precio_max'],
    properties: {
      fotos: { type: 'array', items: { type: 'integer' } }, nombre: { type: 'string' }, descripcion: { type: 'string' },
      cantidad: { type: 'integer' }, categoria: { type: 'string' }, precio_min: { type: 'integer' }, precio_max: { type: 'integer' }
    }
  } } }
};

const SYSTEM = `Eres un catalogador de artículos de segunda mano en Chile. Recibirás grupos candidatos provenientes de distintas tandas de fotos.
Tu tarea es REUNIR candidatos que correspondan al MISMO artículo físico fotografiado desde distintos ángulos o con detalles. NO unas artículos distintos aunque sean del mismo modelo o tipo.
Cada candidato tiene una lista de fotos. En la salida, \`fotos\` debe contener los NÚMEROS DE CANDIDATO que deben fusionarse, no números de fotos individuales. y datos generados previamente. Cada foto debe aparecer exactamente una vez en la salida.
Si dos candidatos parecen ser copias distintas del mismo producto, manténlos separados salvo que haya evidencia clara de que son el mismo artículo.
Para cada grupo final devuelve nombre, descripción honesta, cantidad, categoría y rango orientativo de segunda mano en CLP. No inventes datos.`;

export async function onRequestPost({ request, env }) {
  if (!env.OPENAI_API_KEY) return json({ error: 'Falta el secret OPENAI_API_KEY en Cloudflare' }, 500);
  const b = await request.json().catch(() => ({}));
  const candidates = Array.isArray(b.items) ? b.items : [];
  if (!candidates.length) return json({ items: [] });
  const valid = candidates.map((x, i) => ({
    id: i + 1, keys: [...new Set((Array.isArray(x.keys) ? x.keys : []).filter(k => KEY_RE.test(k)))],
    nombre: str(x.nombre,120), descripcion: str(x.descripcion,600), cantidad: Math.max(1,int(x.cantidad,999)), categoria: str(x.categoria,40),
    precio_min: int(x.precio_min), precio_max: int(x.precio_max)
  })).filter(x => x.keys.length);
  if (!valid.length) return json({ items: [] });

  const content = [{ type: 'text', text: 'Revisa estos candidatos y agrúpalos globalmente.\n\n' + valid.map(x => `CANDIDATO ${x.id}\nFOTOS: ${x.keys.length}\nNOMBRE: ${x.nombre}\nDESCRIPCIÓN: ${x.descripcion}\nCATEGORÍA: ${x.categoria}\nCANTIDAD: ${x.cantidad}\nPRECIO: ${x.precio_min}-${x.precio_max}\nCLAVES: ${x.keys.join(', ')}`).join('\n\n') }];
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method:'POST', headers:{'content-type':'application/json',authorization:'Bearer '+env.OPENAI_API_KEY},
    body: JSON.stringify({ model: env.OPENAI_MODEL || 'gpt-4.1-mini', messages:[{role:'system',content:SYSTEM},{role:'user',content}], response_format:{type:'json_schema',json_schema:{name:'catalogo_final',strict:true,schema:SCHEMA}} })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error:'OpenAI: '+(j.error?.message || r.status) },502);
  const msg=j.choices?.[0]?.message; if(!msg || msg.refusal || !msg.content) return json({error:'OpenAI no devolvió resultado'},502);
  let data; try { data=JSON.parse(msg.content); } catch(e) { return json({error:'Respuesta de OpenAI no válida'},502); }

  const used = new Set(), items=[];
  for (const g of data.items || []) {
    const candidateIds = [...new Set((g.fotos || []).map(Number))].filter(n => n>=1 && n<=valid.length);
    const keys=[]; candidateIds.forEach(id => valid[id-1].keys.forEach(k => { if(!used.has(k)) { used.add(k); keys.push(k); } }));
    if(!keys.length) continue;
    const lo=int(g.precio_min), hi=int(g.precio_max);
    items.push({ keys, nombre:str(g.nombre,120), descripcion:str(g.descripcion,600), cantidad:Math.max(1,int(g.cantidad,999)), categoria:str(g.categoria,40), precio_min:Math.min(lo,hi||lo), precio_max:Math.max(lo,hi) });
  }
  for (const c of valid) for (const k of c.keys) if(!used.has(k)) items.push({keys:[k],nombre:'',descripcion:'',cantidad:1,categoria:'',precio_min:0,precio_max:0});
  return json({items});
}