'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pesos = (n) => '$' + Math.round(n).toLocaleString('es-AR');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const QUIETO = matchMedia('(prefers-reduced-motion: reduce)').matches;
document.documentElement.classList.remove('sinjs');

// aparición suave de los elementos a medida que se baja
(function aparecer() {
  const grupos = [
    ['.portada-texto > *', .08], ['.escena', 0], ['.cinta-dato, .cinta-banda', .1], ['#ofertas .encabezado, #filtros, #carrusel, #paginas', .08],
    ['.rubros-ml, .cupones .encabezado', 0], ['#como .encabezado', 0], ['#pasos li', .08], ['.vitrina', .1], ['.apoyo-caja', 0], ['.canal', 0], ['.pie-grilla > *', .07], ['.pie-base, .pie-palabra', .1],
  ];
  const obs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); obs.unobserve(e.target); } }), {threshold: .1, rootMargin: '0px 0px -6% 0px'});
  grupos.forEach(([sel, paso]) => $$(sel).forEach((el, i) => { el.classList.add('aparece'); el.style.setProperty('--d', (i * paso).toFixed(2) + 's'); obs.observe(el); }));
})();

// ---------- datos: solo links a Mercado Libre y fotos de su CDN; todo lo demás se descarta ----------
const HOSTS_LINK = /^(www\.)?mercadolibre\.com\.ar$|^articulo\.mercadolibre\.com\.ar$|^(www\.)?mercadolibre\.com$|^meli\.la$/;
const HOST_FOTO = /^http2\.mlstatic\.com$/;
const urlSegura = (u, hosts) => { try { const x = new URL(u); return x.protocol === 'https:' && hosts.test(x.hostname) ? x.href : null; } catch (e) { return null; } };
const num = (n, max) => (typeof n === 'number' && isFinite(n) && n >= 0 && n <= max ? n : null);
const texto = (t, n) => (typeof t === 'string' ? t.slice(0, n) : '');
// Mercado Libre bloquea el .jpg grande fuera de su sitio y no todas las variantes existen para cada foto:
// se prueban en orden y la imagen se quita solo si fallan todas
const webp = (u) => u && u.replace(/\/D_(NQ_NP_2X_|NQ_NP_|Q_NP_2X_|Q_NP_)?/, '/D_NQ_NP_2X_').replace(/-[A-Z]{1,2}\.(jpe?g|png|webp)$/i, '-F.webp');
const VARIANTES = [['D_NQ_NP_2X_', '-F.webp'], ['D_NQ_NP_', '-F.webp'], ['D_NQ_NP_', '-W.webp'], ['D_NQ_NP_', '-O.webp'], ['D_NQ_NP_2X_', '-T.webp'], ['D_NQ_NP_', '-O.jpg']];
const otra = (u, k) => u.replace(/\/D_NQ_NP_(2X_)?/, '/' + VARIANTES[k][0]).replace(/-[A-Z]{1,2}\.(jpe?g|png|webp)$/i, VARIANTES[k][1]);
const lista = (a, n, largo) => (Array.isArray(a) ? a.slice(0, n).map((d) => texto(d, largo)).filter(Boolean) : []);
// precios con su fecha real, publicados por el canal oficial de afiliados: [[fecha, precio], …]
const puntos = (a) => (Array.isArray(a) ? a.slice(-120).filter((p) => Array.isArray(p) && /^\d{4}-\d{2}-\d{2}$/.test(p[0]) && num(p[1], 1e9) !== null).map((p) => [p[0], p[1]]) : []);
let PRECIOS = {};
const historialDe = (id) => (Object.hasOwn(PRECIOS, id) ? puntos(PRECIOS[id]) : []);
function limpiar(o) {
  if (!o || typeof o !== 'object') return null;
  const link = urlSegura(o.link, HOSTS_LINK);
  const fotos = [...new Set([o.foto, ...(Array.isArray(o.fotos) ? o.fotos : [])].map((f) => webp(urlSegura(f, HOST_FOTO))).filter(Boolean))].slice(0, 8);
  const ahora = num(o.ahora, 1e9), pct = num(o.pct, 99);
  if (!link || !fotos.length || ahora === null || pct === null) return null;
  const ficha = Array.isArray(o.ficha) ? o.ficha.slice(0, 12).map((f) => Array.isArray(f) ? [texto(f[0], 40), texto(String(f[1] ?? ''), 80)] : null).filter((f) => f && f[0] && f[1]) : [];
  const historial = puntos(o.historial);
  return { id: texto(o.id, 40).replace(/[^\w-]/g, ''), nombre: texto(o.nombre, 160), titulo: texto(o.titulo, 120), ahora, pct, antes: num(o.antes, 1e9),
    cuotas: num(o.cuotas, 48), envio: texto(o.envio, 60) || null, rubro: texto(o.rubro, 30), link, conEnvio: /^MLA\d{6,14}$/.test(o.publicacion || '') || new URL(link).hostname === 'articulo.mercadolibre.com.ar', fotos, foto: fotos[0], fecha: texto(o.fecha, 10),
    datos: lista(o.datos, 6, 120), frase: texto(o.frase, 220), ficha, garantia: texto(o.garantia, 80), incluye: texto(o.incluye, 120), ideal: texto(o.ideal, 120), historial };
}
const RUBROS = {'tecnología':'Tecnología','belleza':'Belleza','hogar':'Hogar','deportes':'Deportes','moda':'Moda','juguetes':'Juguetes','videojuegos':'Videojuegos','ofertas':'Otros'};
const nombreRubro = (r) => RUBROS[r] || (r ? r[0].toUpperCase() + r.slice(1) : '');
let ofertas = [], rubro = '';
const corto = (o) => o.titulo || o.nombre;
const img = (u, extra = '') => `<img src="${esc(u)}" alt="" referrerpolicy="no-referrer" decoding="async" ${extra}>`;
const ICO = {
  flecha: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  lupa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  escudo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/></svg>',
  baja: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/></svg>',
};

// imagen que falla: se prueba la siguiente variante; si no queda ninguna, su tarjeta desaparece
document.addEventListener('error', (e) => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement)) return;
  const k = Number(im.dataset.k || 0) + 1;
  if (im.src.includes('mlstatic.com') && k < VARIANTES.length) { im.dataset.k = k; im.src = otra(im.src, k); return; }
  const caja = im.closest('[data-quitar]');
  const enCarril = caja && caja.parentNode.id === 'd-carril';
  if (caja) caja.remove(); else im.style.visibility = 'hidden';
  if (enCarril) {  // su miniatura se va con ella: si no, cada miniatura de atrás abriría la foto siguiente
    const m = $(`#d-miniaturas [data-i="${caja.dataset.foto}"]`); if (m) m.remove();
    marcarFoto();
  }
}, true);

// ---------- análisis de precio: historial real si lo tenemos; si no, precio de lista contra hoy (nunca datos inventados) ----------
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const fechaCorta = (f) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); return m ? `${Number(m[3])} ${MESES[Number(m[2]) - 1]}` : ''; };
let idGraf = 0;
function curvaReal(o, w, h) {
  const pts = o.historial.map((p) => p[1]);
  if (o.ahora && pts[pts.length - 1] !== o.ahora) pts.push(o.ahora);
  const max = Math.max(...pts), min = Math.min(...pts), rango = max - min || 1, prom = pts.reduce((a, b) => a + b, 0) / pts.length;
  const Y = (v) => 8 + (1 - (v - min) / rango) * (h - 18);
  const xy = pts.map((v, i) => [i / (pts.length - 1) * w, Y(v)]);
  let d = `M${xy[0][0].toFixed(1)} ${xy[0][1].toFixed(1)}`, largo = 0;
  for (let i = 1; i < xy.length; i++) { const [x0, y0] = xy[i - 1], [x1, y1] = xy[i]; d += ` L${x1.toFixed(1)} ${y1.toFixed(1)}`; largo += Math.hypot(x1 - x0, y1 - y0); }
  const g = 'g' + (++idGraf), [ux, uy] = xy[xy.length - 1], im = pts.indexOf(min);
  const svg = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="--largo:${Math.ceil(largo) + 10}">
    <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B5592" stop-opacity=".2"/><stop offset="1" stop-color="#2B5592" stop-opacity="0"/></linearGradient></defs>
    <line class="area" x1="0" x2="${w}" y1="${Y(prom).toFixed(1)}" y2="${Y(prom).toFixed(1)}" stroke="#98A1B2" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>
    <path class="area" d="${d} L${w} ${h} L0 ${h} Z" fill="url(#${g})"/>
    <path class="curva" d="${d}" vector-effect="non-scaling-stroke"/>
    <circle class="area" cx="${xy[im][0].toFixed(1)}" cy="${xy[im][1].toFixed(1)}" r="3" fill="#fff" stroke="#2B5592" stroke-width="1.5"/>
    <circle class="area" cx="${ux.toFixed(1)}" cy="${uy.toFixed(1)}" r="4" fill="#2B5592" stroke="#fff" stroke-width="2"/></svg>`;
  return { svg, min, max, prom, n: pts.length, desde: fechaCorta(o.historial[0][0]), hasta: o.ahora ? 'Hoy' : fechaCorta(o.historial[o.historial.length - 1][0]) };
}
function analisis(o, modo = 'app') {
  const real = o.historial.length >= 3;
  const cuota = o.cuotas ? `${o.cuotas} × ${pesos(o.ahora / o.cuotas)}` : null;
  if (real) {
    const c = curvaReal(o, 300, modo === 'grande' ? 96 : 70);
    const bajoProm = Math.round((1 - o.ahora / c.prom) * 100);
    const veredicto = o.ahora <= c.min ? 'El más bajo que vimos' : bajoProm > 0 ? `${bajoProm}% debajo del promedio` : 'Cerca de su promedio';
    return `<div class="an ${modo}"><div class="an-ti"><span>Historial de precio · ${c.n} registros</span><span class="an-veredicto">${veredicto}</span></div>
      ${c.svg}<div class="an-eje"><span>${esc(c.desde)}</span><span>Promedio ${pesos(c.prom)}</span><span>Hoy</span></div>
      <div class="an-datos"><div><small>Mínimo</small><b>${pesos(c.min)}</b></div><div><small>Máximo</small><b>${pesos(c.max)}</b></div><div><small>Hoy</small><b>${pesos(o.ahora)}</b></div></div></div>`;
  }
  if (!(o.antes && o.antes > o.ahora)) return '';
  const w = Math.max(6, Math.round(o.ahora / o.antes * 100));
  return `<div class="an ${modo}"><div class="an-ti"><span>Análisis del precio</span><span class="an-veredicto">-${o.pct}% hoy</span></div>
    <div class="an-barras">
      <div class="an-fila"><span>Precio de lista</span><span class="an-pista"><i style="--w:100%"></i></span><b>${pesos(o.antes)}</b></div>
      <div class="an-fila hoy"><span>Hoy</span><span class="an-pista"><i style="--w:${w}%"></i></span><b>${pesos(o.ahora)}</b></div>
    </div>
    <div class="an-datos"><div><small>Ahorrás</small><b>${pesos(o.antes - o.ahora)}</b></div><div><small>Pagás</small><b>${w}% del total</b></div><div><small>${cuota ? 'Sin interés' : 'Envío'}</small><b>${esc(cuota || o.envio || 'Según vendedor')}</b></div></div>
    ${modo === 'grande' ? '<p class="an-nota">Precio y descuento informados por el programa oficial de afiliados de Mercado Libre.</p>' : ''}</div>`;
}

// un producto del catálogo sin precio de hoy: lo que valió cada vez que el canal oficial lo publicó
function preciosVistos(id) {
  const h = historialDe(id);
  if (!h.length) return '';
  const [f, v] = h[h.length - 1], c = h.length >= 3 ? curvaReal({historial: h}, 300, 96) : null, min = Math.min(...h.map((p) => p[1]));
  return `<div class="an grande dibujado"><div class="an-ti"><span>Precios que vimos</span>${h.length > 1 ? `<span class="an-veredicto">${h.length} registros</span>` : ''}</div>
    ${c ? `${c.svg}<div class="an-eje"><span>${esc(c.desde)}</span><span>Promedio ${pesos(c.prom)}</span><span>${esc(c.hasta)}</span></div>` : ''}
    <div class="an-datos"><div><small>Última oferta, ${esc(fechaCorta(f))}</small><b>${pesos(v)}</b></div>${h.length > 1 ? `<div><small>El más bajo</small><b>${pesos(min)}</b></div>` : ''}</div>
    <p class="an-nota">Precios publicados por el programa oficial de afiliados de Mercado Libre.</p></div>`;
}

// ---------- cabecera y palabra que se escribe sola ----------
const cab = $('#cabecera');
const vidrio = () => cab.classList.toggle('vidrio', scrollY > 40);
addEventListener('scroll', vidrio, {passive: true}); vidrio();
function tipear(palabras) {
  const el = $('#tipeo'); let i = 0, j = 0, borrando = false;
  if (QUIETO) { el.textContent = palabras[0]; return; }
  (function paso() {
    const p = palabras[i % palabras.length];
    j += borrando ? -1 : 1; el.textContent = p.slice(0, j);
    let espera = borrando ? 34 : 80;
    if (!borrando && j === p.length) { borrando = true; espera = 2000; }
    else if (borrando && j === 0) { borrando = false; i++; espera = 320; }
    setTimeout(paso, espera);
  })();
}
// Fijas y genéricas: muestran que se puede buscar de todo. No salen de las ofertas, que traen marcas y nombres cortados.
// Hasta 16 letras, para que entren en un celular. Cada visita las ve en otro orden, sin repetir hasta terminar la lista.
const BUSCABLES = ['esa tablet', 'esas zapatillas', 'ese perfume', 'esa freidora', 'ese televisor', 'esa mochila', 'ese colchón', 'esa bici', 'ese taladro',
  'esa cafetera', 'esos auriculares', 'esa silla', 'ese celular', 'esa campera', 'ese termo', 'esa notebook', 'esa pelota', 'ese ventilador', 'esa valija',
  'ese reloj', 'esa consola', 'ese juguete', 'esa lámpara', 'ese sillón', 'esa carpa', 'ese parlante', 'esa heladera', 'ese libro', 'esa parrilla',
  'ese monitor', 'esa licuadora', 'ese acolchado', 'esa cámara', 'esos anteojos', 'esa impresora', 'ese cochecito'];
function mezclar(xs) { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- búsqueda tolerante (sin tildes, palabras parciales y sinónimos comunes) ----------
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const SINONIMOS = {tablet: ['tab', 'ipad'], celular: ['smartphone', 'galaxy', 'iphone', 'motorola', 'xiaomi'], perfume: ['fragancia', 'eau', 'colonia', 'homem', 'parfum'],
  juego: ['ps5', 'ps4', 'playstation', 'xbox', 'nintendo'], maquillaje: ['corrector', 'base', 'labial', 'mascara', 'rimmel'], notebook: ['laptop', 'portatil'], auriculares: ['headset', 'buds', 'airpods']};
function coincide(o, q) {
  const heno = norm([o.nombre, o.titulo, nombreRubro(o.rubro), ...o.datos, ...o.ficha.map((f) => f.join(' '))].join(' '));
  const palabras = heno.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  return norm(q).split(/\s+/).filter(Boolean).every((t) => heno.includes(t) || palabras.some((w) => t.startsWith(w) && w.length >= 3)
    || (SINONIMOS[t] || []).some((s) => heno.includes(s)) || Object.entries(SINONIMOS).some(([k, ss]) => ss.includes(t) && heno.includes(k)));
}
function filtradas() {
  const q = $('#q').value.trim(), orden = $('#orden').value;
  const l = ofertas.filter((o) => (!rubro || o.rubro === rubro) && (!q || coincide(o, q)));
  if (orden === 'pct') l.sort((a, b) => b.pct - a.pct);
  else if (orden === 'barato') l.sort((a, b) => a.ahora - b.ahora);
  else l.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  return l;
}

// ---------- tarjetas y carrusel paginado ----------
function tarjeta(o) {
  const linea = [o.cuotas ? `${o.cuotas} cuotas sin interés` : '', o.envio ? `Envío ${o.envio}` : ''].filter(Boolean).join(' · ');
  return `<button class="tarjeta" type="button" data-id="${esc(o.id)}" data-quitar>
    <div class="img">${img(o.foto, 'loading="lazy"')}<span class="menos">-${o.pct}%</span><span class="tienda">Mercado Libre</span></div>
    <div class="cuerpo">
      <h4>${esc(corto(o))}</h4>
      <div class="precio"><span class="ahora">${pesos(o.ahora)}</span>${o.antes && o.antes > o.ahora ? `<span class="antes">${pesos(o.antes)}</span>` : ''}</div>
      <div class="pie-t">${linea ? `<span class="linea">${esc(linea)}</span>` : ''}<span class="ver">Ver detalle ${ICO.flecha}</span></div>
    </div></button>`;
}
const carr = { pagina: 0, paginas: 1, timer: null, pausa: false, T: 6000 };
const porVista = () => Number(getComputedStyle($('#carrusel')).getPropertyValue('--n')) || 3;
function pintar() {
  estadoLimpiar();
  $('#carrusel').hidden = false;
  const l = filtradas();
  const q = $('#q').value.trim().slice(0, 80);
  const esperando = !l.length && q.length >= 3 && !cacheML.has(claveML(q));
  $('#grilla').innerHTML = l.length ? l.map(tarjeta).join('')
    : esperando ? (modoML(q) === '1' ? cargando('Entendiendo lo que buscás', 'Lo traducimos al producto exacto y lo buscamos en Mercado Libre.')
      : cargando(`Buscando «${q}» en Mercado Libre`, 'Traemos productos reales con fotos y ficha técnica.'))
    : ofertas.length ? vacioBusqueda()
    : '<div class="vacio"><b>Las ofertas de hoy están por salir.</b>Sumate al canal de Telegram y te llegan apenas las publicamos.</div>';
  $('#grilla').classList.toggle('sola', !l.length);
  $('#carrusel').scrollLeft = 0;
  carr.pagina = 0;
  paginar();
}
function paginar() {
  const n = $$('#grilla .tarjeta').length;
  carr.paginas = Math.max(1, Math.ceil(n / porVista()));
  if (carr.pagina >= carr.paginas) carr.pagina = 0;
  $('#paginas').hidden = carr.paginas < 2;
  $('#puntos').innerHTML = Array.from({length: carr.paginas}, (_, i) => `<button type="button" aria-label="Página ${i + 1}" class="${i === carr.pagina ? 'on' : ''}" data-p="${i}" style="--t:${carr.T}ms"></button>`).join('');
  $('#ant').disabled = carr.pagina === 0; $('#sig').disabled = carr.pagina === carr.paginas - 1 && carr.paginas < 2;
  programar();
}
function ir(p, suave = true) {
  const tarjetas = $$('#grilla .tarjeta'), c = $('#carrusel');
  carr.pagina = (p + carr.paginas) % carr.paginas;
  const t = tarjetas[carr.pagina * porVista()];
  if (t) c.scrollTo({left: t.offsetLeft - $('#grilla').offsetLeft, behavior: suave && !QUIETO ? 'smooth' : 'auto'});
  paginar();
}
function programar() {
  clearTimeout(carr.timer);
  if (carr.paginas < 2 || carr.pausa || QUIETO) return;
  carr.timer = setTimeout(() => ir(carr.pagina + 1), carr.T);
}
function pausar(si) { carr.pausa = si; $('#ofertas').classList.toggle('carrusel-pausa', si); if (!si) paginar(); else clearTimeout(carr.timer); }
let tScroll;
$('#carrusel').addEventListener('scroll', () => {
  clearTimeout(tScroll);
  tScroll = setTimeout(() => {
    const t = $$('#grilla .tarjeta'); if (t.length < 2) return;
    const paso = (t[1].offsetLeft - t[0].offsetLeft) * porVista();
    const c = $('#carrusel'), fin = c.scrollLeft + c.clientWidth >= c.scrollWidth - 4;
    const p = fin ? carr.paginas - 1 : Math.round(c.scrollLeft / paso);
    if (p !== carr.pagina) { carr.pagina = p; paginar(); }
  }, 120);
}, {passive: true});
// con mouse se pausa al pasar por encima; en celulares solo se frena el temporizador (sin tocar estilos, para no perder el toque)
$('#carrusel').addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pausar(true); });
$('#carrusel').addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') pausar(false); });
$('#carrusel').addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) pausar(true); });
$('#carrusel').addEventListener('focusout', () => { if (!carr.pausa) return; pausar(false); });
$('#carrusel').addEventListener('touchstart', () => { carr.pausa = true; clearTimeout(carr.timer); }, {passive: true});
$('#carrusel').addEventListener('touchend', () => setTimeout(() => pausar(false), 4000), {passive: true});
$('#puntos').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) ir(Number(b.dataset.p)); });
$('#ant').addEventListener('click', () => ir(carr.pagina - 1));
$('#sig').addEventListener('click', () => ir(carr.pagina + 1));
$('#carrusel').addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') ir(carr.pagina + 1); if (e.key === 'ArrowLeft') ir(carr.pagina - 1); });
let tRes; addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(paginar, 150); });

// ---------- detalle completo de la oferta, en nuestra web ----------
let ultimoFoco = null;
function abrir(o) {
  ultimoFoco = document.activeElement;
  const fila = (k, v) => v ? `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>` : '';
  const cond = [
    o.cuotas ? ['Cuotas', `${o.cuotas} sin interés de ${pesos(o.ahora / o.cuotas)}`] : null,
    o.envio ? ['Envío', o.envio] : null,
    o.garantia ? ['Garantía', o.garantia] : null,
    o.antes && o.antes > o.ahora ? ['Ahorrás', pesos(o.antes - o.ahora)] : null,
  ].filter(Boolean);
  $('#detalle-hoja').innerHTML = `
    <button class="cerrar" type="button" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    ${galeria(o.fotos.length ? o.fotos : [o.foto], o.nombre)}
    <div class="d-info">
      <div class="d-sello"><span class="menos">-${o.pct}% de descuento</span><span class="tienda">Mercado Libre</span></div>
      <h2 id="d-titulo">${esc(o.nombre)}</h2>
      <div class="precio"><span class="ahora">${pesos(o.ahora)}</span>${o.antes && o.antes > o.ahora ? `<span class="antes">${pesos(o.antes)}</span>` : ''}</div>
      ${o.frase ? `<p class="d-frase">${esc(o.frase)}</p>` : ''}
      ${cond.length ? `<div class="d-condiciones">${cond.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>` : ''}
      ${o.conEnvio ? formEnvio() : ''}
      ${analisis(o, 'grande')}
      ${o.datos.length ? `<p class="d-titulo-lista">Lo que tenés que saber</p><div class="d-lista">${o.datos.map((d) => { const k = d.indexOf(':'); return k > 0 ? fila(d.slice(0, k), d.slice(k + 1).trim()) : `<div><b style="text-align:left">${esc(d)}</b></div>`; }).join('')}</div>` : ''}
      ${o.ficha.length ? `<p class="d-titulo-lista">Ficha técnica</p><div class="d-lista">${o.ficha.map(([k, v]) => fila(k, v)).join('')}</div>` : ''}
      ${o.incluye || o.ideal ? `<div class="d-lista">${fila('Incluye', o.incluye)}${fila('Ideal para', o.ideal)}</div>` : ''}
      <div class="d-acciones">
        <a class="boton comprar" href="${esc(o.link)}" target="_blank" rel="sponsored noopener">Comprar en Mercado Libre</a>
        <p class="d-apoyo">Si te sirvió, comprá desde este botón: te sale lo mismo y nos ayudás a seguir buscando ofertas.</p>
        <a class="boton tg" href="https://t.me/vueltoapp_ar" target="_blank" rel="noopener"><svg class="ico-tg" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-tg"/></svg><span>Recibir ofertas así en Telegram</span></a>
      </div>
      <p class="d-nota">Link de afiliado · Precio y stock según el vendedor.</p>
    </div>`;
  const hist = $('.an', $('#detalle-hoja'));
  if (hist) { hist.classList.remove('dibujado'); requestAnimationFrame(() => requestAnimationFrame(() => hist.classList.add('dibujado'))); }
  mostrarDetalle('#' + o.id);
  if (o.conEnvio) armarEnvio(o);
}

// ---------- costo y fecha de entrega en el código postal de cada persona (lo calcula Mercado Libre) ----------
const guardado = {leer() { try { return localStorage.getItem('cp') || ''; } catch { return ''; } }, poner(v) { try { localStorage.setItem('cp', v); } catch { /* sin memoria: se escribe de nuevo */ } }};
const CP = /^[1-9]\d{3}$/;
const formEnvio = () => `<div class="d-envio"><form id="envio" novalidate><label for="cp"><b>¿Cuánto sale y cuándo te llega?</b></label>
  <div><input id="cp" inputmode="numeric" autocomplete="postal-code" maxlength="4" placeholder="Código postal"><button type="submit">Calcular</button></div></form><div id="envio-res" aria-live="polite"></div></div>`;
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const diaEntrega = (f) => `${DIAS[new Date(f + 'T12:00:00Z').getUTCDay()]} ${fechaCorta(f)}`;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
function filaEnvio(nombre, x) {
  const costo = num(x && x.costo, 1e7);
  if (costo === null || !FECHA.test(x.desde) || !FECHA.test(x.hasta)) return '';
  const cuando = x.hasta > x.desde ? `entre el ${diaEntrega(x.desde)} y el ${diaEntrega(x.hasta)}` : `el ${diaEntrega(x.desde)}`;
  return `<div><span>${nombre}, ${cuando}</span><b>${costo ? pesos(costo) : 'Gratis'}</b></div>`;
}
function armarEnvio(o) {
  const form = $('#envio'), campo = $('#cp'), res = $('#envio-res');
  const calcular = async () => {
    const cp = campo.value.trim();
    if (!CP.test(cp)) { res.innerHTML = '<p>Escribí los 4 números de tu código postal.</p>'; return; }
    guardado.poner(cp);
    res.innerHTML = '<p>Calculando…</p>';
    let html = '<p>No pudimos calcularlo ahora. Lo ves en Mercado Libre antes de pagar.</p>';
    try {
      const r = await fetch(`${API}/envio?id=${encodeURIComponent(o.id)}&cp=${cp}`, {credentials: 'omit', referrerPolicy: 'no-referrer'});
      if (r.ok) {
        const j = await r.json(), de = (a) => (Array.isArray(a) ? a.slice(0, 2) : []);
        const filas = de(j.domicilio).map((x) => filaEnvio('A tu casa', x)).join('') + de(j.retiro).slice(0, 1).map((x) => filaEnvio('Retirás en un punto', x)).join('');
        html = filas ? `<div class="d-lista">${filas}</div><p>Calculado por Mercado Libre para el código postal ${cp}.</p>` : '<p>Mercado Libre no informa envíos de esta publicación a ese código postal.</p>';
      }
    } catch { /* queda el aviso */ }
    if (res.isConnected && campo.value.trim() === cp) res.innerHTML = html;
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); calcular(); });
  campo.value = guardado.leer();
  if (CP.test(campo.value)) calcular();
}
function mostrarDetalle(hash) {
  $('#detalle').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#detalle-hoja').scrollTop = 0;
  $('#detalle-hoja').focus();
  armarGaleria();
  pausar(true);
  if (location.hash !== hash) history.pushState(null, '', hash);
}

// galería de fotos: se desliza con el dedo, con flechas o tocando las miniaturas
function galeria(fotos, nombre) {
  const fs = fotos.filter(Boolean).slice(0, 12);
  return `<div class="d-galeria">
    <div class="d-visor">
      <div class="d-carril" id="d-carril" tabindex="0" aria-roledescription="carrusel" aria-label="Fotos del producto">
        ${fs.map((f, i) => `<div class="d-foto" data-foto="${i}" data-quitar>${img(f, `alt="${esc(nombre)}${fs.length > 1 ? ` · foto ${i + 1}` : ''}" ${i ? 'loading="lazy"' : ''}`)}</div>`).join('')}
      </div>
      ${fs.length > 1 ? `<button class="d-flecha ant" type="button" data-mover="-1" aria-label="Foto anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg></button>
      <button class="d-flecha sig" type="button" data-mover="1" aria-label="Foto siguiente"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>
      <div class="d-puntos" id="d-puntos" aria-hidden="true"></div>` : ''}
      ${fs.length ? `<button class="d-ampliar" type="button" data-ampliar aria-label="Ampliar la foto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5M11 8v6M8 11h6"/></svg></button>
      <div class="d-lente" id="d-lente" aria-hidden="true"></div><div class="d-ampliada" id="d-ampliada" aria-hidden="true"></div>` : ''}
    </div>
    ${fs.length > 1 ? `<div class="d-miniaturas" id="d-miniaturas">${fs.map((f, i) => `<button type="button" data-i="${i}" class="${i ? '' : 'activa'}" data-quitar aria-label="Ver foto ${i + 1}">${img(f, 'loading="lazy"')}</button>`).join('')}</div>` : ''}
  </div>`;
}
let fotoI = 0;
function fotoActual() { const c = $('#d-carril'); return c ? Math.round(c.scrollLeft / Math.max(1, c.clientWidth)) : 0; }
function irFoto(i, suave = true) {
  const c = $('#d-carril'); if (!c || !c.children.length) return;
  const n = c.children.length; i = (i + n) % n;
  fotoI = i;
  c.scrollTo({left: i * c.clientWidth, behavior: suave && !QUIETO ? 'smooth' : 'auto'});
  marcarFoto(i);
}
function marcarFoto(elegida) {
  const c = $('#d-carril'); if (!c) return;
  const i = elegida ?? fotoActual(), n = c.children.length;
  $$('#d-miniaturas button').forEach((b, k) => b.classList.toggle('activa', k === i));
  const p = $('#d-puntos');
  if (p) p.innerHTML = n > 1 ? Array.from({length: n}, (_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('') : '';
  const m = $$('#d-miniaturas button')[i]; if (m) m.scrollIntoView({block: 'nearest', inline: 'nearest'});
}
function armarGaleria() {
  const c = $('#d-carril'); if (!c) return;
  fotoI = 0;
  let t; c.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { fotoI = fotoActual(); marcarFoto(fotoI); }, 120); }, {passive: true});
  c.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); irFoto(fotoI + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); irFoto(fotoI - 1); } if (e.key === 'Enter') { e.preventDefault(); abrirVisor(); } });
  armarLente(c);
  c.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && e.cancelable) { e.preventDefault(); abrirVisor(); tocarVisor(e); } }, {passive: false});
  for (const t of ['touchmove', 'touchend', 'touchcancel']) c.addEventListener(t, (e) => { if (visorAbierto()) tocarVisor(e); }, {passive: false});
  marcarFoto();
  // el navegador no baja las fotos que quedan fuera del carril hasta que se deslizan: apenas llega la primera (o si tarda),
  // se piden las demás, así al deslizar ya están y la que no exista no deja un hueco
  const fotos = c.querySelectorAll('img'), traer = () => fotos.forEach((f) => { f.loading = 'eager'; });
  if (fotos[0] && fotos[0].complete && fotos[0].naturalWidth) traer();
  else { if (fotos[0]) fotos[0].addEventListener('load', traer, {once: true}); setTimeout(traer, 2500); }
}

// ---------- zoom de las fotos ----------
// con mouse: una lente marca la zona y al costado se ve ampliada, sobre la columna de datos
function armarLente(c) {
  const visor = c.parentNode, lente = $('#d-lente'), panel = $('#d-ampliada');
  if (!lente || !panel) return;
  const quitar = () => visor.classList.remove('con-lente');
  c.addEventListener('pointermove', (e) => {
    const foto = e.target.closest('.d-foto'), f = foto && $('img', foto), info = $('#detalle-hoja .d-info');
    if (e.pointerType !== 'mouse' || !f || !f.naturalWidth || !info) return quitar();
    const v = visor.getBoundingClientRect(), i = info.getBoundingClientRect(), r = f.getBoundingClientRect();
    if (i.left < v.right || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return quitar();  // en una columna no hay costado: se amplía con un clic
    const W = i.width - 32, H = v.height, z = Math.min(3, Math.max(2.2, f.naturalWidth / r.width));
    const lw = Math.min(r.width, W / z), lh = Math.min(r.height, H / z);
    const x = Math.min(r.width - lw, Math.max(0, e.clientX - r.left - lw / 2)), y = Math.min(r.height - lh, Math.max(0, e.clientY - r.top - lh / 2));
    Object.assign(lente.style, {width: lw + 'px', height: lh + 'px', transform: `translate(${r.left - v.left + x}px,${r.top - v.top + y}px)`});
    Object.assign(panel.style, {left: i.left - v.left + 16 + 'px', width: W + 'px'});
    let g = panel.firstElementChild;
    if (!g || g.src !== f.src) { panel.innerHTML = img(f.src); g = panel.firstElementChild; }
    Object.assign(g.style, {width: r.width * z + 'px', height: r.height * z + 'px',
      transform: `translate(${Math.max(0, (W - r.width * z) / 2) - x * z}px,${Math.max(0, (H - r.height * z) / 2) - y * z}px)`});
    visor.classList.add('con-lente');
  });
  c.addEventListener('pointerleave', quitar);
  c.addEventListener('scroll', quitar, {passive: true});
}

// en el celular (o con un clic): la foto a pantalla completa, con pellizco, doble toque y arrastre
const ZOOM = {max: 4, toque: 2.5};
const vz = {i: 0, s: 1, x: 0, y: 0, gesto: null, toque: null, foco: null, saltear: false};
const visorAbierto = () => { const v = $('#visor'); return !!v && !v.hidden; };
function crearVisor() {
  $('#detalle').insertAdjacentHTML('beforeend', `<div class="visor" id="visor" role="dialog" aria-modal="true" aria-label="Foto ampliada" hidden>
    <div class="vz-escena" id="vz-escena"><div class="vz-tira" id="vz-tira"></div></div>
    <span class="vz-cuenta" id="vz-cuenta" aria-live="polite"></span>
    <button class="cerrar" type="button" data-vz="cerrar" aria-label="Cerrar la foto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <button class="d-flecha ant" type="button" data-vz="-1" aria-label="Foto anterior"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg></button>
    <button class="d-flecha sig" type="button" data-vz="1" aria-label="Foto siguiente"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></button>
    <p class="vz-ayuda"><span class="con-dedo">Pellizcá o tocá dos veces para acercar</span><span class="con-mouse">Hacé clic para acercar</span></p>
  </div>`);
  const v = $('#visor'), escena = $('#vz-escena');
  v.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-vz]'); if (!b) return;
    if (b.dataset.vz === 'cerrar') cerrarVisor(); else pasarVisor(Number(b.dataset.vz));
  });
  v.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') pasarVisor(1);
    if (e.key === 'ArrowLeft') pasarVisor(-1);
    if (e.key === '+') acercar(vz.s * 1.5);
    if (e.key === '-') acercar(vz.s / 1.5);
  });
  for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) escena.addEventListener(t, tocarVisor, {passive: false});
  escena.addEventListener('wheel', (e) => { e.preventDefault(); acercar(vz.s * Math.exp(-e.deltaY / 400), punto(e), true); }, {passive: false});
  escena.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button) return;
    e.preventDefault(); escena.setPointerCapture(e.pointerId); vz.gesto = {tipo: 'mouse', p: punto(e), x: vz.x, y: vz.y, movio: false};
  });
  escena.addEventListener('pointermove', (e) => {
    const g = vz.gesto; if (!g || g.tipo !== 'mouse') return;
    const p = punto(e); if (Math.hypot(p.x - g.p.x, p.y - g.p.y) > 5) g.movio = true;
    if (g.movio) { vz.x = g.x + p.x - g.p.x; vz.y = g.y + p.y - g.p.y; pintarVisor(true); }
  });
  escena.addEventListener('pointerup', (e) => {
    const g = vz.gesto; if (!g || g.tipo !== 'mouse') return;
    vz.gesto = null; if (!g.movio) acercar(vz.s > 1 ? 1 : ZOOM.toque, punto(e));
  });
  escena.addEventListener('pointercancel', (e) => { if (e.pointerType === 'mouse') vz.gesto = null; });
  addEventListener('resize', () => { if (visorAbierto()) acercar(1); });
}
function abrirVisor() {
  const fotos = $$('#d-carril .d-foto img'); if (!fotos.length || visorAbierto()) return;
  if (!$('#visor')) crearVisor();
  // las mismas direcciones que ya cargaron en la galería: no se vuelve a probar variante por variante
  $('#vz-tira').innerHTML = fotos.map((f) => `<div class="vz-foto">${img(f.src, `data-k="${Number(f.dataset.k || 0)}" draggable="false"`)}</div>`).join('');
  Object.assign(vz, {i: Math.min(fotoI, fotos.length - 1), s: 1, x: 0, y: 0, gesto: null, toque: null, foco: document.activeElement});
  const v = $('#visor');
  v.classList.toggle('una', fotos.length < 2); v.classList.remove('usado'); v.hidden = false;
  $('.d-visor').classList.remove('con-lente');
  $('#detalle-hoja').inert = true;
  $('[data-vz="cerrar"]', v).focus({preventScroll: true});
  history.pushState({visor: true}, '', location.hash);  // el botón Atrás del celular cierra la foto, no la oferta
  pintarVisor(true);
}
function cerrarVisor(volver = true) {
  if (!visorAbierto()) return;
  $('#visor').hidden = true; $('#detalle-hoja').inert = false; vz.gesto = null;
  if (volver) { vz.saltear = true; history.back(); }
  irFoto(vz.i, false);
  const f = vz.foco && vz.foco.isConnected ? vz.foco : $('#detalle-hoja');
  f.focus({preventScroll: true});
}
const punto = (e) => { const r = $('#vz-escena').getBoundingClientRect(); return {x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2}; };
// la foto nunca se va del borde: se mueve solo lo que sobresale de la pantalla
function limitar() {
  const e = $('#vz-escena'), f = $$('#vz-tira img')[vz.i], W = e.clientWidth, H = e.clientHeight;
  const cs = f && f.naturalWidth ? Math.min(f.clientWidth / f.naturalWidth, f.clientHeight / f.naturalHeight) : 0;
  const mx = Math.max(0, ((cs ? f.naturalWidth * cs : W) * vz.s - W) / 2), my = Math.max(0, ((cs ? f.naturalHeight * cs : H) * vz.s - H) / 2);
  vz.x = Math.min(mx, Math.max(-mx, vz.x)); vz.y = Math.min(my, Math.max(-my, vz.y));
}
function pintarVisor(seco = false, dx = 0, dy = 0) {
  limitar();
  const v = $('#visor'), fs = $$('#vz-tira img');
  v.classList.toggle('seco', seco); v.classList.toggle('cerca', vz.s > 1);
  if (vz.s > 1) v.classList.add('usado');
  $('#vz-tira').style.transform = `translate(calc(${-100 * vz.i}% + ${dx}px),${dy}px)`;
  fs.forEach((f, k) => { f.style.transform = k === vz.i ? `translate(${vz.x}px,${vz.y}px) scale(${vz.s})` : ''; });
  v.style.setProperty('--fondo-visor', String(1 - Math.min(.6, Math.abs(dy) / 400)));
  const t = `${vz.i + 1} de ${fs.length}`; if ($('#vz-cuenta').textContent !== t) $('#vz-cuenta').textContent = t;
}
function acercar(s, p = {x: 0, y: 0}, seco = false) {
  s = Math.min(ZOOM.max, Math.max(1, s));
  vz.x = p.x - (p.x - vz.x) * s / vz.s; vz.y = p.y - (p.y - vz.y) * s / vz.s; vz.s = s;
  pintarVisor(seco);
}
function pasarVisor(d) {
  const n = $$('#vz-tira img').length;
  vz.i = Math.min(n - 1, Math.max(0, vz.i + d)); vz.s = 1; vz.x = vz.y = 0;
  pintarVisor();
}
function tocarVisor(e) {
  if (e.cancelable) e.preventDefault();
  const ts = [...e.touches].map(punto), g = vz.gesto;
  if (e.type === 'touchcancel') { vz.gesto = null; pintarVisor(); return; }
  if (e.type === 'touchstart' || (e.type === 'touchend' && ts.length)) {  // cambia la cantidad de dedos: el gesto sigue desde donde está
    if (ts.length > 1) {
      vz.toque = null;
      vz.gesto = {tipo: 'pellizco', d: Math.hypot(ts[0].x - ts[1].x, ts[0].y - ts[1].y) || 1, m: {x: (ts[0].x + ts[1].x) / 2, y: (ts[0].y + ts[1].y) / 2}, s: vz.s, x: vz.x, y: vz.y};
      pintarVisor(true);
    } else vz.gesto = {tipo: 'dedo', p: ts[0], x: vz.x, y: vz.y, t: Date.now(), movio: e.type === 'touchend', eje: '', dx: 0, dy: 0};
    return;
  }
  if (!g) return;
  if (e.type === 'touchmove') {
    if (g.tipo === 'pellizco' && ts.length > 1) {
      const d = Math.hypot(ts[0].x - ts[1].x, ts[0].y - ts[1].y), m = {x: (ts[0].x + ts[1].x) / 2, y: (ts[0].y + ts[1].y) / 2};
      vz.s = Math.min(ZOOM.max, Math.max(1, g.s * d / g.d));
      vz.x = m.x - (g.m.x - g.x) * vz.s / g.s; vz.y = m.y - (g.m.y - g.y) * vz.s / g.s;
      pintarVisor(true);
    } else if (g.tipo === 'dedo') {
      const dx = ts[0].x - g.p.x, dy = ts[0].y - g.p.y;
      if (!g.movio && Math.hypot(dx, dy) < 10) return;
      g.movio = true;
      if (vz.s > 1) { vz.x = g.x + dx; vz.y = g.y + dy; pintarVisor(true); return; }
      if (!g.eje) g.eje = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      const n = $$('#vz-tira img').length, borde = (vz.i === 0 && dx > 0) || (vz.i === n - 1 && dx < 0);
      g.dx = g.eje === 'x' ? (borde ? dx / 3 : dx) : 0; g.dy = g.eje === 'y' ? Math.max(0, dy) : 0;
      pintarVisor(true, g.dx, g.dy);
    }
    return;
  }
  // se levantó el último dedo
  vz.gesto = null;
  if (g.tipo !== 'dedo') { pintarVisor(); return; }
  const rapido = Date.now() - g.t < 300;
  if (!g.movio) {
    const u = vz.toque;
    if (u && Date.now() - u.t < 320 && Math.hypot(u.p.x - g.p.x, u.p.y - g.p.y) < 40) { vz.toque = null; acercar(vz.s > 1 ? 1 : ZOOM.toque, g.p); }
    else vz.toque = rapido ? {t: Date.now(), p: g.p} : null;
    return;
  }
  if (vz.s > 1) return pintarVisor();
  if (g.dy > (rapido ? 50 : 120)) return cerrarVisor();
  if (Math.abs(g.dx) > (rapido ? 40 : Math.min(110, $('#vz-escena').clientWidth / 3))) return pasarVisor(g.dx < 0 ? 1 : -1);
  pintarVisor();
}

function cerrar(volver = true) {
  if ($('#detalle').hidden) return;
  cerrarVisor(false);
  $('#detalle').hidden = true; document.body.style.overflow = '';
  if (volver && location.hash) history.pushState(null, '', location.pathname);
  if (ultimoFoco) ultimoFoco.focus({preventScroll: true});
  pausar(false);
}
function tarjetaTocada(e) {
  const t = e.target.closest('.tarjeta'); if (!t) return null;
  return ofertas.find((x) => x.id === t.dataset.id) || null;
}
let toque0 = null, ultimoToque = 0;
$('#grilla').addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') toque0 = {x: e.clientX, y: e.clientY, t: Date.now()}; });
$('#grilla').addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse' || !toque0) return;
  const quieto = Math.hypot(e.clientX - toque0.x, e.clientY - toque0.y) < 10 && Date.now() - toque0.t < 600;
  toque0 = null;
  const o = quieto && tarjetaTocada(e);
  if (o) { e.preventDefault(); abrir(o); ultimoToque = Date.now(); }
});
$('#grilla').addEventListener('click', (e) => {
  if (Date.now() - ultimoToque < 700) return;
  if (e.target.closest('[data-limpiar]')) { $('#q').value = ''; elegirRubro(''); return; }
  const t = e.target.closest('.tarjeta'); if (!t) return;
  const o = ofertas.find((x) => x.id === t.dataset.id); if (o) abrir(o);
});
$('#detalle').addEventListener('click', (e) => {
  if (Date.now() - ultimoToque < 700) return; // el clic fantasma del mismo toque que abrió el detalle
  if (e.target.closest('[data-cerrar]')) return cerrar();
  const m = e.target.closest('[data-i]');
  if (m) { irFoto([...m.parentNode.children].indexOf(m)); return; }
  const mv = e.target.closest('[data-mover]');
  if (mv) { irFoto(fotoI + Number(mv.dataset.mover)); return; }
  if (e.target.closest('[data-ampliar]') || e.target.closest('.d-foto')) { abrirVisor(); return; }
  const lm = e.target.closest('[data-leer]');
  if (lm) { const d = lm.previousElementSibling; d.classList.toggle('abierta'); lm.textContent = d.classList.contains('abierta') ? 'Leer menos' : 'Leer la descripción completa'; }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (visorAbierto()) cerrarVisor(); else cerrar(); } });
const desdeHash = () => {
  const id = decodeURIComponent(location.hash.slice(1));
  if (/^p-MLA\d{4,14}$/.test(id)) return abrirML({id: id.slice(2)});
  const o = id && ofertas.find((x) => x.id === id); o ? abrir(o) : cerrar(false);
};
addEventListener('popstate', () => {
  if (vz.saltear) { vz.saltear = false; return; }  // la foto ya se cerró con su botón: la oferta queda como estaba
  if (visorAbierto()) { cerrarVisor(false); return; }
  desdeHash();
});

// ---------- la app imaginada, funcionando dentro del celular ----------
const visible = new Map();
const io = new IntersectionObserver((es) => es.forEach((e) => { visible.set(e.target, e.isIntersecting); if (e.isIntersecting && e.target._despertar) e.target._despertar(); }), {threshold: .15});
const esperarVisible = (el) => visible.get(el) && !document.hidden ? Promise.resolve() : new Promise((r) => { el._despertar = () => { el._despertar = null; r(); }; });
document.addEventListener('visibilitychange', () => { if (!document.hidden) $$('[data-observa]').forEach((el) => visible.get(el) && el._despertar && el._despertar()); });
function tocar(el) { if (!el) return; const t = document.createElement('span'); t.className = 'toque'; el.style.position ||= 'relative'; el.appendChild(t); setTimeout(() => t.remove(), 800); }

function armarApp(base) {
  const app = $('#app');
  const rubrosApp = ['Todo', ...new Set(base.map((o) => nombreRubro(o.rubro)).filter(Boolean))].slice(0, 4);
  app.innerHTML = `
    <div class="a-estado"><span>19:10</span><svg viewBox="0 0 54 11" fill="currentColor"><rect x="0" y="7" width="3" height="4" rx="1"/><rect x="5" y="5" width="3" height="6" rx="1"/><rect x="10" y="2.5" width="3" height="8.5" rx="1"/><rect x="15" y="0" width="3" height="11" rx="1"/><path d="M27 2.2a9 9 0 0 1 6.4 2.6l1-1A10.4 10.4 0 0 0 27 .8a10.4 10.4 0 0 0-7.4 3l1 1A9 9 0 0 1 27 2.2zm0 3.4a5.6 5.6 0 0 1 4 1.6l1-1a7 7 0 0 0-10 0l1 1a5.6 5.6 0 0 1 4-1.6zm0 3.3-1.6 1.6L27 12l1.6-1.5z"/><rect x="38" y=".5" width="14" height="10" rx="3" fill="none" stroke="currentColor" opacity=".5"/><rect x="39.5" y="2" width="10" height="7" rx="1.6"/></svg></div>
    <div class="a-vista a-inicio">
      <div class="a-cab"><div><small>Hola, buen día</small><b>Ofertas de hoy</b></div><img src="marca.png" alt=""></div>
      <div class="a-busca">${ICO.lupa}<span class="a-q"></span></div>
      <div class="a-chips">${rubrosApp.map((r, i) => `<span class="${i ? '' : 'on'}">${esc(r)}</span>`).join('')}</div>
      <div class="a-orden"><span>Ordenado por <b>mayor descuento</b></span><span>${base.length} ofertas</span></div>
      <div class="a-lista"><div class="a-pista">${base.map((o, i) => `
        <div class="a-item" data-i="${i}"><span class="r">${i + 1}</span><span class="ph">${img(o.foto)}</span>
          <div><div class="nm">${esc(corto(o))}</div><div class="pr"><b>${pesos(o.ahora)}</b><span class="pill">-${o.pct}%</span></div>
          <div class="cu">${esc([o.cuotas ? o.cuotas + ' cuotas sin interés' : '', o.envio ? 'Envío ' + o.envio : ''].filter(Boolean).join(' · ') || 'Compra Protegida')}</div></div></div>`).join('')}</div></div>
    </div>
    <div class="a-nav">
      <span class="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/></svg>Inicio</span>
      <span>${ICO.lupa}Buscar</span>
      <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>Alertas</span>
      <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>Guardados</span>
    </div>
    <div class="a-vista a-ficha"></div>
    <div class="a-toast">${ICO.escudo}<div><b>Te llevamos a Mercado Libre</b><span>Pagás ahí, con Compra Protegida</span></div></div>`;
}
function fichaApp(o) {
  const filas = [
    o.cuotas ? ['Cuotas', `${o.cuotas} sin interés de ${pesos(o.ahora / o.cuotas)}`] : null,
    o.envio ? ['Envío', o.envio] : null,
    ...o.datos.slice(0, 3).map((d) => { const k = d.indexOf(':'); return k > 0 ? [d.slice(0, k), d.slice(k + 1).trim()] : null; }),
  ].filter(Boolean);
  const fotos = o.fotos.slice(0, 5);
  return `
    <button class="f-boton f-atras" type="button" tabindex="-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg></button>
    <button class="f-boton f-guardar" type="button" tabindex="-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>
    <div class="f-fotos">${fotos.map((f, i) => img(f, `class="${i ? '' : 'on'}"`)).join('')}${fotos.length > 1 ? `<div class="f-puntos">${fotos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</div>
    <div class="f-cuerpo">
      <h4>${esc(o.nombre)}</h4>
      <div class="f-precio"><b>${pesos(o.ahora)}</b>${o.antes && o.antes > o.ahora ? `<s>${pesos(o.antes)}</s>` : ''}</div>
      <span class="f-real">${ICO.baja.replace('<svg', '<svg width="12" height="12"')}-${o.pct}% de descuento hoy</span>
      ${analisis(o, 'app')}
      <div class="f-filas">${filas.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
    </div>
    <div class="f-comprar"><div class="bt"><i></i><span>Comprar en Mercado Libre</span></div><small>Link de afiliado · Compra Protegida</small></div>`;
}
async function demoApp(base) {
  const app = $('#app'), escena = $('.escena'), aviso = $('#aviso');
  escena.dataset.observa = ''; io.observe(escena);
  armarApp(base);
  const pista = $('.a-pista', app), items = $$('.a-item', app), busca = $('.a-busca', app), q = $('.a-q', app);
  const ficha = $('.a-ficha', app), toast = $('.a-toast', app), chips = $$('.a-chips span', app);
  if (QUIETO) return;
  for (let vuelta = 0; ; vuelta++) {
    const k = vuelta % base.length, o = base[k];
    await esperarVisible(escena);
    // el aviso de baja de precio, como llega al celular
    $('#aviso-txt').textContent = `Bajó ${o.pct}% ${corto(o)}. Ahora ${pesos(o.ahora)}.`;
    aviso.classList.add('ver');
    await dormir(900);
    pista.style.transform = `translateY(-${Math.min(items.length - 1, 2) * 50}px)`;
    await dormir(1700);
    pista.style.transform = '';
    await dormir(900);
    // busca el producto
    tocar(busca); busca.classList.add('foco');
    await dormir(400);
    const termino = norm(corto(o).split(/\s+/).find((w) => w.length >= 4) || corto(o)).slice(0, 10);
    for (const c of termino) { q.textContent += c; await dormir(85); }
    await dormir(300);
    items.forEach((it, i) => it.classList.toggle('fuera', i !== k && !norm(corto(base[i])).includes(termino)));
    const rubroO = nombreRubro(o.rubro);
    chips.forEach((c) => c.classList.toggle('on', c.textContent === rubroO));
    await dormir(1100);
    // abre la ficha
    tocar(items[k]); items[k].classList.add('apretado');
    await dormir(260);
    items[k].classList.remove('apretado');
    ficha.innerHTML = fichaApp(o);
    const cuerpo = $('.f-cuerpo', ficha), fotos = $$('.f-fotos img', ficha), puntos = $$('.f-puntos i', ficha), hist = $('.an', ficha);
    app.classList.add('ficha-on'); escena.classList.add('en-ficha');
    aviso.classList.remove('ver');
    await dormir(700);
    if (hist) hist.classList.add('dibujado');
    let f = 0;
    const giro = setInterval(() => { if (fotos.length < 2) return; fotos[f].classList.remove('on'); puntos[f] && puntos[f].classList.remove('on'); f = (f + 1) % fotos.length; fotos[f].classList.add('on'); puntos[f] && puntos[f].classList.add('on'); }, 1500);
    await dormir(2300);
    cuerpo.style.transform = 'translateY(-150px)';
    await dormir(2200);
    cuerpo.style.transform = '';
    await dormir(900);
    // compra en Mercado Libre
    const bt = $('.bt', ficha);
    tocar(bt); bt.classList.add('apretado');
    await dormir(220);
    bt.classList.remove('apretado'); bt.classList.add('cargando'); $('span', bt).textContent = 'Abriendo Mercado Libre';
    await dormir(700);
    toast.classList.add('ver');
    await dormir(2200);
    toast.classList.remove('ver');
    await dormir(400);
    clearInterval(giro);
    // vuelve al inicio para la próxima
    app.classList.remove('ficha-on'); escena.classList.remove('en-ficha'); busca.classList.remove('foco'); q.textContent = '';
    items.forEach((it) => it.classList.remove('fuera'));
    chips.forEach((c, i) => c.classList.toggle('on', i === 0));
    await dormir(1300);
  }
}

// ---------- cómo funciona: el flujo, ilustrado con ofertas reales ----------
function escenasVitrina(base) {
  const top = [...base].sort((a, b) => b.pct - a.pct), o = top[0], maxPct = top[0].pct || 1;
  const termino = norm(corto(o).split(/\s+/).find((w) => w.length >= 4) || corto(o)).slice(0, 12);
  const rubrosV = ['Todo', ...new Set(base.map((x) => nombreRubro(x.rubro)).filter(Boolean))].slice(0, 5);
  const filas = (o.datos.length ? o.datos : o.ficha.map((f) => f.join(': '))).slice(0, 3).map((d) => { const k = d.indexOf(':'); return k > 0 ? `<div><span>${esc(d.slice(0, k))}</span><b>${esc(d.slice(k + 1).trim())}</b></div>` : ''; }).join('');
  return [
    `<div class="esc" data-termino="${esc(termino)}">
      <div class="v-titulo"><span>Buscar</span><span>${base.length} ofertas vigentes</span></div>
      <div class="v-busca">${ICO.lupa}<span class="v-escribe"></span><span class="c"></span></div>
      <div class="v-sug">${top.slice(0, 3).map((x, i) => `<div class="v-fila ${i ? '' : 'marcada'}" style="transition-delay:${.5 + i * .12}s"><span class="ph">${img(x.foto)}</span><div><b>${esc(corto(x))}</b><small>${esc(nombreRubro(x.rubro))}</small></div><div class="p">${pesos(x.ahora)}<span class="pill">-${x.pct}%</span></div></div>`).join('')}</div>
      <div class="v-chips">${rubrosV.map((r, i) => `<span class="${i ? '' : 'on'}">${esc(r)}</span>`).join('')}</div>
    </div>`,
    `<div class="esc">
      <div class="v-chips" style="margin-top:0">${rubrosV.map((r, i) => `<span class="${i ? '' : 'on'}">${esc(r)}</span>`).join('')}</div>
      <div class="v-barra-orden"><span>${top.length} resultados</span><b>Mayor descuento <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg></b></div>
      ${top.slice(0, 4).map((x, i) => `<div class="v-rank" style="transition-delay:${.15 + i * .1}s"><span class="r">${i + 1}</span><span class="ph">${img(x.foto)}</span><div style="min-width:0"><b>${esc(corto(x))}</b><small>${pesos(x.ahora)}${x.antes ? ` · antes ${pesos(x.antes)}` : ''}</small></div><div><div class="v-medidor"><i data-w="${Math.round(x.pct / maxPct * 100)}"></i></div><small>-${x.pct}%</small></div></div>`).join('')}
      <p class="v-nota">${ICO.baja}<span>Cada oferta trae precio, descuento, cuotas y envío, para comparar de un vistazo.</span></p>
    </div>`,
    `<div class="esc"><div class="v-ficha">
      <span class="ph">${img(o.foto)}</span>
      <div style="min-width:0">
        <h5>${esc(o.nombre)}</h5>
        <div class="f-precio"><b>${pesos(o.ahora)}</b>${o.antes && o.antes > o.ahora ? `<s>${pesos(o.antes)}</s>` : ''}</div>
        <span class="f-real">-${o.pct}% de descuento hoy</span>
        ${analisis(o, 'app')}
        <div class="f-filas">${o.cuotas ? `<div><span>Cuotas</span><b>${o.cuotas} sin interés de ${pesos(o.ahora / o.cuotas)}</b></div>` : ''}${filas}</div>
      </div></div></div>`,
    `<div class="esc"><div class="v-entrega">
      <div>
        <div class="v-fila marcada" style="opacity:1;transform:none;padding:12px"><span class="ph">${img(o.foto)}</span><div style="min-width:0"><b>${esc(corto(o))}</b><small>${o.cuotas ? `${o.cuotas} cuotas sin interés` : 'Compra Protegida'}</small></div><div class="p">${pesos(o.ahora)}</div></div>
        <div class="v-boton" style="margin-top:14px">Ver en Mercado Libre ${ICO.flecha.replace('<svg', '<svg width="16" height="16"')}</div>
        <p class="v-nota">${ICO.escudo}<span>Link de afiliado. Comprás directo en Mercado Libre, sin costo extra.</span></p>
      </div>
      <div class="v-linea"><span class="prog"></span>
        <div class="v-hito" style="--d:.5s"><b>Pagás en Mercado Libre</b><span>Con Compra Protegida y las cuotas del vendedor</span></div>
        <div class="v-hito" style="--d:1.3s"><b>Preparan tu envío</b><span>Seguís el paquete desde tu cuenta de Mercado Libre</span></div>
        <div class="v-hito" style="--d:2.4s"><b>Llega a tu casa</b><span>${o.envio ? 'Envío ' + esc(o.envio) : 'Envío a todo el país'}</span></div>
      </div>
    </div></div>`,
  ];
}
function pasos(base) {
  const caja = $('#vitrina'), lis = $$('#pasos li'), seccion = $('.flujo');
  caja.innerHTML = escenasVitrina(base).join('');
  const escs = $$('.esc', caja), T = 6500;
  let actual = -1, timer = null, tipeo = null;
  seccion.dataset.observa = ''; io.observe(seccion);
  const mostrar = (i) => {
    actual = i;
    lis.forEach((li, j) => { li.classList.toggle('activo', j === i); if (j === i) { const b = $('.barra-paso', li); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; } });
    escs.forEach((e, j) => e.classList.toggle('on', j === i));
    $$('.v-medidor i', caja).forEach((m) => { m.style.width = i === 1 ? m.dataset.w + '%' : '0'; });
    $$('.an', caja).forEach((h) => h.classList.toggle('dibujado', i === 2));
    clearInterval(tipeo);
    const esc0 = escs[0], destino = $('.v-escribe', esc0);
    if (i === 0) { const t = esc0.dataset.termino; let n = 0; destino.textContent = ''; tipeo = setInterval(() => { destino.textContent = t.slice(0, ++n); if (n >= t.length) clearInterval(tipeo); }, QUIETO ? 0 : 90); }
    clearTimeout(timer);
    if (!QUIETO) timer = setTimeout(async () => { await esperarVisible(seccion); mostrar((actual + 1) % escs.length); }, T);
  };
  $('#pasos').style.setProperty('--t', T + 'ms');
  if (QUIETO) $('#pasos').classList.add('quieto');
  $('#pasos').addEventListener('click', (e) => { const b = e.target.closest('[data-paso]'); if (b) mostrar(Number(b.dataset.paso)); });
  window.irPaso = mostrar;
  esperarVisible(seccion).then(() => mostrar(0));
}


// ---------- el panel (backoffice imaginado) detrás del celular, con números reales del día ----------
function armarPanel(base) {
  const top = [...base].sort((a, b) => b.pct - a.pct)[0];
  const prom = Math.round(ofertas.reduce((s, o) => s + o.pct, 0) / ofertas.length);
  const ahorro = ofertas.reduce((s, o) => s + Math.max(0, (o.antes || o.ahora) - o.ahora), 0);
  const cuenta = {};
  ofertas.forEach((o) => { const r = nombreRubro(o.rubro) || 'Otros'; cuenta[r] = (cuenta[r] || 0) + 1; });
  const partes = Object.entries(cuenta).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const colores = ['#2B5592', '#7FA7D9', '#C9DAF0'], C = 2 * Math.PI * 34;
  let acum = 0;
  const arcos = partes.map(([r, n], i) => { const l = n / ofertas.length * C; const c = `<circle cx="43" cy="43" r="34" stroke="${colores[i]}" stroke-dasharray="0 ${C}" data-l="${l.toFixed(1)}" stroke-dashoffset="${(-acum).toFixed(1)}"/>`; acum += l; return c; }).join('');
  const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  $('#bo-cuerpo').innerHTML = `
    <aside class="bo-lado"><img src="palabra.png" alt=""><div class="bo-busca">${ICO.lupa}Buscar</div>
      <div class="bo-nav">
        <span class="on">${ico('<path d="M3 12h4l3-8 4 16 3-8h4"/>')}Radar</span>
        <span>${ico('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 10h16"/>')}Ofertas</span>
        <span>${ico('<path d="M4 19V5M4 19h16"/><path d="m7 14 4-4 3 3 5-6"/>')}Rubros</span>
        <span>${ico('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/>')}Alertas</span>
      </div></aside>
    <div class="bo-main">
      <div class="bo-cab"><small>Panel</small><b>Radar de precios</b></div>
      <div class="bo-kpis">
        <div class="bo-kpi"><small>${ico('<rect x="4" y="4" width="16" height="16" rx="3"/>')}Ofertas vigentes</small><b data-cuenta="${ofertas.length}">0</b><span>elegidas hoy</span></div>
        <div class="bo-kpi"><small>${ICO.baja}Descuento</small><b data-cuenta="${prom}" data-suf="%">0%</b><span>promedio de hoy</span></div>
        <div class="bo-kpi"><small>${ico('<path d="M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/>')}Ahorro posible</small><b data-cuenta="${Math.round(ahorro)}" data-pesos="1">$0</b><span>sumando todas</span></div>
      </div>
      <div class="bo-fila">
        <div class="bo-card"><div class="ti">Precio <span>${esc(corto(top))}</span></div>${analisis(top, 'mini')}</div>
        <div class="bo-card"><div class="ti">Por rubro</div><div class="bo-dona"><svg viewBox="0 0 86 86"><circle cx="43" cy="43" r="34" stroke="#EEF1F5"/>${arcos}</svg>
          <div class="bo-leyenda">${partes.map(([r, n], i) => `<div><i style="background:${colores[i]}"></i>${esc(r)}<b>${Math.round(n / ofertas.length * 100)}%</b></div>`).join('')}</div></div></div>
      </div>
    </div>`;
  const bo = $('#bo'); bo.dataset.observa = ''; io.observe(bo);
  esperarVisible(bo).then(() => {
    const h = $('.an', bo); if (h) h.classList.add('dibujado');
    $$('.bo-dona circle[data-l]', bo).forEach((c) => c.setAttribute('stroke-dasharray', `${c.dataset.l} ${C}`));
    $$('[data-cuenta]', bo).forEach((el) => {
      const fin = Number(el.dataset.cuenta), t0 = performance.now();
      const f = (t) => { const k = QUIETO ? 1 : Math.min(1, (t - t0) / 1400), v = fin * (1 - Math.pow(1 - k, 3));
        el.textContent = el.dataset.pesos ? pesos(v) : Math.round(v) + (el.dataset.suf || ''); if (k < 1) requestAnimationFrame(f); };
      requestAnimationFrame(f);
    });
  });
}

// ---------- la cinta de ofertas que rota bajo la portada ----------
function armarCinta() {
  const prom = Math.round(ofertas.reduce((s, o) => s + o.pct, 0) / ofertas.length);
  $('#cinta-dato').innerHTML = `<b>${ofertas.length} ${ofertas.length === 1 ? 'oferta elegida' : 'ofertas elegidas'} hoy</b> con <b>${prom}% de descuento</b> en promedio`;
  const item = (o) => `<button type="button" class="cinta-item" data-id="${esc(o.id)}"><span class="ph">${img(o.foto)}</span><b>${esc(corto(o))}</b><span class="p">${pesos(o.ahora)}</span><span class="pill">-${o.pct}%</span></button>`;
  let tanda = ofertas.map(item).join('');
  while ((tanda.match(/cinta-item/g) || []).length < 10) tanda += ofertas.map(item).join('');
  const mov = $('#cinta');
  mov.innerHTML = tanda + tanda;
  mov.style.setProperty('--dur', Math.max(30, mov.children.length * 3.2) + 's');
  mov.addEventListener('click', (e) => { const b = e.target.closest('.cinta-item'); if (!b) return; const o = ofertas.find((x) => x.id === b.dataset.id); if (o) abrir(o); });
}

// sin ofertas para lo buscado: lo llevamos a esa búsqueda en Mercado Libre (con nuestro link, lo que compre en 24 h nos ayuda)
function vacioBusqueda() {
  const q = $('#q').value.trim().slice(0, 60);
  const slug = norm(q).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!q || !slug || !AFI) return '<div class="vacio"><b>No encontramos esa oferta hoy.</b>Probá con otra palabra o mirá todas las de hoy.<br><button type="button" data-limpiar>Ver todas las ofertas</button></div>';
  const url = `https://listado.mercadolibre.com.ar/${slug}?matt_word=${encodeURIComponent(AFI.w)}&matt_tool=${encodeURIComponent(AFI.t)}`;
  return `<div class="vacio"><b>Hoy no elegimos ofertas de «${esc(q)}».</b>Mirá todas las opciones en Mercado Libre, o sumate al canal y te avisamos cuando aparezca una buena.
    <div class="vacio-acciones"><a class="boton comprar-ml" href="${esc(url)}" target="_blank" rel="sponsored noopener">Ver «${esc(q)}» en Mercado Libre</a>
    <button type="button" data-limpiar>Ver las ofertas de hoy</button></div></div>`;
}

// ---------- buscador en vivo: productos reales del catálogo de Mercado Libre (servicio en Cloudflare) ----------
const API = 'https://vuelto.vueltoapp-ar.workers.dev';
const cacheML = new Map(), detallesML = new Map();
let pedidoML = null, tBusca, filtrosML = {}, actualML = null;
const literales = new Set();  // búsquedas que la persona pidió «tal cual», sin interpretar
// ¿lo describió con sus palabras en vez de nombrarlo? entonces lo interpreta la IA antes de buscar
const descriptiva = (q) => { const t = norm(q), w = t.split(/\s+/).filter(Boolean); return w.length >= 4 || /^(algo|necesito|quiero|busco|regalo|alguna? cosa|cosa)\b/.test(t) || /\b(para que|que sirva|que me|que se|que no)\b/.test(t); };
const modoML = (q) => literales.has(q) ? '0' : descriptiva(q) ? '1' : '';
const claveML = (q) => q + '|' + modoML(q);
const EJEMPLOS = ['algo para que no se enfríe el mate', 'regalo para alguien que ama cocinar', 'lo que se enchufa en el auto para cargar el celu', 'perfume para mi viejo que huela fresco', 'algo para hacer ejercicio en casa'];
const cargando = (titulo, sub = '') => `<div class="cargando" role="status"><span class="rueda" aria-hidden="true"></span><b>${esc(titulo)}…</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
const esqueleto = (n) => Array.from({length: n}, () => '<div class="ml-tarjeta esqueleto" aria-hidden="true"><div class="img"></div><div class="cuerpo"><i></i><i></i><i class="corta"></i></div></div>').join('');
function tarjetaML(x) {
  const f = webp(urlSegura(x.fotos && x.fotos[0], HOST_FOTO));
  if (!f || !/^MLA\d{4,14}$/.test(x.id || '')) return '';
  const datos = (Array.isArray(x.datos) ? x.datos : []).slice(0, 2).map((d) => `<li>${esc(texto(d, 40))}</li>`).join('');
  const o = x.oferta && num(x.oferta.ahora, 1e9) !== null ? x.oferta : null;
  return `<button class="ml-tarjeta" type="button" data-ml="${esc(x.id)}" data-quitar>
    <div class="img">${img(f, 'loading="lazy"')}${o ? `<span class="menos">-${num(o.pct, 99) || 0}%</span>` : ''}<span class="tienda">${esc(texto(x.tienda, 20) || 'Mercado Libre')}</span></div>
    <div class="cuerpo">
      ${x.marca ? `<small>${esc(texto(x.marca, 30))}</small>` : ''}
      <h4>${esc(texto(x.nombre, 120))}</h4>
      ${datos ? `<ul>${datos}</ul>` : ''}
      ${o ? `<div class="precio"><span class="ahora">${pesos(o.ahora)}</span>${o.antes && o.antes > o.ahora ? `<span class="antes">${pesos(o.antes)}</span>` : ''}</div>` : ''}
      <span class="ver">${o ? 'Oferta elegida por Vuelto' : 'Ver detalle'} ${ICO.flecha}</span>
    </div></button>`;
}
// filtros: marca + los que dependen de lo buscado (género, tipo, volumen, color…)
function filasFiltro(d) {
  const filas = [];
  const marcas = (Array.isArray(d.marcas) ? d.marcas : []).map((m) => texto(m, 30)).filter(Boolean).slice(0, 12);
  if (marcas.length > 1) filas.push({id: 'marca', nombre: 'Marca', valores: marcas.map((v) => ({v, n: d.resultados.filter((x) => x.marca === v).length}))});
  for (const f of (Array.isArray(d.filtros) ? d.filtros : []).slice(0, 3)) {
    if (!/^[A-Z0-9_]{2,40}$/.test(f.id || '')) continue;
    filas.push({id: f.id, nombre: texto(f.nombre, 30), valores: (f.valores || []).slice(0, 8).map((x) => ({v: texto(x.v, 30), n: num(x.n, 999) || 0})).filter((x) => x.v)});
  }
  const tiendas = Array.isArray(d.tiendas) ? d.tiendas : [];
  if (tiendas.length > 1) filas.unshift({id: 'tienda', nombre: 'Tienda', valores: tiendas.map((v) => ({v: texto(v, 20), n: d.resultados.filter((x) => x.tienda === v).length}))});
  return filas;
}
const valorDe = (x, id) => id === 'marca' ? x.marca : id === 'tienda' ? x.tienda : (x.f || {})[id];
function pintarML(q, d) {
  const bloque = $('#ml-bloque');
  if (!d || !Array.isArray(d.resultados) || !d.resultados.length) { bloque.hidden = true; actualML = null; pintar(); return; }
  if (actualML !== d && d.ia && d.ia.genero && !Object.keys(filtrosML).length) {  // «perfume para mi viejo» → ya filtrado por Hombre
    const g = (d.filtros || []).find((f) => f.id === 'GENDER');
    if (g && (g.valores || []).some((x) => x.v === d.ia.genero)) filtrosML.GENDER = d.ia.genero;
  }
  actualML = d;
  const mostrado = texto(d.ia ? d.termino : q, 80);
  $('#ml-titulo').innerHTML = `«<span class="q">${esc(mostrado)}</span>» en Mercado Libre`;
  const alt = d.ia ? lista(d.ia.alternativas, 3, 40) : [];
  $('#ml-ia').innerHTML = d.ia ? `<span><b>Entendimos:</b> ${esc(texto(d.ia.entendimos, 140) || `buscás ${mostrado}.`)}</span>
    ${alt.length ? `<span class="ml-alt">También te puede servir: ${alt.map((a) => `<button type="button" class="chip" data-alt="${esc(a)}">${esc(a)}</button>`).join('')}</span>` : ''}
    <button type="button" class="ml-literal" data-literal>Buscar «${esc(texto(q, 60))}» tal cual</button>` : '';
  $('#ml-ia').hidden = !d.ia;
  const todos = urlSegura(d.busqueda, /^listado\.mercadolibre\.com\.ar$/);
  $('#ml-todos').hidden = !todos; if (todos) $('#ml-todos').href = todos;
  const filas = filasFiltro(d);
  $('#ml-filtros').innerHTML = filas.map((f) => `<div class="ml-fila" role="group" aria-label="${esc(f.nombre)}"><span class="ml-etq">${esc(f.nombre)}</span><div class="ml-chips">
    ${f.valores.map((x) => `<button type="button" class="chip ${filtrosML[f.id] === x.v ? 'activo' : ''}" data-f="${esc(f.id)}" data-v="${esc(x.v)}" aria-pressed="${filtrosML[f.id] === x.v}">${esc(x.v)}${x.n ? `<small>${x.n}</small>` : ''}</button>`).join('')}</div></div>`).join('');
  const visibles = d.resultados.filter((x) => Object.entries(filtrosML).every(([k, v]) => valorDe(x, k) === v));
  const activos = Object.keys(filtrosML).length;
  const cat = texto(d.categoria, 50);
  $('#ml-cuenta').innerHTML = `${visibles.length} producto${visibles.length === 1 ? '' : 's'}${cat ? ` en ${esc(cat)}` : ''} · catálogo oficial${activos ? ` · <button type="button" data-sinfiltros>Quitar filtros</button>` : filas.length ? ' · Filtrá para encontrar el tuyo' : ''}`;
  $('#ml-grilla').innerHTML = visibles.map(tarjetaML).join('') || '<p class="ml-nada">No encontramos productos con esos filtros.</p>';
  bloque.hidden = false;
  // si no hay ofertas elegidas para lo buscado, los resultados de Mercado Libre pasan al frente
  const sinPropias = !filtradas().length;
  if (sinPropias) $('#grilla').innerHTML = '';
  $('#carrusel').hidden = sinPropias; $('#paginas').hidden = sinPropias;
  bloque.classList.toggle('solo', sinPropias);
}
async function buscarML(q) {
  q = q.trim().slice(0, 80);
  if (q.length < 3) { $('#ml-bloque').hidden = true; return; }
  const clave = claveML(q), modo = modoML(q);
  if (cacheML.has(clave)) return pintarML(q, cacheML.get(clave));
  if (pedidoML) pedidoML.abort();
  pedidoML = new AbortController();
  const propias = filtradas().length > 0;
  if (propias) {  // con ofertas propias arriba, abajo se ve que sigue buscando
    $('#ml-bloque').hidden = false; $('#ml-bloque').classList.remove('solo');
    $('#ml-titulo').innerHTML = `También en Mercado Libre: «<span class="q">${esc(q)}</span>»`;
    $('#ml-ia').hidden = true;
    $('#ml-cuenta').innerHTML = `<span class="rueda chica" aria-hidden="true"></span> ${modo === '1' ? 'Entendiendo lo que buscás…' : 'Buscando en el catálogo…'}`;
    $('#ml-filtros').innerHTML = ''; $('#ml-grilla').innerHTML = esqueleto(4);
  }
  try {
    const r = await fetch(`${API}/buscar?q=${encodeURIComponent(q)}${modo ? `&ia=${modo}` : ''}`, {signal: pedidoML.signal, credentials: 'omit', referrerPolicy: 'no-referrer'});
    const d = r.ok ? await r.json() : null;
    cacheML.set(clave, d);
    if ($('#q').value.trim().slice(0, 80) === q) { try { pintarML(q, d); } catch (err) { console.error(err); } }
  } catch (e) {
    if (e.name === 'AbortError') return;
    cacheML.set(clave, null);
    if ($('#q').value.trim().slice(0, 80) === q) pintarML(q, null);
  }
}
$('#ml-filtros').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]'); if (!b || !actualML) return;
  const k = b.dataset.f, v = b.dataset.v;
  if (filtrosML[k] === v) delete filtrosML[k]; else filtrosML[k] = v;
  pintarML(actualML.q || $('#q').value.trim(), actualML);
});
$('#ml-cuenta').addEventListener('click', (e) => { if (e.target.closest('[data-sinfiltros]') && actualML) { filtrosML = {}; pintarML(actualML.q, actualML); } });
$('#ml-ia').addEventListener('click', (e) => {
  const a = e.target.closest('[data-alt]');
  if (a) { $('#q').value = a.dataset.alt; filtrosML = {}; pintar(); buscarML(a.dataset.alt); return; }
  if (!e.target.closest('[data-literal]')) return;
  const q = $('#q').value.trim().slice(0, 80); literales.add(q); filtrosML = {}; pintar(); buscarML(q);
});
$('#describi').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ejemplo]'); if (!b) return;
  $('#q').value = b.dataset.ejemplo; filtrosML = {}; pintar(); buscarML(b.dataset.ejemplo);
  $('#ofertas').scrollIntoView({behavior: 'smooth'});
});
(function rotarEjemplo() {  // el ejemplo de la portada va cambiando
  const b = $('#describi [data-ejemplo]'); if (!b || QUIETO) return;
  let i = 0; setInterval(() => { if (document.hidden) return; i = (i + 1) % EJEMPLOS.length; b.dataset.ejemplo = EJEMPLOS[i]; b.textContent = `«${EJEMPLOS[i]}»`; }, 5000);
})();
$('#ml-grilla').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ml]'); if (!b || !actualML) return;
  const x = actualML.resultados.find((r) => r.id === b.dataset.ml); if (x) abrirML(x);
});

// detalle de un producto del catálogo, dentro de Vuelto: se abre al toque con lo que ya tenemos y se completa
function hojaML(x, det, estado) {
  const fotos = (det && det.fotos && det.fotos.length ? det.fotos : x.fotos || []).map((u) => webp(urlSegura(u, HOST_FOTO))).filter(Boolean);
  const o = (det && det.oferta) || x.oferta;
  const oferta = o && num(o.ahora, 1e9) !== null ? o : null;
  const link = urlSegura(oferta && oferta.link || (det && det.link) || x.link, HOSTS_LINK);
  const fila = (k, v) => v ? `<div><span>${esc(texto(k, 60))}</span><b>${esc(texto(v, 80))}</b></div>` : '';
  const caract = det ? lista(det.caracteristicas, 8, 220) : [];
  const ficha = det && Array.isArray(det.ficha) ? det.ficha.slice(0, 18).filter((f) => Array.isArray(f) && f.length === 2) : [];
  const desc = det ? texto(det.descripcion, 3000) : '';
  const nombre = texto((det && det.nombre) || x.nombre, 160);
  const marca = texto((det && det.marca) || x.marca, 40);
  return `
    <button class="cerrar" type="button" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    ${galeria(fotos, nombre)}
    <div class="d-info">
      <div class="d-sello">${oferta ? `<span class="menos">-${num(oferta.pct, 99) || 0}% de descuento</span>` : ''}<span class="tienda">Mercado Libre</span>${marca ? `<span class="d-marca">${esc(marca)}</span>` : ''}</div>
      <h2 id="d-titulo">${esc(nombre)}</h2>
      ${oferta ? `<div class="precio"><span class="ahora">${pesos(oferta.ahora)}</span>${oferta.antes && oferta.antes > oferta.ahora ? `<span class="antes">${pesos(oferta.antes)}</span>` : ''}</div>`
        : `<div class="d-precio-ml">${ICO.escudo}<div><b>Precio y envío, actualizados en Mercado Libre</b><span>Mercado Libre no comparte el precio de cada publicación con otras apps. Lo ves en un toque y comprás ahí, con su Compra Protegida.</span></div></div>`}
      ${oferta ? '' : preciosVistos(x.id)}
      ${estado === 'cargando' ? cargando('Cargando el detalle') : ''}
      ${caract.length ? `<p class="d-titulo-lista">Lo más importante</p><ul class="d-puntos-lista">${caract.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
      ${!det && x.datos && x.datos.length ? `<div class="d-lista">${lista(x.datos, 4, 40).map((d) => { const k = d.indexOf(':'); return k > 0 ? fila(d.slice(0, k), d.slice(k + 1).trim()) : ''; }).join('')}</div>` : ''}
      ${ficha.length ? `<p class="d-titulo-lista">Ficha técnica</p><div class="d-lista">${ficha.map(([k, v]) => fila(k, v)).join('')}</div>` : ''}
      ${desc ? `<p class="d-titulo-lista">Descripción</p><div class="d-desc">${esc(desc).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>').replace(/^/, '<p>') + '</p>'}</div>${desc.length > 360 ? '<button type="button" class="d-leer" data-leer>Leer la descripción completa</button>' : ''}` : ''}
      ${estado === 'error' ? '<p class="d-nota">No pudimos traer más datos ahora. Igual podés verlo completo en Mercado Libre.</p>' : ''}
      <div class="d-acciones">
        ${link ? `<a class="boton comprar" href="${esc(link)}" target="_blank" rel="sponsored noopener">${oferta ? 'Comprar en Mercado Libre' : 'Ver precio en Mercado Libre'}</a>` : ''}
        <p class="d-apoyo">Si te sirvió, entrá desde este botón: te sale lo mismo y nos ayudás a seguir buscando ofertas.</p>
        <a class="boton tg" href="https://t.me/vueltoapp_ar" target="_blank" rel="noopener"><svg class="ico-tg" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-tg"/></svg><span>Recibir ofertas en Telegram</span></a>
      </div>
      <p class="d-nota">Link de afiliado · Datos del catálogo oficial de Mercado Libre.</p>
    </div>`;
}
async function abrirML(x) {
  if (!/^MLA\d{4,14}$/.test(x.id || '')) return;
  ultimoFoco = document.activeElement;
  const listo = detallesML.get(x.id);
  if (!x.nombre && !listo) {  // vino por un link directo: primero lo cargamos
    $('#detalle-hoja').innerHTML = `<button class="cerrar" type="button" data-cerrar aria-label="Cerrar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="d-info d-solo">${cargando('Cargando el producto')}</div>`;
  } else {
    $('#detalle-hoja').innerHTML = hojaML(x, listo, listo ? '' : 'cargando');
  }
  mostrarDetalle('#p-' + x.id);
  if (listo) return;
  try {
    const r = await fetch(`${API}/producto?id=${encodeURIComponent(x.id)}`, {credentials: 'omit', referrerPolicy: 'no-referrer'});
    const det = r.ok ? await r.json() : null;
    if (!det || det.error) throw new Error('sin datos');
    detallesML.set(x.id, det);
    if (location.hash !== '#p-' + x.id || $('#detalle').hidden) return;
    const i = fotoI;
    $('#detalle-hoja').innerHTML = hojaML(x.nombre ? x : det, det, '');
    armarGaleria(); if (i) irFoto(i, false);
  } catch (e) {
    if (location.hash !== '#p-' + x.id || $('#detalle').hidden) return;
    if (x.nombre) { $('#detalle-hoja').innerHTML = hojaML(x, null, 'error'); armarGaleria(); }
    else cerrar();
  }
}

// ---------- entrar a Mercado Libre desde Vuelto (toda compra en las 24 h siguientes nos ayuda) ----------
let AFI = null;
function atajo() {
  for (const o of ofertas) {
    const u = new URL(o.link), w = u.searchParams.get('matt_word'), t = u.searchParams.get('matt_tool');
    if (w && t && /^[\w-]{1,40}$/.test(w) && /^\d{1,15}$/.test(t)) {
      AFI = {w, t};
      $('#atajo').href = `https://www.mercadolibre.com.ar/?matt_word=${encodeURIComponent(w)}&matt_tool=${encodeURIComponent(t)}`;
      $('#apoyo').hidden = false;
      return;
    }
  }
}

// ---------- armado ----------
function elegirRubro(r) {
  rubro = r;
  $$('#chips .chip').forEach((c) => c.classList.toggle('activo', c.dataset.r === r));
  const activo = $('#chips .chip.activo');
  if (activo && innerWidth <= 900) activo.scrollIntoView({inline: 'nearest', block: 'nearest', behavior: QUIETO ? 'auto' : 'smooth'});
  pintar();
}
function armar() {
  const rubros = [...new Set(ofertas.map((o) => o.rubro).filter(Boolean))];
  $('#chips').insertAdjacentHTML('beforeend', rubros.map((r) => `<button class="chip" data-r="${esc(r)}">${esc(nombreRubro(r))}</button>`).join(''));
  $('#chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) elegirRubro(b.dataset.r); });
  $('#sugerencias').innerHTML = rubros.slice(0, 4).map((r) => `<button type="button" data-r="${esc(r)}">${esc(nombreRubro(r))}</button>`).join('');
  $('#sugerencias').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; elegirRubro(b.dataset.r); $('#ofertas').scrollIntoView({behavior: 'smooth'}); });
  atajo();
  pintar();
  const base = [...ofertas].sort((a, b) => b.pct - a.pct).slice(0, 5);
  if (base.length) { demoApp(base); pasos(base); armarPanel(base); armarCinta(); }
  desdeHash();
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('footer [data-r]');
  if (a) { elegirRubro(a.dataset.r); return; }
  const p = e.target.closest('footer [data-paso]');
  if (p && window.irPaso) setTimeout(() => window.irPaso(Number(p.dataset.paso)), 400);
});
function estadoLimpiar() {
  $('#borrar').hidden = !$('#q').value;
  $('#limpiar').hidden = !($('#q').value || rubro || $('#orden').value !== 'pct');
  $('.orden').classList.toggle('cambiado', $('#orden').value !== 'pct');
}
$('#borrar').addEventListener('click', () => { $('#q').value = ''; filtrosML = {}; pintar(); $('#ml-bloque').hidden = true; $('#q').focus(); });
$('#limpiar').addEventListener('click', () => { $('#q').value = ''; $('#orden').value = 'pct'; $('#ml-bloque').hidden = true; elegirRubro(''); });
if (innerWidth < 520) $('#q').placeholder = 'Buscá o describí lo que necesitás';
$('#q').addEventListener('input', () => {
  filtrosML = {}; pintar(); clearTimeout(tBusca);
  const q = $('#q').value.trim().slice(0, 80);
  if (cacheML.has(claveML(q))) buscarML(q);
  else { if (!filtradas().length) $('#ml-bloque').hidden = true; tBusca = setTimeout(() => buscarML($('#q').value), descriptiva(q) ? 700 : 350); }
});
$('#orden').addEventListener('input', pintar);
$('#buscador').addEventListener('submit', (e) => { e.preventDefault(); pintar(); clearTimeout(tBusca); buscarML($('#q').value); $('#ofertas').scrollIntoView({behavior: 'smooth'}); });
const traer = (archivo, vacio) => fetch(archivo + '?v=' + Date.now(), {credentials: 'omit', cache: 'no-store'}).then((r) => r.ok ? r.json() : vacio).catch(() => vacio);
// ---------- cupones: los reparte el servicio, unos pocos por visitante; quien está en el canal de Telegram corta unos más por día ----------
const trazo = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICO_CUPON = {
  'Electrónica': '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
  'Hogar': '<path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM6 18v2M18 18v2"/>',
  'Belleza': '<path d="M9 11h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2zM10 11V8h4v3M12 8V4h4"/>',
  'Moda': '<path d="M8 4 3 7l2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  'Deportes': '<path d="M7 7v10M17 7v10M4 9.5v5M20 9.5v5M7 12h10"/>',
  'Alimentos': '<path d="M3 4h2l2.4 11h10.2L20 8H6"/><circle cx="9" cy="19" r="1.4"/><circle cx="16" cy="19" r="1.4"/>',
  'Vehículos': '<path d="M4 16v-3l2-6h12l2 6v3zM4 13h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>',
  'Juguetes': '<path d="M4 10h7v10H4zM13 10h7v10h-7zM8.5 3h7v7h-7z"/>',
  'Entretenimiento': '<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',
  otro: '<path d="M6 8h12l1 12H5zM9 8V7a3 3 0 0 1 6 0v1"/>',
  tijera: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
  candado: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
};
const PAGINA_CUPONES = innerWidth < 640 ? 6 : 9;
let CUPONES = null, rubroCupon = '', verCupones = PAGINA_CUPONES;
const ACCESO = /^\d{10}\.[a-f0-9]{12}\.[a-f0-9]{40}$/;
const acceso = {leer() { try { const t = localStorage.getItem('acceso') || ''; return ACCESO.test(t) ? t : ''; } catch { return ''; } },
  poner(t) { try { t ? localStorage.setItem('acceso', t) : localStorage.removeItem('acceso'); } catch { /* sin almacenamiento: vale por esta visita */ } }};
function limpiarCupon(c) {
  if (!c || typeof c !== 'object') return null;
  const pct = num(c.pct, 99), monto = num(c.monto, 1e8);
  if (!pct && !monto) return null;
  const fecha = (f) => (/^\d{4}-\d{2}-\d{2}$/.test(f || '') ? f : null);
  return {id: /^[a-f0-9]{16}$/.test(c.id) ? c.id : '', valor: pct ? pct + '%' : monto >= 1e4 && monto % 1000 === 0 ? `$${monto / 1000}` : pesos(monto), mil: !pct && monto >= 1e4 && monto % 1000 === 0, rubros: lista(c.rubros, 6, 24), nombre: texto(c.nombre, 60), tienda: texto(c.tienda, 60),
    minimo: num(c.minimo, 1e9), tope: pct ? num(c.tope, 1e8) : null, vence: fecha(c.vence), fecha: fecha(c.fecha), agotandose: c.agotandose === true,
    codigo: /^[A-Z0-9]{4,24}$/.test(c.codigo) ? c.codigo : null, conCodigo: !!c.codigo, link: urlSegura(c.link, /^listado\.mercadolibre\.com\.ar$/)};
}
const iconoCupon = (c) => trazo(ICO_CUPON[rubroCupon && c.rubros.includes(rubroCupon) ? rubroCupon : c.rubros[0]] || ICO_CUPON.otro);
// el talón: cuanto más larga la cifra, más chica, para que siempre entre
const talon = (c) => `<div class="cu-talon">${iconoCupon(c)}<b class="l${Math.min(c.valor.length, 7)}">${esc(c.valor)}</b><i>${c.mil ? 'mil off' : 'off'}</i></div>`;
const color = (c) => 't' + (parseInt(c.id.slice(-2), 16) || 0) % 4;  // cada cupón conserva su color
function ticket(c) {
  const urge = c.agotandose || c.vence === CUPONES.fecha;
  const plazo = c.agotandose ? 'Quedan pocos' : c.vence === CUPONES.fecha ? 'Vence hoy' : c.vence ? 'Hasta el ' + fechaCorta(c.vence) : c.fecha ? 'Visto el ' + fechaCorta(c.fecha) : '';
  const para = c.tienda ? 'En la tienda ' + c.tienda : c.nombre || (c.rubros[0] === 'Todo el sitio' ? 'En todo el sitio' : 'En productos seleccionados');
  const condiciones = [c.minimo ? 'Mínimo ' + pesos(c.minimo) : '', c.tope ? 'Tope ' + pesos(c.tope) : ''].filter(Boolean).join(' · ');
  const destino = c.link || (c.codigo ? null : CUPONES.todos);
  const ir = destino ? `<a class="cu-ir" href="${esc(destino)}" target="_blank" rel="noopener sponsored" aria-label="${esc(`${c.link ? 'Ver productos' : 'Usar en Mercado Libre'}: ${c.valor}${c.mil ? ' mil' : ''} off, ${para}`)}">${c.link ? 'Ver' : 'Usar'}<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-flecha"/></svg></a>` : '';
  return `<article class="cupon ${color(c)}" data-id="${c.id}">${talon(c)}<div class="cu-papel"><h3>${esc(para)}</h3>${condiciones ? `<p>${condiciones}</p>` : ''}
    ${c.codigo ? `<button type="button" class="cu-codigo" data-codigo="${c.codigo}" aria-label="Copiar el código ${c.codigo}">${c.codigo}</button>` : ''}<div class="cu-pie"><span${urge ? ' class="urge"' : ''}>${plazo}</span>${ir}</div></div></article>`;
}
const cortesHoy = () => (CUPONES.cortes ? CUPONES.cortes.hoy + CUPONES.cortes.extra : 0);
function ticketCerrado(c) {
  const puede = CUPONES.acceso ? cortesHoy() > 0 : !!CUPONES.bot, pie = puede ? 'Cortar y ver' : 'Disponible mañana';
  const datos = [c.minimo ? 'Mínimo ' + pesos(c.minimo) : '', c.conCodigo ? 'Con código' : ''].filter(Boolean).join(' · ');
  return `<article class="cupon cerrado" data-id="${c.id}">${talon(c)}<div class="cu-papel"><h3>${esc(rubroCupon || c.rubros[0] || 'Varios')}</h3>${datos ? `<p>${datos}</p>` : ''}
    <div class="cu-pie"><button type="button" class="cu-cortar" data-cortar="${c.id}"${puede ? '' : ' disabled'} aria-label="${esc(`${pie}: ${c.valor}${c.mil ? ' mil' : ''} off en ${c.rubros[0] || 'varios'}`)}">${trazo(ICO_CUPON[puede ? 'tijera' : 'candado'])}${pie}</button></div></div></article>`;
}
function pintarCupones() {
  const de = (xs) => xs.filter((c) => !rubroCupon || c.rubros.includes(rubroCupon));
  const todos = [...de(CUPONES.abiertos).map(ticket), ...de(CUPONES.cerrados).map(ticketCerrado)];
  const faltan = todos.length - verCupones;
  $('#cu-grilla').innerHTML = todos.slice(0, verCupones).join('');
  $$('#cu-rubros .chip').forEach((b) => { b.classList.toggle('activo', b.dataset.r === rubroCupon); b.setAttribute('aria-pressed', b.dataset.r === rubroCupon); });
  $('#cu-mas').innerHTML = (faltan > 0 ? `<button type="button" class="boton cu-ver" id="cu-ver">Ver ${faltan} más</button>` : '') + pieCupones();
}
function pieCupones() {
  if (!CUPONES.bot || !CUPONES.cerrados.length) return '';
  if (!CUPONES.acceso) {
    return `<div class="cu-canal"><div><h3>Elegí 3 cupones por día.</h3><p>Sumate a nuestro canal de Telegram y cortá los que quieras usar. Es gratis y salís cuando quieras.</p></div>
      <a class="boton tg" id="cu-liberar" href="https://t.me/${CUPONES.bot}?start=cupones-${PEDIDO}" target="_blank" rel="noopener"><svg class="ico-tg" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-tg"/></svg><span>Sumarme y cortar</span></a></div>`;
  }
  const n = cortesHoy(), titulo = n > 1 ? `Te quedan ${n} cortes.` : n ? 'Te queda 1 corte.' : 'Ya usaste tus cortes de hoy.';
  return `<div class="cu-canal"><div><h3>${titulo}</h3><p>${n ? '' : 'Mañana tenés 3 más. '}Por cada persona que invites y se sume al canal, ganás 3 cortes extra.</p></div>
    <button type="button" class="boton tg" id="cu-invitar">Invitar a alguien</button></div>`;
}
// Cortar: el talón se desprende, y recién ahí aparece el cupón entero.
async function cortar(boton) {
  const pieza = boton.closest('.cupon'), id = boton.dataset.cortar;
  if (pieza.classList.contains('cortando')) return;
  pieza.classList.add('cortando');
  const [r] = await Promise.all([
    fetch(`${API}/cupones/cortar?id=${id}`, {method: 'POST', credentials: 'omit', headers: {'x-acceso': CUPONES.llave}}).catch(() => null),
    new Promise((listo) => setTimeout(listo, QUIETO ? 0 : 520))]);
  const d = r && r.ok ? await r.json().catch(() => null) : null, c = d && limpiarCupon(d.cupon);
  if (!d) {
    pieza.classList.remove('cortando');
    if (r && (r.status === 401 || r.status === 404)) traerCupones(); else boton.lastChild.textContent = 'Probá de nuevo';
    return;
  }
  CUPONES.cortes = leerCortes(d.cortes);
  if (!c) { pintarCupones(); return; }
  CUPONES.cerrados = CUPONES.cerrados.filter((x) => x.id !== id);
  CUPONES.abiertos.unshift(c);
  // el cupón abierto queda donde se cortó: la grilla se reordena recién cuando se vuelve a pintar
  pieza.insertAdjacentHTML('afterend', ticket(c));
  const nuevo = pieza.nextElementSibling;
  pieza.replaceWith();
  nuevo.classList.add('recien');
  const foco = nuevo.querySelector('.cu-codigo,.cu-ir');
  if (foco) foco.focus({preventScroll: true});
  if (!cortesHoy()) $$('#cu-grilla .cu-cortar').forEach((b) => { b.disabled = true; b.innerHTML = trazo(ICO_CUPON.candado) + 'Disponible mañana'; });
  const pie = $('#cu-mas .cu-canal');
  if (pie) pie.outerHTML = pieCupones();
}
async function invitar(boton) {
  const link = `https://t.me/${CUPONES.bot}?start=${CUPONES.invitar}`, dice = 'Cupones de Mercado Libre todos los días. Sumate al canal de Vuelto y elegí los tuyos:';
  if (matchMedia('(pointer:coarse)').matches && navigator.share) { navigator.share({text: dice, url: link}).catch(() => {}); return; }
  try { await navigator.clipboard.writeText(`${dice} ${link}`); boton.textContent = 'Link copiado'; } catch { return; }
  setTimeout(() => { boton.textContent = 'Invitar a alguien'; }, 2200);
}
const leerCortes = (x) => (x && typeof x === 'object' ? {hoy: num(x.hoy, 99) || 0, extra: num(x.extra, 9999) || 0} : null);
// Liberar: esta pantalla inventa un número al azar y se lo pasa al bot dentro del link. Cuando el bot confirma que la persona está en
// el canal, la pantalla lo pregunta y se abre sola, aunque Telegram esté en otro aparato.
const PEDIDO = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const consulta = {hasta: 0, reloj: 0};
async function preguntarAcceso() {
  clearTimeout(consulta.reloj);
  if (Date.now() > consulta.hasta) { $('#lib-estado').textContent = 'Se venció la espera. Cerrá y volvé a tocar el botón.'; return; }
  if (!document.hidden) {
    const d = await fetch(`${API}/cupones/espera?n=${PEDIDO}`, {credentials: 'omit'}).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (d && ACCESO.test(d.acceso || '')) {
      consulta.hasta = 0; acceso.poner(d.acceso); rubroCupon = ''; verCupones = PAGINA_CUPONES;
      await traerCupones(d.acceso);
      if ($('#lib').open) $('#lib').close();
      $('#cupones').scrollIntoView({behavior: QUIETO ? 'auto' : 'smooth'});
      return;
    }
  }
  clearTimeout(consulta.reloj); consulta.reloj = setTimeout(preguntarAcceso, 3000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() < consulta.hasta) preguntarAcceso(); });
function liberar(e) {
  consulta.hasta = Date.now() + 9 * 6e4;
  $('#lib-estado').textContent = 'Esperando a Telegram…';
  preguntarAcceso();
  if (matchMedia('(pointer:coarse)').matches || !$('#lib').showModal) return;  // en el celular el link abre la aplicación directamente
  e.preventDefault();
  const link = `https://t.me/${CUPONES.bot}?start=cupones-${PEDIDO}`;
  $('#lib-app').href = link;
  $('#lib-web').href = 'https://web.telegram.org/k/#?tgaddr=' + encodeURIComponent(`tg://resolve?domain=${CUPONES.bot}&start=cupones-${PEDIDO}`);
  const dibujar = () => {
    const q = qrcode(0, 'L'); q.addData(link); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    $('#lib-qr').innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="Código QR para abrir el bot de Vuelto en Telegram" shape-rendering="crispEdges"><path fill="currentColor" d="${d}"/></svg>`;
  };
  if (window.qrcode) dibujar();
  else { const s = document.createElement('script'); s.src = 'qr.js'; s.onload = dibujar; document.head.append(s); }
  $('#lib').showModal();
}
$('#lib-cerrar').addEventListener('click', () => $('#lib').close());
$('#lib').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
async function traerCupones(nuevo) {
  const m = /^#acceso=(.+)$/.exec(location.hash);
  let t = nuevo || acceso.leer();
  if (m) {  // viene del bot: se guarda y sale de la dirección, para que no se comparta sin querer
    if (ACCESO.test(m[1])) { t = m[1]; acceso.poner(t); }
    history.replaceState(null, '', location.pathname + '#cupones');
  }
  const d = await fetch(API + '/cupones', {credentials: 'omit', headers: t ? {'x-acceso': t} : {}}).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!d || !Array.isArray(d.abiertos) || !Array.isArray(d.cerrados)) return;
  if (t && d.acceso !== true) acceso.poner('');
  const leer = (xs) => xs.slice(0, 1000).map(limpiarCupon).filter(Boolean);
  CUPONES = {fecha: texto(d.fecha, 10), acceso: d.acceso === true, llave: d.acceso === true ? t : '', cortes: leerCortes(d.cortes), invitar: /^inv-[a-f0-9]{12}$/.test(d.invitar || '') ? d.invitar : '',
    abiertos: leer(d.abiertos), cerrados: leer(d.cerrados),
    todos: urlSegura(d.todos, HOSTS_LINK), bot: /^\w{5,32}$/.test(d.bot || '') ? d.bot : null};
  const todos = [...CUPONES.abiertos, ...CUPONES.cerrados];
  if (!CUPONES.abiertos.length) return;
  const cuenta = new Map();
  for (const c of todos) for (const r of c.rubros) if (r !== 'Todo el sitio') cuenta.set(r, (cuenta.get(r) || 0) + 1);
  const orden = [...cuenta].sort((a, b) => (a[0] === 'Otros') - (b[0] === 'Otros') || b[1] - a[1]);
  $('#cu-rubros').innerHTML = [['', todos.length], ...orden].map(([r, n]) => `<button type="button" class="chip" data-r="${esc(r)}">${esc(r || 'Todos')}<small>${n}</small></button>`).join('');
  pintarCupones();
  $('#cupones').hidden = false; $('#nav-cupones').hidden = false;
  if (location.hash === '#cupones') $('#cupones').scrollIntoView();
}
$('#cupones').addEventListener('click', async (e) => {
  if (e.target.closest('#cu-liberar')) { liberar(e); return; }
  const corte = e.target.closest('[data-cortar]'), invita = e.target.closest('#cu-invitar');
  if (corte) { if (CUPONES.acceso) cortar(corte); else $('#cu-liberar').click(); return; }
  if (invita) { invitar(invita); return; }
  const chip = e.target.closest('.chip'), codigo = e.target.closest('[data-codigo]');
  if (chip) { rubroCupon = chip.dataset.r; verCupones = PAGINA_CUPONES; pintarCupones(); }
  else if (e.target.closest('#cu-ver')) { verCupones += PAGINA_CUPONES; pintarCupones(); }
  else if (codigo) {
    try { await navigator.clipboard.writeText(codigo.dataset.codigo); } catch { return; }
    codigo.dataset.antes ||= codigo.textContent; codigo.textContent = 'Copiado';
    setTimeout(() => { codigo.textContent = codigo.dataset.antes; }, 1800);
  }
});
tipear(mezclar(BUSCABLES));
traerCupones();
Promise.all([traer('ofertas.json', []), traer('precios.json', {})]).then(([j, h]) => {
  PRECIOS = h && typeof h === 'object' && !Array.isArray(h) ? h : {};
  ofertas = (Array.isArray(j) ? j : []).slice(0, 200).map(limpiar).filter(Boolean);
  for (const o of ofertas) o.historial = historialDe(o.id);
  armar();
});

// la página no se deja meter dentro de otra
if (top !== self) { try { top.location = self.location; } catch (e) { document.body.innerHTML = ''; } }

// reconexión con Mercado Libre (solo si alguna vez hace falta): muestra el código de autorización para pegarlo en GitHub
(function(){const c=new URLSearchParams(location.search).get('code');if(!c||!/^TG-[A-Za-z0-9_-]{10,200}$/.test(c))return;history.replaceState(null,'',location.pathname);
const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;background:rgba(14,20,32,.6);display:flex;align-items:center;justify-content:center;padding:16px;z-index:50';
d.innerHTML='<div style="background:#fff;border-radius:18px;padding:24px;max-width:480px;width:100%"><b>Código de Mercado Libre</b><p style="color:#6B7385">Copialo y pegalo en GitHub (acción conectar_ml). Vence en minutos.</p><input readonly style="width:100%;padding:12px;border:1px solid #ccc;border-radius:10px;font-family:monospace"></div>';
d.querySelector('input').value=c;document.body.appendChild(d);})();
