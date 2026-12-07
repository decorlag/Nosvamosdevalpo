// Vitrina pública: solo lectura. Los datos vienen de /api/products (D1) y las fotos de /img/... (R2).
const $ = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a)) { if (x === 'class') e.className = v; else e[x] = v; } for (const c of k.flat()) e.append(c); return e; };
const money = n => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(n);
const app = document.getElementById('app');
let D = null;
const wa = p => {
  const n = (D.config.whatsapp || '').replace(/\D/g, '');
  return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent('Hola, me interesa: ' + p.nombre + (p.cantidad > 1 ? ' (lote de ' + p.cantidad + ' unidades)' : '') + ' (' + money(p.precio) + ')') : null;
};
const daysLeft = () => { const e = Date.parse(D.config.fecha_viaje); return e ? Math.max(0, Math.ceil((e - Date.now()) / 864e5)) : null; };
const catOf = p => (p.categoria || '').trim() || 'Otros';
function closeModal() { const m = document.getElementById('modal'); if (m) m.remove(); document.body.style.overflow = ''; }
function openItem(p) {
  closeModal();
  const m = $('div', { id: 'modal', class: 'modal', onclick: e => { if (e.target === m) closeModal(); } }), sh = $('div', { class: 'sheet' });
  if (p.fotos.length) {
    const big = $('img', { src: p.fotos[0], alt: p.nombre, class: 'big' }); sh.append(big);
    if (p.fotos.length > 1) sh.append($('div', { class: 'th' }, p.fotos.map(u => { const t = $('img', { src: u, alt: '' }); t.onclick = () => { big.src = u; }; return t; })));
  }
  const body = $('div', { class: 'in' }, $('h3', {}, p.nombre));
  if (p.cantidad > 1) body.append($('span', { class: 'tag' }, 'Lote de ' + p.cantidad + ' unidades'));
  if (p.descripcion) body.append($('p', {}, p.descripcion));
  if (p.estado === 'vendido') body.append($('span', { class: 'tag' }, 'Vendido'));
  const pr = $('div', { class: 'pr' }, money(p.precio));
  if (p.precio < p.precio_original) pr.append($('s', {}, money(p.precio_original)));
  body.append(pr);
  const acts = $('div', { class: 'acts' }), w = wa(p);
  if (p.estado !== 'vendido' && w) acts.append($('a', { class: 'btn', href: w, target: '_blank', rel: 'noopener' }, 'Lo quiero'));
  acts.append($('button', { class: 'alt', onclick: closeModal }, 'Cerrar'));
  body.append(acts); sh.append(body); m.append(sh); document.body.append(m); document.body.style.overflow = 'hidden';
}
function tile(p) {
  const t = $('div', { class: 'tile' + (p.estado === 'vendido' ? ' sold' : ''), onclick: () => openItem(p) }), im = $('div', { class: 'ph' });
  if (p.fotos.length) im.append($('img', { src: p.fotos[0], alt: p.nombre, loading: 'lazy' }));
  im.append($('span', { class: 'price' }, money(p.precio)));
  if (p.cantidad > 1) im.append($('span', { class: 'qty' }, 'x' + p.cantidad));
  if (p.estado === 'vendido') im.append($('span', { class: 'sd' }, 'VENDIDO'));
  t.append(im, $('div', { class: 'nm' }, p.nombre)); return t;
}
function render() {
  app.replaceChildren();
  document.title = D.config.titulo || 'Todo en venta';
  const d = daysLeft();
  app.append($('h1', {}, D.config.titulo || 'Todo en venta'),
    $('p', { class: 'sub' }, (d === null ? 'Me mudo y vendo todo lo que no me llevo.' : d > 0 ? 'Me voy en ' + d + ' días: los precios bajan cada día.' : '¡Ya es la fecha de viaje! Últimas oportunidades.') + ' Toca cualquier cosa para ver fotos y detalles.'));
  if (!D.products.length) { app.append($('p', { class: 'sub' }, 'Pronto habrá artículos aquí.')); return; }
  const gr = {}; D.products.forEach(p => { const k = catOf(p); (gr[k] = gr[k] || []).push(p); });
  const names = Object.keys(gr).sort((a, b) => a === 'Otros' ? 1 : b === 'Otros' ? -1 : gr[b].length - gr[a].length);
  if (names.length > 1) app.append($('div', { class: 'chips' }, names.map((n, i) => $('button', { class: 'alt chip', onclick: () => document.getElementById('cat-' + i).scrollIntoView({ behavior: 'smooth' }) }, n + ' · ' + gr[n].length))));
  names.forEach((n, i) => {
    const its = [...gr[n]].sort((a, b) => (a.estado === 'vendido') - (b.estado === 'vendido'));
    app.append($('h2', { class: 'cat', id: 'cat-' + i }, n + ' ', $('span', {}, '(' + its.length + ')')), $('div', { class: 'shelf' }, its.map(tile)));
  });
}
fetch('/api/products').then(r => r.ok ? r.json() : Promise.reject()).then(d => { D = d; render(); })
  .catch(() => { app.replaceChildren($('p', { class: 'sub' }, 'No se pudo cargar el catálogo. Intenta recargar la página.')); });