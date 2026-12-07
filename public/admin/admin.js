// Panel privado. Toda la información vive en el servidor (D1 + R2); aquí no se guarda ninguna clave.
const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) { if (x === 'class') e.className = v; else e[x] = v; } for (const c of k.flat()) e.append(c); return e; };
const money = n => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n);
const digits = v => Number(String(v ?? '').replace(/\D/g, '')) || 0;
const DEFAULT_CATS = ['Libros', 'Cocina', 'Electrónica', 'Muebles', 'Ropa', 'Juguetes', 'Decoración', 'Herramientas', 'Otros'];
const app = document.getElementById('app');
let cfg = {}, products = [], rows = [];

const say = t => document.querySelectorAll('.msg').forEach(m => { m.textContent = t; });

async function api(path, opt = {}) {
  const isForm = opt.body instanceof FormData;
  const r = await fetch(path, { credentials: 'same-origin', ...opt, headers: { 'x-requested-with': 'fetch', ...(opt.body && !isForm ? { 'content-type': 'application/json' } : {}) } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== '/api/login') { showLogin(); throw new Error('Sesión expirada'); }
  if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
  return j;
}

function shrink(file, max = 1280, q = 0.82) {
  return new Promise((ok, no) => {
    const im = new Image(), u = URL.createObjectURL(file);
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      c.toBlob(b => b ? ok(b) : no(new Error('No se pudo convertir la foto')), 'image/jpeg', q);
    };
    im.onerror = () => no(new Error('No se pudo leer la foto'));
    im.src = u;
  });
}

function showLogin() {
  const pw = $('input', { type: 'password', placeholder: 'Clave de administrador', autocomplete: 'current-password' });
  const go = async () => { try { await api('/api/login', { method: 'POST', body: JSON.stringify({ password: pw.value }) }); await init(); } catch (e) { say(e.message); } };
  pw.onkeydown = e => { if (e.key === 'Enter') go(); };
  app.replaceChildren($('h1', {}, 'Administración'), $('div', { class: 'box' }, $('label', {}, 'Clave'), pw, $('div', { style: 'margin-top:12px' }, $('button', { onclick: go }, 'Entrar')), $('div', { class: 'msg' })));
}
async function init() {
  try { await api('/api/admin/me'); } catch (e) { if (e.message !== 'Sesión expirada') app.replaceChildren($('p', { class: 'sub' }, 'No se pudo conectar: ' + e.message)); return; }
  [cfg, products] = await Promise.all([api('/api/admin/config'), api('/api/admin/products').then(r => r.products)]);
  buildShell(); renderReview(); renderProducts();
}
async function loadProducts() { products = (await api('/api/admin/products')).products; }
function refreshCats() {
  const set = new Set(DEFAULT_CATS);
  products.forEach(p => p.categoria && set.add(p.categoria)); rows.forEach(r => r.categoria && set.add(r.categoria));
  document.getElementById('cats').replaceChildren(...[...set].map(c => $('option', { value: c })));
}
function field(o, l, k, ph = '', numeric = false, list = '') {
  const i = $('input', { placeholder: ph, value: o[k] ?? '' });
  if (numeric) i.inputMode = 'numeric'; if (list) i.setAttribute('list', list);
  i.oninput = () => { o[k] = numeric ? String(i.value).replace(/\D/g, '') : i.value; if (i._on) i._on(); };
  return { wrap: $('div', {}, $('label', {}, l), i), input: i };
}
function buildShell() {
  const f = { titulo: cfg.titulo || '', whatsapp: cfg.whatsapp || '', fecha_viaje: cfg.fecha_viaje || '' };
  const date = $('input', { type: 'date', value: f.fecha_viaje }); date.oninput = () => { f.fecha_viaje = date.value; };
  const settings = $('div', { class: 'box' }, $('h2', {}, 'Datos de la vitrina'),
    field(f, 'Título de la página', 'titulo', 'Nos vamos de Chile').wrap,
    $('div', { class: 'row' }, $('div', {}, $('label', {}, 'Fecha de viaje'), date), field(f, 'WhatsApp (con código de país)', 'whatsapp', '56912345678', true).wrap),
    $('div', { style: 'margin-top:12px' }, $('button', { onclick: async () => { try { await api('/api/admin/config', { method: 'PUT', body: JSON.stringify(f) }); cfg = f; say('Datos guardados.'); } catch (e) { say(e.message); } } }, 'Guardar datos')),
    $('div', { class: 'msg' }));
  const files = $('input', { type: 'file', accept: 'image/*', multiple: true });
  files.onchange = () => { const fs = [...files.files]; files.value = ''; if (fs.length) onFiles(fs); };
  const upload = $('div', { class: 'box' }, $('h2', {}, 'Subir fotos'),
    $('p', { class: 'sub' }, 'Elige todas las fotos juntas. La IA agrupa las del mismo producto y propone nombre, descripción, categoría y un rango de precio. Tú confirmas el precio antes de publicar.'),
    files, $('div', { class: 'msg' }), $('div', { id: 'rv' }));
  app.replaceChildren(
    $('div', { class: 'row', style: 'align-items:center' }, $('h1', {}, 'Administración'),
      $('div', { style: 'text-align:right' }, $('a', { href: '/', target: '_blank' }, 'Ver vitrina'), ' · ', $('a', { href: '#', onclick: async e => { e.preventDefault(); try { await api('/api/logout', { method: 'POST' }); } catch (x) {} showLogin(); } }, 'Salir'))),
    settings, upload, $('div', { class: 'box' }, $('h2', {}, 'Productos publicados'), $('div', { class: 'msg' }), $('div', { id: 'pl' })));
}
const newRow = (it, keepPrice = {}) => ({ keys: it.keys, nombre: it.nombre || '', descripcion: it.descripcion || '', cantidad: it.cantidad || 1, categoria: it.categoria || '',
  lo: it.precio_min || 0, hi: it.precio_max || 0, precio: keepPrice.precio || '', minimo: keepPrice.minimo || '', pub: true });

async function onFiles(files) {
  files.sort((a, b) => a.lastModified - b.lastModified);
  const keys = new Array(files.length); let next = 0, done = 0, failed = 0;
  say('Subiendo ' + files.length + ' fotos…');
  const worker = async () => {
    while (next < files.length) {
      const i = next++;
      try { const fd = new FormData(); fd.append('file', await shrink(files[i]), 'foto.jpg'); keys[i] = (await api('/api/admin/upload', { method: 'POST', body: fd })).key; }
      catch (e) { failed++; }
      say('Subiendo fotos… ' + (++done) + '/' + files.length);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  const ok = keys.filter(Boolean), N = 20, candidates = [];
  for (let i = 0; i < ok.length; i += N) {
    const ch = ok.slice(i, i + N);
    say('La IA está analizando las fotos ' + (i + 1) + ' a ' + (i + ch.length) + ' de ' + ok.length + '…');
    try { const r = await api('/api/admin/analyze', { method: 'POST', body: JSON.stringify({ keys: ch }) }); candidates.push(...r.items); }
    catch (e) { candidates.push(...ch.map(k => ({ keys: [k] }))); say('La IA no pudo con un grupo (' + e.message + '). Esas fotos quedan como candidatas separadas.'); }
    renderReview();
  }
  if (candidates.length > 1) {
    say('La IA está cruzando los grupos para detectar fotos del mismo producto…');
    try { const r = await api('/api/admin/merge', { method: 'POST', body: JSON.stringify({ items: candidates }) }); rows.push(...r.items.map(it => newRow(it)); }
    catch (e) { rows.push(...candidates.map(it => newRow(it))); say('No se pudo hacer el cruce global (' + e.message + '). Revisa y usa «Unir con el anterior» si hace falta.'); }
  } else rows.push(...candidates.map(it => newRow(it)));
  renderReview();
  say((failed ? failed + ' foto(s) no se pudieron subir. ' : '') + 'Listo: revisa cada producto, pon tu precio y publica.');
}
async function deletePhotos(keys) {
  const clean = [...new Set(keys || [])]; if (!clean.length) return;
  try { await api('/api/admin/photos', { method: 'DELETE', body: JSON.stringify({ keys: clean }) }); } catch (e) {}
}
async function reanalyze(r, j) {
  const key = r.keys[j]; say('Analizando la foto por separado…');
  try {
    const it = (await api('/api/admin/analyze', { method: 'POST', body: JSON.stringify({ keys: [key] }) })).items[0];
    if (r.keys.length > 1) { r.keys.splice(j, 1); rows.splice(rows.indexOf(r) + 1, 0, newRow({ ...it, keys: [key] })); }
    else Object.assign(r, newRow({ ...it, keys: [key] }, { precio: r.precio, minimo: r.minimo }));
    say('Listo: revisa los datos.');
  } catch (e) { say('No se pudo analizar: ' + e.message); }
  renderReview();
}
function thumbs(keys, onX, onRe) {
  return $('div', { class: 'thumbs' }, keys.map((k, j) => $('div', { class: 'thumb' }, $('img', { src: '/img/' + k, alt: '' }),
    $('button', { class: 'alt x', title: 'Quitar foto', onclick: () => onX(j) }, '×'),
    onRe ? $('button', { class: 'alt re', title: 'Analizar esta foto por separado', onclick: () => onRe(j) }, '↻') : '')));
}
const hintText = o => o.lo || o.hi ? 'Precio sugerido por IA: ' + money(o.lo) + '–' + money(o.hi) + '. Es una estimación orientativa a partir de la foto, no un precio de mercado.' : '';
function reviewRow(r) {
  const nm = field(r, 'Nombre', 'nombre'), ct = field(r, 'Categoría', 'categoria', 'Ej.: Libros', false, 'cats');
  const ds = $('textarea', { value: r.descripcion }); ds.oninput = () => { r.descripcion = ds.value; };
  const qt = field(r, 'Cantidad', 'cantidad', '', true);
  const pr = field(r, 'Tu precio (CLP)', 'precio', '', true), mn = field(r, 'Mínimo (opcional)', 'minimo', 'Vacío = fijo', true);
  const cb = $('input', { type: 'checkbox', checked: r.pub, disabled: !digits(r.precio) });
  cb.onchange = () => { r.pub = cb.checked; refreshCount(); };
  pr.input.classList.toggle('bad', !digits(r.precio));
  pr.input._on = () => { cb.disabled = !digits(r.precio); pr.input.classList.toggle('bad', !digits(r.precio)); refreshCount(); };
  const i = rows.indexOf(r);
  return $('div', { class: 'brow' },
    $('div', { class: 'ths' }, thumbs(r.keys, j => { const k = r.keys.splice(j, 1)[0]; deletePhotos([k]); if (!r.keys.length) rows = rows.filter(x => x !== r); renderReview(); }, j => reanalyze(r, j))),
    $('div', {}, nm.wrap, ct.wrap, $('label', {}, 'Descripción'), ds, $('div', { class: 'row' }, qt.wrap, pr.wrap), mn.wrap,
      $('div', { class: 'hint' }, hintText(r)),
      $('label', { style: 'display:flex;gap:8px;align-items:center;color:var(--tx)' }, cb, 'Publicar este producto'),
      $('div', { class: 'row', style: 'margin-top:8px' },
        i > 0 ? $('button', { class: 'alt', onclick: () => { rows[i - 1].keys.push(...r.keys); rows.splice(i, 1); renderReview(); } }, 'Unir con el anterior') : '',
        $('button', { class: 'alt', onclick: () => { const keys = [...r.keys]; rows = rows.filter(x => x !== r); deletePhotos(keys); renderReview(); } }, 'Quitar'))));
}
const confirmed = () => rows.filter(r => r.pub && digits(r.precio) > 0 && r.nombre.trim());
function refreshCount() { const b = document.getElementById('pubbtn'); if (b) { const n = confirmed().length; b.textContent = 'Publicar productos confirmados (' + n + ')'; b.disabled = !n; } }
function renderReview() {
  refreshCats(); const rv = document.getElementById('rv'); if (!rv) return;
  rv.replaceChildren(); if (!rows.length) return;
  rv.append($('h2', { style: 'margin-top:14px' }, 'Se encontraron ' + rows.length + ' producto' + (rows.length === 1 ? '' : 's')), ...rows.map(reviewRow),
    $('button', { id: 'pubbtn', onclick: publishRows }, '')); refreshCount();
}
async function publishRows() {
  const todo = confirmed(); let n = 0;
  for (const r of todo) {
    try {
      await api('/api/admin/products', { method: 'POST', body: JSON.stringify({ nombre: r.nombre, descripcion: r.descripcion, categoria: r.categoria, cantidad: digits(r.cantidad) || 1,
        fotos: r.keys, precio_final: digits(r.precio), precio_minimo: digits(r.minimo), precio_sugerido_min: r.lo || null, precio_sugerido_max: r.hi || null, precio_confirmado: true }) });
      rows = rows.filter(x => x !== r); n++;
    } catch (e) { say('Error en «' + r.nombre + '»: ' + e.message); break; }
  }
  await loadProducts(); renderReview(); renderProducts(); if (n) say(n + ' producto(s) publicado(s).');
}
function productCard(p) {
  const d = { nombre: p.nombre, descripcion: p.descripcion, categoria: p.categoria, cantidad: String(p.cantidad), precio: String(p.precio_final), minimo: String(p.precio_minimo), fotos: [...p.fotos] };
  const nm = field(d, 'Nombre', 'nombre'), ct = field(d, 'Categoría', 'categoria', '', false, 'cats');
  const ds = $('textarea', { value: d.descripcion }); ds.oninput = () => { d.descripcion = ds.value; };
  const qt = field(d, 'Cantidad', 'cantidad', '', true), pr = field(d, 'Precio (CLP)', 'precio', '', true), mn = field(d, 'Mínimo (opcional)', 'minimo', '', true);
  const act = async (fn, okMsg) => { try { await fn(); await loadProducts(); renderProducts(); say(okMsg); } catch (e) { say(e.message); } };
  const put = body => api('/api/admin/products/' + p.id, { method: 'PUT', body: JSON.stringify(body) });
  const ia = p.precio_sugerido_min || p.precio_sugerido_max ? 'IA sugirió ' + money(p.precio_sugerido_min || 0) + '–' + money(p.precio_sugerido_max || 0) + ' · tu precio: ' + money(p.precio_final) : '';
  return $('div', { class: 'brow' },
    $('div', { class: 'ths' }, thumbs(d.fotos, j => { if (d.fotos.length > 1) { d.fotos.splice(j, 1); say('Pulsa «Guardar» para quitar la foto.'); } })),
    $('div', {}, $('span', { class: 'badge' }, p.estado), nm.wrap, ct.wrap, $('label', {}, 'Descripción'), ds,
      $('div', { class: 'row' }, qt.wrap, pr.wrap), mn.wrap, $('div', { class: 'hint' }, ia),
      $('div', { class: 'row', style: 'margin-top:8px;flex-wrap:wrap' },
        $('button', { onclick: () => act(() => put({ nombre: d.nombre, descripcion: d.descripcion, categoria: d.categoria, cantidad: digits(d.cantidad) || 1, precio_final: digits(d.precio), precio_minimo: digits(d.minimo), fotos: d.fotos }), 'Cambios guardados.') }, 'Guardar'),
        $('button', { class: 'alt', onclick: () => act(() => put({ estado: p.estado === 'vendido' ? 'disponible' : 'vendido' }), 'Estado actualizado.') }, p.estado === 'vendido' ? 'Reactivar' : 'Marcar vendido')),
      $('div', { class: 'row', style: 'margin-top:6px' },
        $('button', { class: 'alt', onclick: () => act(() => put({ estado: p.estado === 'oculto' ? 'disponible' : 'oculto' }), 'Estado actualizado.') }, p.estado === 'oculto' ? 'Mostrar' : 'Ocultar'),
        $('button', { class: 'alt', onclick: () => { if (confirm('¿Eliminar «' + p.nombre + '» y sus fotos? No se puede deshacer.')) act(() => api('/api/admin/products/' + p.id, { method: 'DELETE' }), 'Producto eliminado.'); } }, 'Eliminar'))));
}
function renderProducts() {
  refreshCats(); const pl = document.getElementById('pl'); if (!pl) return;
  pl.replaceChildren(...(products.length ? products.map(productCard) : [$('p', { class: 'sub' }, 'Aún no hay productos publicados.')]));
}
init().catch(() => {});