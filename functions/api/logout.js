import { json } from '../_lib/util.js';
export async function onRequestPost() {
  return json({ ok: true }, 200, { 'set-cookie': 'sid=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0' });
}