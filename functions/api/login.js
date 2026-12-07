import { json, makeSession, safeEqual } from '../_lib/util.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({ error: 'Servidor sin configurar (faltan secrets)' }, 500);
  if (request.headers.get('x-requested-with') !== 'fetch') return json({ error: 'csrf' }, 403);
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const now = Date.now();
  try {
    const row = await env.DB.prepare('SELECT * FROM login_attempts WHERE ip=?').bind(ip).first();
    if (row && now - row.first_attempt < WINDOW_MS && row.attempts >= MAX_FAILURES) {
      const retry = Math.max(1, Math.ceil((WINDOW_MS - (now - row.first_attempt)) / 1000));
      return json({ error: 'Demasiados intentos. Intenta nuevamente en unos minutos.' }, 429, { 'retry-after': String(retry) });
    }
    if (row && now - row.first_attempt >= WINDOW_MS)
      await env.DB.prepare('DELETE FROM login_attempts WHERE ip=?').bind(ip).run();
  } catch (e) {}

  let b = {}; try { b = await request.json(); } catch (e) {}
  const ok = await safeEqual(b.password || '', env.ADMIN_PASSWORD);
  if (!ok) {
    try {
      const row = await env.DB.prepare('SELECT * FROM login_attempts WHERE ip=?').bind(ip).first();
      if (!row || now - row.first_attempt >= WINDOW_MS) {
        await env.DB.prepare('INSERT OR REPLACE INTO login_attempts(ip,attempts,first_attempt,last_attempt) VALUES(?,?,?,?)').bind(ip, 1, now, now).run();
      } else {
        await env.DB.prepare('UPDATE login_attempts SET attempts=attempts+1,last_attempt=? WHERE ip=?').bind(now, ip).run();
      }
    } catch (e) {}
    await new Promise(r => setTimeout(r, 800));
    return json({ error: 'Clave incorrecta' }, 401);
  }
  try { await env.DB.prepare('DELETE FROM login_attempts WHERE ip=?').bind(ip).run(); } catch (e) {}
  const token = await makeSession(env);
  return json({ ok: true }, 200, { 'set-cookie': `sid=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=2592000` });
}