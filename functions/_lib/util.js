const enc = new TextEncoder(), dec = new TextDecoder();

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  });

export const KEY_RE = /^p\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
export const str = (v, max) => String(v ?? '').trim().slice(0, max);
export const int = (v, max = 1e9) => {
  const n = Math.round(Number(String(v ?? '').replace(/\D/g, '')));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), max) : 0;
};

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const hmacKey = (secret, usage) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, usage);

export async function makeSession(env, days = 30) {
  const p = b64u(enc.encode(JSON.stringify({ exp: Date.now() + days * 864e5 })));
  const s = b64u(await crypto.subtle.sign('HMAC', await hmacKey(env.SESSION_SECRET, ['sign']), enc.encode(p)));
  return p + '.' + s;
}
export async function checkSession(env, token) {
  if (!token || !env.SESSION_SECRET) return false;
  const [p, s] = token.split('.');
  if (!p || !s) return false;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(env.SESSION_SECRET, ['verify']), unb64u(s), enc.encode(p));
    return ok && Date.now() < JSON.parse(dec.decode(unb64u(p))).exp;
  } catch (e) { return false; }
}
export const cookieOf = (req, name) => {
  const m = (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='));
  return m ? m.slice(name.length + 1) : '';
};
export async function safeEqual(a, b) {
  const h = async x => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(x))));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

export function priceNow(p, travel, now = Date.now()) {
  const base = p.precio_final, min = Math.min(p.precio_minimo || base, base);
  const end = Date.parse(travel), st = Date.parse(p.fecha_creacion);
  if (!end || !st || end <= st || min >= base) return base;
  const f = Math.min(1, Math.max(0, (end - now) / (end - st)));
  return Math.min(base, Math.max(min, Math.round((min + (base - min) * f) / 100) * 100));
}

export const parseFotos = r => { try { return JSON.parse(r.fotos || '[]'); } catch (e) { return []; } };
export const publicProduct = (r, travel) => ({
  id: r.id, nombre: r.nombre, descripcion: r.descripcion, categoria: r.categoria,
  cantidad: r.cantidad, estado: r.estado,
  fotos: parseFotos(r).map(k => '/img/' + k),
  precio: priceNow(r, travel), precio_original: r.precio_final
});
export const adminProduct = r => ({ ...r, fotos: parseFotos(r), precio_confirmado: !!r.precio_confirmado });

export async function getConfig(env) {
  const c = { titulo: 'Todo en venta', whatsapp: '', fecha_viaje: '' };
  const { results } = await env.DB.prepare('SELECT key, value FROM settings').all();
  for (const r of results) c[r.key] = r.value;
  return c;
}