import { checkSession, cookieOf, json } from '../../_lib/util.js';

export async function onRequest({ request, env, next }) {
  if (!(await checkSession(env, cookieOf(request, 'sid')))) return json({ error: 'No autorizado' }, 401);
  if (!['GET', 'HEAD'].includes(request.method) && request.headers.get('x-requested-with') !== 'fetch')
    return json({ error: 'csrf' }, 403);
  return next();
}