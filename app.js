const $ = (s) => document.querySelector(s);
const pesos = (n) => '$' + Math.round(n).toLocaleString('es-AR');
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Nunca confiar en los datos: solo links https a Mercado Libre, fotos de su servidor de imágenes y números válidos.
if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.hidden = true; } }
const HOSTS_LINK = /^(www\.)?mercadolibre\.com\.ar$|^articulo\.mercadolibre\.com\.ar$|^(www\.)?mercadolibre\.com$|^meli\.la$/;
const urlSegura = (u, hosts) => { try { const x = new URL(u); return x.protocol === 'https:' && hosts.test(x.hostname) ? x.href : null; } catch (e) { return null; } };
const num = (n, max) => (typeof n === 'number' && isFinite(n) && n >= 0 && n <= max ? n : null);
const texto = (t, n) => (typeof t === 'string' ? t.slice(0, n) : '');
function limpiar(o) {
  if (!o || typeof o !== 'object') return null;
  const link = urlSegura(o.link, HOSTS_LINK), foto = urlSegura(o.foto, /^http2\.mlstatic\.com$/);
  const ahora = num(o.ahora, 1e9), pct = num(o.pct, 99);
  if (!link || !foto || ahora === null || pct === null) return null;
  return { id: texto(o.id, 40), nombre: texto(o.nombre, 160), titulo: texto(o.titulo, 120), ahora, pct, antes: num(o.antes, 1e9),
    cuotas: num(o.cuotas, 48), envio: texto(o.envio, 60) || null, rubro: texto(o.rubro, 30), link, foto, fecha: texto(o.fecha, 10),
    datos: Array.isArray(o.datos) ? o.datos.slice(0, 6).map((d) => texto(d, 80)) : [] };
}
const RUBROS = {'tecnología':'Tecnología','belleza':'Belleza','hogar':'Hogar','deportes':'Deportes','moda':'Moda','juguetes':'Juguetes','ofertas':'Otros'};
let ofertas = [], rubro = '';

// cabecera con borde al bajar
addEventListener('scroll', () => $('#cabecera').classList.toggle('borde', scrollY > 8), {passive: true});

// palabra que se escribe sola: productos reales del día, y frases de la casa
function tipear(palabras) {
  const el = $('#tipeo'); let i = 0, j = 0, borrando = false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = palabras[0]; return; }
  (function paso() {
    const p = palabras[i % palabras.length];
    if (!borrando) { j++; el.textContent = p.slice(0, j); if (j === p.length) { borrando = true; return setTimeout(paso, 1700); } }
    else { j--; el.textContent = p.slice(0, j); if (j === 0) { borrando = false; i++; } }
    setTimeout(paso, borrando ? 32 : 68);
  })();
}
const corto = (t) => t.split(/\s+/).slice(0, 3).join(' ').replace(/[,.:;]$/, '');
// palabra del titular: corta para que nunca salte de línea (marca + modelo, máx. 14 letras)
const palabra = (t) => { const w = t.split(/\s+/); let r = ''; for (const x of w) { if ((r + ' ' + x).trim().length > 14) break; r = (r + ' ' + x).trim(); } return r || w[0].slice(0, 14); };

function tarjeta(o) {
  const datos = (o.datos || []).slice(0, 2).map((d) => `<span>${esc(d.split(':').pop().trim())}</span>`).join('');
  const linea = [o.cuotas ? `${o.cuotas} cuotas sin interés` : '', o.envio ? `Envío ${o.envio}` : ''].filter(Boolean).join(' · ');
  return `<article class="tarjeta">
    <div class="img"><img loading="lazy" src="${esc(o.foto)}" alt="${esc(o.titulo || o.nombre)}"><span class="menos">-${o.pct}%</span></div>
    <div class="cuerpo">
      <h4>${esc(o.titulo || o.nombre)}</h4>
      <div class="precio"><span class="ahora">${pesos(o.ahora)}</span>${o.antes ? `<span class="antes">${pesos(o.antes)}</span>` : ''}</div>
      ${linea ? `<div class="linea">${esc(linea)}</div>` : ''}
      <div class="datos">${datos}</div>
      <a class="boton oscuro" href="${esc(o.link)}" target="_blank" rel="sponsored noopener">Ver en Mercado Libre</a>
    </div></article>`;
}

function pintar() {
  const q = $('#q').value.trim().toLowerCase();
  let l = ofertas.filter((o) => (!rubro || o.rubro === rubro) && (!q || ((o.nombre || '') + ' ' + (o.titulo || '') + ' ' + (o.datos || []).join(' ')).toLowerCase().includes(q)));
  const orden = $('#orden').value;
  l.sort((a, b) => orden === 'barato' ? a.ahora - b.ahora : orden === 'nuevo' ? (b.fecha || '').localeCompare(a.fecha || '') : b.pct - a.pct);
  $('#grilla').innerHTML = l.length ? l.map(tarjeta).join('') :
    `<div class="vacio"><b>${ofertas.length ? 'No encontramos esa oferta hoy' : 'Estamos eligiendo las ofertas de hoy'}</b>
     ${ofertas.length ? 'Probá con otra palabra, o unite al canal: si aparece, te llega primero.' : 'En el canal de Telegram te llegan apenas salen.'}
     <div style="margin-top:18px"><a class="boton oscuro" href="https://t.me/vueltoapp_ar" target="_blank" rel="noopener">Unirme al canal</a></div></div>`;
}

function contar(el, hasta, formato) {
  const t0 = performance.now(), dur = 1100;
  (function f(t) { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = formato(hasta * e); if (k < 1) requestAnimationFrame(f); })(t0);
}

function armar() {
  // filtros por rubro, solo los que existen hoy
  const rubros = [...new Set(ofertas.map((o) => o.rubro).filter(Boolean))];
  const sel = $('#orden');
  rubros.forEach((r) => { const b = document.createElement('button'); b.className = 'chip'; b.dataset.r = r; b.textContent = RUBROS[r] || r; sel.before(b); });
  $('#filtros').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return;
    document.querySelectorAll('.chip').forEach((x) => x.classList.toggle('activo', x === b)); rubro = b.dataset.r; pintar(); });
  pintar();
  if (!ofertas.length) { tipear(['esa tablet', 'ese perfume', 'ese regalo', 'tu juego']); return; }

  // palabras del día
  const reales = [...new Set(ofertas.slice(0, 5).map((o) => palabra(o.titulo || o.nombre)))];
  tipear([...reales, 'ese regalo']);

  // cinta
  const items = ofertas.map((o) => `<a href="${esc(o.link)}" target="_blank" rel="sponsored noopener"><b>${esc(corto(o.titulo || o.nombre))}</b>${pesos(o.ahora)}<span class="pc">-${o.pct}%</span></a>`).join('');
  $('#pista').innerHTML = items + items; $('#cinta').hidden = false;

  // destacada
  const d = [...ofertas].sort((a, b) => b.pct - a.pct)[0], dd = $('#destacada');
  dd.href = d.link; dd.hidden = false;
  dd.innerHTML = `<div class="foto"><img src="${esc(d.foto)}" alt="${esc(d.titulo || d.nombre)}"></div>
    <div class="info"><span class="etiqueta">La oferta del día</span><h3>${esc(d.titulo || d.nombre)}</h3>
    <div class="precio"><span class="ahora">${pesos(d.ahora)}</span><span class="menos">-${d.pct}%</span>${d.antes ? `<span class="antes">${pesos(d.antes)}</span>` : ''}</div>
    <div class="detalles">${[d.cuotas ? d.cuotas + ' cuotas sin interés' : '', d.envio ? 'Envío ' + d.envio : '', ...(d.datos || []).slice(0, 2)].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</div>
    <span class="boton oscuro" style="align-self:flex-start;margin-top:6px">Ver en Mercado Libre</span></div>`;

  // cifras reales
  $('#cifras').hidden = false;
  const prom = ofertas.reduce((s, o) => s + o.pct, 0) / ofertas.length;
  const ahorro = ofertas.reduce((s, o) => s + Math.max(0, (o.antes || o.ahora) - o.ahora), 0);
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { io.disconnect();
    contar($('#c1'), ofertas.length, (v) => Math.round(v)); contar($('#c2'), prom, (v) => Math.round(v) + '%'); contar($('#c3'), ahorro, pesos); } });
  io.observe($('#cifras'));
  observar();
}

function observar() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), {threshold: .12});
  document.querySelectorAll('.aparece').forEach((el) => io.observe(el));
}

$('#q').addEventListener('input', pintar);
$('#orden').addEventListener('input', pintar);
$('#buscador').addEventListener('submit', (e) => { e.preventDefault(); pintar(); $('#ofertas').scrollIntoView({behavior: 'smooth'}); });
observar();
fetch('ofertas.json?v=' + Date.now(), { credentials: 'omit', cache: 'no-store' }).then((r) => r.ok ? r.json() : []).catch(() => []).then((j) => { ofertas = (Array.isArray(j) ? j : []).slice(0, 200).map(limpiar).filter(Boolean); armar(); });

// reconexión con Mercado Libre (solo si alguna vez hace falta): muestra el código de autorización para pegarlo en GitHub
(function(){const c=new URLSearchParams(location.search).get('code');if(!c)return;history.replaceState(null,'',location.pathname);
const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;background:rgba(14,20,32,.6);display:flex;align-items:center;justify-content:center;padding:16px;z-index:50';
d.innerHTML='<div style="background:#fff;border-radius:18px;padding:24px;max-width:480px;width:100%"><b>Código de Mercado Libre</b><p style="color:#6B7385">Copialo y pegalo en GitHub (acción conectar_ml). Vence en minutos.</p><input readonly style="width:100%;padding:12px;border:1px solid #ccc;border-radius:10px;font-family:monospace"></div>';
d.querySelector('input').value=c;document.body.appendChild(d);})();
