'use strict';
const $ = (s) => document.querySelector(s);
const pesos = (n) => '$' + Math.round(n).toLocaleString('es-AR');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// solo se aceptan links a Mercado Libre y fotos de su CDN; todo lo demás se descarta
const HOSTS_LINK = /^(www\.)?mercadolibre\.com\.ar$|^articulo\.mercadolibre\.com\.ar$|^(www\.)?mercadolibre\.com$|^meli\.la$/;
const HOST_FOTO = /^http2\.mlstatic\.com$/;
const urlSegura = (u, hosts) => { try { const x = new URL(u); return x.protocol === 'https:' && hosts.test(x.hostname) ? x.href : null; } catch (e) { return null; } };
const num = (n, max) => (typeof n === 'number' && isFinite(n) && n >= 0 && n <= max ? n : null);
const texto = (t, n) => (typeof t === 'string' ? t.slice(0, n) : '');
// Mercado Libre bloquea el .jpg grande fuera de su sitio; el .webp de la misma foto sí se puede mostrar
// y no todas las variantes existen para cada foto: se prueban en orden y la imagen se quita solo si fallan todas
const webp = (u) => u && u.replace(/\/D_(NQ_NP_2X_|NQ_NP_|Q_NP_2X_|Q_NP_)?/, '/D_NQ_NP_2X_').replace(/-[A-Z]{1,2}\.(jpe?g|png|webp)$/i, '-F.webp');
const VARIANTES = [['D_NQ_NP_2X_', '-F.webp'], ['D_NQ_NP_', '-F.webp'], ['D_NQ_NP_', '-W.webp'], ['D_NQ_NP_', '-O.webp'], ['D_NQ_NP_2X_', '-T.webp'], ['D_NQ_NP_', '-O.jpg']];
const otra = (u, k) => u.replace(/\/D_NQ_NP_(2X_)?/, '/' + VARIANTES[k][0]).replace(/-[A-Z]{1,2}\.(jpe?g|png|webp)$/i, VARIANTES[k][1]);
const lista = (a, n, largo) => (Array.isArray(a) ? a.slice(0, n).map((d) => texto(d, largo)).filter(Boolean) : []);
function limpiar(o) {
  if (!o || typeof o !== 'object') return null;
  const link = urlSegura(o.link, HOSTS_LINK);
  const fotos = [...new Set([o.foto, ...(Array.isArray(o.fotos) ? o.fotos : [])].map((f) => webp(urlSegura(f, HOST_FOTO))).filter(Boolean))].slice(0, 8);
  const ahora = num(o.ahora, 1e9), pct = num(o.pct, 99);
  if (!link || !fotos.length || ahora === null || pct === null) return null;
  const ficha = Array.isArray(o.ficha) ? o.ficha.slice(0, 12).map((f) => Array.isArray(f) ? [texto(f[0], 40), texto(String(f[1] ?? ''), 80)] : null).filter((f) => f && f[0] && f[1]) : [];
  return { id: texto(o.id, 40), nombre: texto(o.nombre, 160), titulo: texto(o.titulo, 120), ahora, pct, antes: num(o.antes, 1e9),
    cuotas: num(o.cuotas, 48), envio: texto(o.envio, 60) || null, rubro: texto(o.rubro, 30), link, fotos, foto: fotos[0], fecha: texto(o.fecha, 10),
    datos: lista(o.datos, 6, 120), frase: texto(o.frase, 220), ficha, garantia: texto(o.garantia, 80), incluye: texto(o.incluye, 120), ideal: texto(o.ideal, 120) };
}
const RUBROS = {'tecnología':'Tecnología','belleza':'Belleza','hogar':'Hogar','deportes':'Deportes','moda':'Moda','juguetes':'Juguetes','videojuegos':'Videojuegos','ofertas':'Otros'};
let ofertas = [], rubro = '';
const nombreCorto = (o) => o.titulo || o.nombre;

// imagen que falla: la tarjeta (o la miniatura) desaparece, nunca queda un hueco
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement)) return;
  const k = Number(img.dataset.k || 0) + 1;
  if (img.src.includes('mlstatic.com') && k < VARIANTES.length) { img.dataset.k = k; img.src = otra(img.src, k); return; }
  const caja = img.closest('[data-quitar]');
  if (caja) caja.remove();
}, true);

// cabecera transparente sobre el cielo, vidrio al bajar
const cab = $('#cabecera');
const vidrio = () => cab.classList.toggle('vidrio', scrollY > 40);
addEventListener('scroll', vidrio, {passive: true}); vidrio();

// palabra que se escribe sola
function tipear(palabras) {
  const el = $('#tipeo'); let i = 0, j = 0, borrando = false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = palabras[0]; return; }
  (function paso() {
    const p = palabras[i % palabras.length];
    j += borrando ? -1 : 1; el.textContent = p.slice(0, j);
    let espera = borrando ? 34 : 78;
    if (!borrando && j === p.length) { borrando = true; espera = 1900; }
    else if (borrando && j === 0) { borrando = false; i++; espera = 320; }
    setTimeout(paso, espera);
  })();
}
const palabra = (t) => { const w = t.split(/\s+/); let r = ''; for (const x of w) { if ((r + ' ' + x).trim().length > 14) break; r = (r + ' ' + x).trim(); } return (r || w[0].slice(0, 14)).toLowerCase(); };

function tarjeta(o) {
  const linea = [o.cuotas ? `${o.cuotas} cuotas sin interés` : '', o.envio ? `Envío ${o.envio}` : ''].filter(Boolean).join(' · ');
  return `<button class="tarjeta" type="button" data-id="${esc(o.id)}" data-quitar>
    <div class="img"><img src="${esc(o.foto)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"><span class="menos">-${o.pct}%</span></div>
    <div class="cuerpo">
      <h4>${esc(nombreCorto(o))}</h4>
      <div class="precio"><span class="ahora">${pesos(o.ahora)}</span>${o.antes && o.antes > o.ahora ? `<span class="antes">${pesos(o.antes)}</span>` : ''}</div>
      ${linea ? `<div class="linea">${esc(linea)}</div>` : ''}
      <span class="ver">Ver detalle</span>
    </div></button>`;
}

function filtradas() {
  const q = $('#q').value.trim().toLowerCase();
  const orden = $('#orden').value;
  let l = ofertas.filter((o) => (!rubro || o.rubro === rubro) && (!q || (o.nombre + ' ' + o.titulo + ' ' + o.rubro).toLowerCase().includes(q)));
  if (orden === 'pct') l.sort((a, b) => b.pct - a.pct);
  else if (orden === 'barato') l.sort((a, b) => a.ahora - b.ahora);
  else l.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  return l;
}
function pintar() {
  const l = filtradas();
  $('#grilla').innerHTML = l.length ? l.map(tarjeta).join('')
    : ofertas.length ? '<div class="vacio"><b>No encontramos esa oferta hoy.</b>Probá con otra palabra, o sumate al canal y te avisamos cuando aparezca.</div>'
    : '<div class="vacio"><b>Las ofertas de hoy están por salir.</b>Sumate al canal de Telegram y te llegan apenas las publicamos.</div>';
}

// detalle completo de la oferta, en nuestra web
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
    <div class="d-galeria">
      <div class="d-principal"><img id="d-foto" src="${esc(o.foto)}" alt="${esc(o.nombre)}" referrerpolicy="no-referrer"></div>
      ${o.fotos.length > 1 ? `<div class="d-miniaturas">${o.fotos.map((f, i) => `<button type="button" data-foto="${esc(f)}" class="${i ? '' : 'activa'}" data-quitar aria-label="Foto ${i + 1}"><img src="${esc(f)}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : ''}
    </div>
    <div class="d-info">
      <span class="menos" style="align-self:flex-start">-${o.pct}% contra su precio habitual</span>
      <h2 id="d-titulo">${esc(o.nombre)}</h2>
      <div class="precio"><span class="ahora">${pesos(o.ahora)}</span>${o.antes && o.antes > o.ahora ? `<span class="antes">${pesos(o.antes)}</span>` : ''}</div>
      ${o.frase ? `<p class="d-frase">${esc(o.frase)}</p>` : ''}
      ${cond.length ? `<div class="d-condiciones">${cond.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>` : ''}
      ${o.datos.length ? `<p class="d-titulo-lista">Lo que tenés que saber</p><div class="d-lista">${o.datos.map((d) => { const k = d.indexOf(':'); return k > 0 ? fila(d.slice(0, k), d.slice(k + 1).trim()) : `<div><b style="text-align:left">${esc(d)}</b></div>`; }).join('')}</div>` : ''}
      ${o.ficha.length ? `<p class="d-titulo-lista">Ficha técnica</p><div class="d-lista">${o.ficha.map(([k, v]) => fila(k, v)).join('')}</div>` : ''}
      ${o.incluye || o.ideal ? `<div class="d-lista">${fila('Incluye', o.incluye)}${fila('Ideal para', o.ideal)}</div>` : ''}
      <div class="d-acciones">
        <a class="boton comprar" href="${esc(o.link)}" target="_blank" rel="sponsored noopener">Ver en Mercado Libre</a>
        <a class="boton tg" href="https://t.me/vueltoapp_ar" target="_blank" rel="noopener"><svg class="ico-tg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.94 4.66 18.9 19.01c-.23 1.01-.83 1.26-1.68.79l-4.63-3.41-2.23 2.15c-.25.25-.45.45-.93.45l.33-4.71 8.57-7.74c.37-.33-.08-.52-.58-.19L7.17 13.03l-4.56-1.43c-.99-.31-1.01-.99.21-1.47l17.82-6.87c.82-.3 1.55.2 1.3 1.4z"/></svg><span>Recibir ofertas así en Telegram</span></a>
      </div>
      <p class="d-nota">Link de afiliado. El precio y el stock los define el vendedor y pueden cambiar.</p>
    </div>`;
  $('#detalle').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#detalle-hoja').scrollTop = 0;
  $('#detalle-hoja').focus();
  if (location.hash !== '#' + o.id) history.pushState(null, '', '#' + o.id);
}
function cerrar(volver = true) {
  if ($('#detalle').hidden) return;
  $('#detalle').hidden = true; document.body.style.overflow = '';
  if (volver && location.hash) history.pushState(null, '', location.pathname);
  if (ultimoFoco) ultimoFoco.focus({preventScroll: true});
}
$('#grilla').addEventListener('click', (e) => { const t = e.target.closest('.tarjeta'); if (!t) return; const o = ofertas.find((x) => x.id === t.dataset.id); if (o) abrir(o); });
$('#detalle').addEventListener('click', (e) => {
  if (e.target.closest('[data-cerrar]')) return cerrar();
  const m = e.target.closest('[data-foto]');
  if (m) { $('#d-foto').src = m.dataset.foto; document.querySelectorAll('.d-miniaturas button').forEach((b) => b.classList.toggle('activa', b === m)); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(); });
const desdeHash = () => { const id = decodeURIComponent(location.hash.slice(1)); const o = id && ofertas.find((x) => x.id === id); o ? abrir(o) : cerrar(false); };
addEventListener('popstate', desdeHash);

// el celular: el canal de Telegram recibiendo las ofertas, en vivo
function chat() {
  const caja = $('#chat'), base = ofertas.slice(0, 8);
  if (!base.length) return;
  const hora = () => new Date().toLocaleTimeString('es-AR', {hour: '2-digit', minute: '2-digit'});
  let i = 0;
  const llega = () => {
    const o = base[i++ % base.length];
    const m = document.createElement('div');
    m.className = 'mensaje'; m.setAttribute('data-quitar', '');
    m.innerHTML = `<div class="foto"><img src="${esc(o.foto)}" alt="" referrerpolicy="no-referrer"></div>
      <div class="txt"><b>${esc(nombreCorto(o))}</b><span class="p">${pesos(o.ahora)}<em>-${o.pct}%</em></span>
      ${o.cuotas ? `<span>${o.cuotas} cuotas sin interés</span>` : ''}<span class="l">Ver la oferta</span><div class="hora">${hora()}</div></div>`;
    caja.appendChild(m);
    while (caja.children.length > 4) caja.firstElementChild.remove();
  };
  llega(); llega();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(llega, 3200);
}

function armar() {
  const rubros = [...new Set(ofertas.map((o) => o.rubro).filter(Boolean))];
  const sel = $('#orden');
  rubros.forEach((r) => { const b = document.createElement('button'); b.className = 'chip'; b.dataset.r = r; b.textContent = RUBROS[r] || (r[0].toUpperCase() + r.slice(1)); sel.before(b); });
  $('#filtros').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return;
    rubro = b.dataset.r; document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('activo', c === b)); pintar(); });
  const reales = [...new Set(ofertas.slice(0, 6).map((o) => palabra(nombreCorto(o))))];
  tipear(reales.length ? reales : ['esa tablet', 'ese perfume', 'esa freidora']);
  // sugerencias bajo el buscador: los rubros del día
  $('#sugerencias').innerHTML = rubros.slice(0, 4).map((r) => `<button type="button" data-r="${esc(r)}">${esc(RUBROS[r] || r)}</button>`).join('');
  $('#sugerencias').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
    const chip = document.querySelector(`.chip[data-r="${CSS.escape(b.dataset.r)}"]`); if (chip) chip.click(); $('#ofertas').scrollIntoView({behavior: 'smooth'}); });
  pintar(); chat(); desdeHash();
}

$('#q').addEventListener('input', pintar);
$('#orden').addEventListener('input', pintar);
$('#buscador').addEventListener('submit', (e) => { e.preventDefault(); pintar(); $('#ofertas').scrollIntoView({behavior: 'smooth'}); });
fetch('ofertas.json?v=' + Date.now(), { credentials: 'omit', cache: 'no-store' }).then((r) => r.ok ? r.json() : []).catch(() => []).then((j) => { ofertas = (Array.isArray(j) ? j : []).slice(0, 200).map(limpiar).filter(Boolean); armar(); });

// frame-busting: la página no se deja meter dentro de otra
if (top !== self) { try { top.location = self.location; } catch (e) { document.body.innerHTML = ''; } }

// reconexión con Mercado Libre (solo si alguna vez hace falta): muestra el código de autorización para pegarlo en GitHub
(function(){const c=new URLSearchParams(location.search).get('code');if(!c)return;history.replaceState(null,'',location.pathname);
const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;background:rgba(14,20,32,.6);display:flex;align-items:center;justify-content:center;padding:16px;z-index:50';
d.innerHTML='<div style="background:#fff;border-radius:18px;padding:24px;max-width:480px;width:100%"><b>Código de Mercado Libre</b><p style="color:#6B7385">Copialo y pegalo en GitHub (acción conectar_ml). Vence en minutos.</p><input readonly style="width:100%;padding:12px;border:1px solid #ccc;border-radius:10px;font-family:monospace"></div>';
d.querySelector('input').value=c;document.body.appendChild(d);})();
