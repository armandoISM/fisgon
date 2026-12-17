// Testigos Liverpool — interfaz principal.
import { CONFIG } from './config.js';
import * as auth from './auth.js';
import * as drive from './drive.js';
import { readXlsx, writeXlsx } from './xlsx.js';
import * as D from './desglose.js';
import * as S from './store.js';
import { generarPpt, prepararFoto, nombreArchivo, analizarPlantilla } from './ppt.js';
import { iniciarIntro } from './intro.js';

const st = {
  data: null,
  dataFileId: CONFIG.DATA_FILE_ID || null,
  admin: false,
  email: null,
  cargando: false,
  error: null,
  catalogo: null,
  borrador: null,
  filtroEstado: null,
  busqueda: '',
  mes: null,
  ocupado: false,
};

const $app = document.getElementById('app');

// ---------------------------------------------------------------- utilidades
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function pctTxt(x) { return Math.round(x * 100) + ' %'; }
function hoyISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function fechaHora(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}
function fechaDeISO(iso) { return iso ? D.fechaLarga(String(iso).slice(0, 10)) : ''; }
function mesActual() { return hoyISO().slice(0, 7); }

let toastTimer;
function toast(msg, err = false) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = err ? 'err' : '';
  t.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.style.display = 'none'; }, err ? 7000 : 3200);
}
function fallo(e) {
  console.error(e);
  toast(e && e.message ? e.message : String(e), true);
}

function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function campana(id) { return (st.data && st.data.campanas.find((c) => c.id === id)) || null; }
function pantalla(c, id) { return c.pantallas.find((p) => p.id === id) || null; }

async function ocupado(fn, etiqueta) {
  if (st.ocupado) { toast('Espera a que termine lo que está en curso.'); return; }
  st.ocupado = true;
  document.body.style.cursor = 'progress';
  try { return await fn(); } catch (e) { fallo(e); } finally {
    st.ocupado = false; document.body.style.cursor = '';
    if (etiqueta) render();
  }
}

function requiereAdmin() {
  if (!st.admin) throw new Error('Solo ' + CONFIG.ADMIN_EMAIL + ' puede hacer esto.');
  if (!auth.hasValidToken()) {
    st.admin = false; renderSesion();
    throw new Error('Tu sesión de Google expiró. Da clic en "Iniciar sesión" y vuelve a intentarlo.');
  }
}

// ------------------------------------------------------------- guardado
let cadenaGuardado = Promise.resolve();
function guardar() {
  if (!st.admin || !st.dataFileId) return Promise.resolve();
  st.data.actualizado = new Date().toISOString();
  const copia = JSON.parse(JSON.stringify(st.data));
  cadenaGuardado = cadenaGuardado.then(() => drive.updateJson(st.dataFileId, copia)).catch((e) => {
    fallo(new Error('No se pudo guardar en Drive: ' + e.message));
  });
  return cadenaGuardado;
}

// ------------------------------------------------------------- arranque
async function cargarPublico() {
  st.cargando = true;
  try { st.data = await drive.downloadJsonPublic(st.dataFileId); st.error = null; } catch (e) { st.error = e; }
  st.cargando = false;
}

async function despuesDeEntrar() {
  const info = await drive.about();
  st.email = (info.user && info.user.emailAddress) || '';
  st.admin = st.email.toLowerCase() === CONFIG.ADMIN_EMAIL.toLowerCase();
  if (!st.admin) {
    toast('Entraste como ' + st.email + '. Solo ' + CONFIG.ADMIN_EMAIL + ' puede editar; verás el panel en modo lectura.', true);
    if (st.dataFileId) { try { st.data = await drive.downloadJson(st.dataFileId); } catch (e) { st.error = e; } }
    return;
  }
  if (!st.dataFileId) {
    const sys = await drive.findByName(CONFIG.SYSTEM_FOLDER_NAME, null, drive.FOLDER_MIME);
    if (sys) {
      const f = await drive.findByName(CONFIG.DATA_FILE_NAME, sys.id);
      if (f) st.dataFileId = f.id;
    }
  }
  if (st.dataFileId) {
    st.data = await drive.downloadJson(st.dataFileId);
    st.data.registro = st.data.registro || [];
    st.data.campanas = st.data.campanas || [];
    st.data.settings = st.data.settings || {};
  } else {
    st.data = null;
    location.hash = L + '/config';
  }
  st.error = null;
}

async function init() {
  window.addEventListener('hashchange', () => { render(); });
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('input', onInput);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { abrirMenu(false); cerrarModal(); } });
  // La pupila del logo sigue al cursor.
  document.addEventListener('mousemove', (e) => {
    document.querySelectorAll('.ojo .ojo-iris').forEach((g) => {
      const r = g.ownerSVGElement.getBoundingClientRect();
      if (!r.width) return;
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1, m = Math.min(5, d / 40);
      g.setAttribute('transform', 'translate(' + (dx / d * m).toFixed(2) + ' ' + (dy / d * m * 0.6).toFixed(2) + ')');
    });
  }, { passive: true });
  render();
  iniciarIntro(animarEntrada);
  if (auth.hasValidToken()) {
    try { await despuesDeEntrar(); } catch (e) { fallo(e); }
  } else if (st.dataFileId && CONFIG.API_KEY) {
    await cargarPublico();
  }
  render();
}

// ------------------------------------------------------------- render
// Rutas: #/ (inicio) · #/liverpool · #/liverpool/c/ID · #/liverpool/nueva · #/liverpool/registro · #/liverpool/config
const L = '#/liverpool';
const MODULOS_PROXIMOS = [
  { nombre: 'Copetes digitales', desc: 'Testigos de copetes digitales en Chedraui y La Comer.', icono: 'copete' },
  { nombre: 'Mupi digital Chedraui', desc: 'Testigos de mupis digitales en Chedraui.', icono: 'mupi' },
];

function ruta() {
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  // Compatibilidad con links viejos (#/c/ID, #/panel, #/nueva…)
  if (partes.length && ['c', 'panel', 'nueva', 'registro', 'config'].includes(partes[0])) partes.unshift('liverpool');
  if (!partes.length) return { mod: 'inicio', r: null, a: null };
  return { mod: partes[0], r: partes[1] || 'panel', a: partes[2] || null };
}

const ICONOS = {
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  inicio: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',
  panel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/></svg>',
  nueva: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  registro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  config: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9.7 4.4V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>',
  liverpool: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7l1.5-3h13L20 7M4 7h16v13H4zM9 11a3 3 0 0 0 6 0"/></svg>',
  copete: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v5H3zM6 11v9M18 11v9M9 8.5h6"/></svg>',
  mupi: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v14H7zM12 17v4M9 21h6M10 7h4"/></svg>',
  candado: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
};

export function logoOjo(clase = '') {
  return '<svg class="ojo ' + clase + '" viewBox="0 0 64 64" aria-hidden="true">' +
    '<path class="ojo-borde" d="M4 32C16 14 48 14 60 32C48 50 16 50 4 32Z"/>' +
    '<g class="ojo-iris"><circle class="ojo-anillo" cx="32" cy="32" r="10"/><circle class="ojo-pupila" cx="32" cy="32" r="4"/></g>' +
    '<path class="ojo-marca" d="M32 5v6M32 53v6M6 32H1M63 32h-5"/>' +
    '<path class="ojo-parpado" d="M4 32C16 14 48 14 60 32"/></svg>';
}

function renderSesion() {
  const s = document.getElementById('session');
  if (st.admin) {
    s.innerHTML = '<span class="sesion-chip"><i class="punto-vivo"></i>' + esc(st.email) + '</span><button class="btn mini fantasma" data-act="salir">Cerrar sesión</button>';
  } else if (st.email) {
    s.innerHTML = '<span class="sesion-chip">' + esc(st.email) + ' · solo lectura</span><button class="btn mini fantasma" data-act="salir">Cerrar sesión</button>';
  } else {
    s.innerHTML = '<button class="btn mini neon" data-act="entrar">Iniciar sesión</button>';
  }
}

function itemMenu(href, icono, texto, activo, extra = '') {
  return '<a class="menu-item' + (activo ? ' activo' : '') + '" href="' + href + '" data-act="menu-ir">' + ICONOS[icono] + '<span>' + texto + '</span>' + extra + '</a>';
}

function renderMenu() {
  const { mod, r } = ruta();
  const liv = mod === 'liverpool';
  let html = '<div class="menu-cab"><a href="#/" class="marca-menu" data-act="menu-ir">' + logoOjo() + '<span>FISGÓN</span></a>' +
    '<button class="icon-btn" data-act="menu-cerrar" aria-label="Cerrar menú"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
  html += '<nav class="menu-nav">' + itemMenu('#/', 'inicio', 'Inicio', mod === 'inicio');
  html += '<div class="menu-sec liv"><div class="menu-sec-t">' + ICONOS.liverpool + 'Testigos Liverpool</div>' +
    itemMenu(L, 'panel', 'Panel', liv && (r === 'panel' || r === 'c')) +
    (st.admin ? itemMenu(L + '/nueva', 'nueva', 'Nueva campaña', liv && r === 'nueva') : '') +
    itemMenu(L + '/registro', 'registro', 'Registro', liv && r === 'registro') +
    (st.admin ? itemMenu(L + '/config', 'config', 'Configuración', liv && r === 'config') : '') + '</div>';
  html += '<div class="menu-sec"><div class="menu-sec-t">Próximamente</div>' +
    MODULOS_PROXIMOS.map((m) => '<span class="menu-item apagado">' + ICONOS[m.icono] + '<span>' + m.nombre + '</span><em>pronto</em></span>').join('') + '</div>';
  html += '</nav><div class="menu-pie">FISGÓN · In-Store Media</div>';
  document.getElementById('menu').innerHTML = html;
  const migas = document.getElementById('migas');
  const nombres = { panel: 'Panel', c: 'Campaña', nueva: 'Nueva campaña', registro: 'Registro', config: 'Configuración' };
  migas.innerHTML = mod === 'liverpool'
    ? '<a href="' + L + '"><i class="dot-rosa"></i>Testigos Liverpool</a><span>/</span><b>' + (nombres[r] || '') + '</b>'
    : '<b>Inicio</b>';
}

function abrirMenu(abrir) {
  document.body.classList.toggle('menu-abierto', abrir);
  document.getElementById('menu').setAttribute('aria-hidden', abrir ? 'false' : 'true');
}

let rutaPrevia = null;
function render() {
  renderSesion();
  renderMenu();
  const rt = ruta();
  const clave = rt.mod + '/' + rt.r + '/' + rt.a;
  const entrar = clave !== rutaPrevia;
  rutaPrevia = clave;
  document.body.classList.toggle('modulo-liverpool', rt.mod === 'liverpool');
  try {
    if (rt.mod === 'inicio') renderInicio();
    else if (rt.mod !== 'liverpool') $app.innerHTML = '<div class="card vacio">Esta sección no existe. <a href="#/">Volver al inicio</a></div>';
    else if (rt.r === 'config') renderConfig();
    else if (!st.data) renderSinDatos();
    else if (rt.r === 'c' && rt.a) renderCampana(rt.a);
    else if (rt.r === 'nueva') renderNueva();
    else if (rt.r === 'registro') renderRegistro();
    else renderPanel();
  } catch (e) {
    console.error(e);
    $app.innerHTML = '<div class="aviso err">Algo falló al mostrar esta pantalla: ' + esc(e.message) + '</div>';
  }
  if (entrar) animarEntrada();
}

/** Animación al cambiar de pantalla: tarjetas que aparecen en cascada, barras que se llenan y números que cuentan. */
function animarEntrada() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $app.classList.remove('entrada');
  void $app.offsetWidth;
  $app.classList.add('entrada');
  let i = 0;
  $app.querySelectorAll('.card, .modulo, .tienda').forEach((el) => { if (i < 24) el.style.setProperty('--i', i++); });
  $app.querySelectorAll('.barra .llena').forEach((b) => {
    const w = b.style.width; b.style.width = '0%';
    requestAnimationFrame(() => requestAnimationFrame(() => { b.style.width = w; }));
  });
  $app.querySelectorAll('[data-num]').forEach((el) => {
    const fin = Number(el.dataset.num) || 0;
    const suf = el.dataset.suf || '';
    const t0 = performance.now(), dur = 900;
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))) + suf;
      if (k < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  });
}

function renderSinDatos() {
  if (st.cargando) { $app.innerHTML = cargador('Conectando con Drive…'); return; }
  let html = '<div class="card bienvenida">' + logoOjo('ojo-grande') + '<h1>Testigos Liverpool</h1>';
  if (st.error) html += '<div class="aviso err">No pude leer los datos del panel: ' + esc(st.error.message) + '</div>';
  if (!st.dataFileId || !CONFIG.API_KEY) {
    html += '<p class="sub">Para ver el panel sin iniciar sesión hace falta terminar la configuración (DATA_FILE_ID y API_KEY en js/config.js).</p>';
  }
  html += '<p>Si eres ' + esc(CONFIG.ADMIN_EMAIL) + ', inicia sesión para administrar las campañas.</p>' +
    '<button class="btn neon" data-act="entrar">Iniciar sesión con Google</button></div>';
  $app.innerHTML = html;
}

function cargador(texto) {
  return '<div class="cargador">' + logoOjo('ojo-escaneo') + '<span>' + esc(texto) + '</span></div>';
}

// ---------------------------------------------------------------- inicio
function renderInicio() {
  const camps = st.data ? st.data.campanas : [];
  const activas = camps.filter(S.campanaActiva);
  const mes = mesActual();
  const delMes = camps.filter((c) => c.mes === mes);
  let pantallas = 0, completas = 0;
  activas.forEach((c) => { const s = S.stats(c); pantallas += s.total; completas += s.cuenta.completa; });
  const pct = pantallas ? completas / pantallas : 0;
  const shots = activas.filter((c) => S.shotPendiente(c)).length;
  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';

  let html = '<section class="hero">' + logoOjo('ojo-hero') +
    '<div><div class="hero-k">// panel de control</div><h1 class="hero-t">FISGÓN</h1>' +
    '<p class="hero-s">' + saludo + '. Aquí vigilamos los testigos de cada campaña, pantalla por pantalla.</p></div></section>';
  html += '<div class="modulos">';
  html += '<a class="modulo liv" href="' + L + '"><div class="modulo-cab"><span class="modulo-ico">' + ICONOS.liverpool + '</span><span class="tag-vivo"><i class="punto-vivo"></i>Activo</span></div>' +
    '<h2>Testigos Liverpool</h2><p>Campañas de proveedor: carpetas para operadores, aprobación de fotos, avance y presentación de evidencias.</p>';
  if (st.data) {
    html += '<div class="mini-stats">' +
      '<div><b data-num="' + activas.length + '">' + activas.length + '</b><span>campañas activas</span></div>' +
      '<div><b data-num="' + Math.round(pct * 100) + '" data-suf=" %">' + Math.round(pct * 100) + ' %</b><span>avance general</span></div>' +
      '<div><b data-num="' + shots + '">' + shots + '</b><span>shots por enviar</span></div></div>' + barra(pct, true);
  } else {
    html += '<div class="mini-stats vacio-stats"><span>' + (st.cargando ? 'Cargando datos…' : 'Inicia sesión o termina la configuración para ver el avance.') + '</span></div>';
  }
  html += '<div class="modulo-ir">Abrir módulo ' + ICONOS.flecha + '</div></a>';
  MODULOS_PROXIMOS.forEach((m) => {
    html += '<div class="modulo apagado"><div class="modulo-cab"><span class="modulo-ico">' + ICONOS[m.icono] + '</span><span class="tag-pronto">Próximamente</span></div>' +
      '<h2>' + esc(m.nombre) + '</h2><p>' + esc(m.desc) + '</p><div class="modulo-ir">' + ICONOS.candado + ' En construcción</div></div>';
  });
  html += '</div>';
  if (st.data && delMes.length) {
    html += '<div class="card"><div class="sec-k">// ' + esc(D.nombreMes(mes)) + '</div><table class="t"><thead><tr><th>Campaña</th><th>Vigencia</th><th>Avance</th><th></th></tr></thead><tbody>' +
      delMes.map((c) => { const s = S.stats(c); const sp = S.shotPendiente(c); return '<tr class="fila-link" data-act="abrir" data-c="' + c.id + '"><td><b>' + esc(c.nombre) + '</b></td><td class="mono">' + D.fechaCorta(c.inicio) + ' → ' + D.fechaCorta(c.fin) + '</td><td style="min-width:160px">' + barraMini(s.pct) + '</td><td>' + (sp ? '<span class="chip st-shot">' + S.SHOTS[sp].label + '</span>' : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
  }
  $app.innerHTML = html;
}

function barraMini(pct) {
  return '<div class="barra-mini"><div class="barra"><div class="llena" style="width:' + Math.round(pct * 100) + '%"></div></div><span class="mono">' + Math.round(pct * 100) + '%</span></div>';
}

// ---------------------------------------------------------------- panel
function barra(pct, sinMarcas = false) {
  return '<div class="barra"><div class="llena" style="width:' + Math.round(pct * 100) + '%"></div>' +
    (sinMarcas ? '' : '<div class="marca" style="left:30%"><span>30%</span></div><div class="marca" style="left:75%"><span>75%</span></div>') + '</div>';
}

function chipEstado(e, n) {
  return '<span class="chip ' + S.ESTADOS[e].cls + '">' + S.ESTADOS[e].label + (n !== undefined ? ' · ' + n : '') + '</span>';
}

function mesesDisponibles() {
  const set = new Set(st.data.campanas.map((c) => c.mes));
  set.add(mesActual());
  return [...set].filter(Boolean).sort().reverse();
}

function renderPanel() {
  const meses = mesesDisponibles();
  if (!st.mes || !meses.includes(st.mes)) {
    st.mes = meses.find((m) => st.data.campanas.some((c) => c.mes === m)) || mesActual();
  }
  const camps = st.data.campanas.filter((c) => c.mes === st.mes)
    .sort((a, b) => (S.campanaActiva(b) - S.campanaActiva(a)) || a.inicio.localeCompare(b.inicio) || a.nombre.localeCompare(b.nombre));
  let html = '<div class="row"><div><div class="sec-k">// testigos liverpool</div><h1>Panel de testigos</h1><p class="sub">Campañas de proveedor · ' +
    (st.data.actualizado ? 'actualizado ' + fechaHora(st.data.actualizado) : '') + '</p></div><div class="spacer"></div>' +
    '<select data-act="mes">' + meses.map((m) => '<option value="' + m + '"' + (m === st.mes ? ' selected' : '') + '>' + esc(D.nombreMes(m)) + '</option>').join('') + '</select>' +
    (camps.length ? '<button class="btn" data-act="excel-mes">Exportar a Excel</button>' : '') +
    (st.admin && camps.length ? '<button class="btn" data-act="sync-todas">Sincronizar todas</button>' : '') +
    (st.admin ? '<a class="btn rosa" href="' + L + '/nueva">+ Nueva campaña</a>' : '') + '</div>';

  const pendientes = camps.map((c) => [c, S.shotPendiente(c)]).filter(([, k]) => k);
  if (pendientes.length) {
    html += '<div class="aviso rosa">' + pendientes.map(([c, k]) => 'Ya puedes enviar el <b>' + S.SHOTS[k].label + '</b> de ' + esc(c.nombre)).join(' · ') + '</div>';
  }
  if (!camps.length) {
    html += '<div class="card vacio">No hay campañas en ' + esc(D.nombreMes(st.mes)) + '.' + (st.admin ? ' <a href="' + L + '/nueva">Da de alta una con su desglose de SIGNAM.</a>' : '') + '</div>';
  } else {
    html += '<div class="grid">' + camps.map((c) => {
      const s = S.stats(c);
      const sp = S.shotPendiente(c);
      const shots = Object.keys(S.SHOTS).map((k) => c.shots && c.shots[k] ? '✓ ' + S.SHOTS[k].label : null).filter(Boolean).join(' · ');
      return '<div class="card camp" data-act="abrir" data-c="' + c.id + '">' +
        '<div class="row"><div class="nom">' + esc(c.nombre) + '</div><div class="spacer"></div>' + (S.campanaActiva(c) ? '' : '<span class="chip st-completa">Entregada</span>') + '</div>' +
        '<div class="fechas">' + D.fechaLarga(c.inicio) + ' al ' + D.fechaLarga(c.fin) + (c.ekon ? ' · Ekon ' + esc(c.ekon) : '') + '</div>' +
        '<div class="row" style="margin-top:10px"><div class="pct" data-num="' + Math.round(s.pct * 100) + '" data-suf=" %">' + pctTxt(s.pct) + '</div><div class="muted small">' + s.cuenta.completa + ' de ' + s.total + ' pantallas con testigo</div></div>' +
        barra(s.pct) +
        '<div class="chips" style="margin-top:14px">' + ['revisar', 'sinfoto', 'regresar', 'nohay'].filter((e) => s.cuenta[e]).map((e) => chipEstado(e, s.cuenta[e])).join('') + '</div>' +
        (sp ? '<div class="aviso rosa small" style="margin:10px 0 0">Listo para ' + S.SHOTS[sp].label + '</div>' : '') +
        (shots ? '<div class="small muted" style="margin-top:8px">' + shots + '</div>' : '') +
        '</div>';
    }).join('') + '</div>';
  }
  $app.innerHTML = html;
}

// ------------------------------------------------------------- campaña
function nombreFoto(f) { return f.name || 'foto'; }

function renderCampana(id) {
  const c = campana(id);
  if (!c) { $app.innerHTML = '<div class="card vacio">No encontré esa campaña. <a href="' + L + '">Volver al panel</a></div>'; return; }
  const s = S.stats(c);
  const sp = S.shotPendiente(c);
  let html = '<p class="small"><a href="' + L + '">← Panel</a></p>' +
    '<div class="row"><div><h1>' + esc(c.nombre) + '</h1><p class="sub">' + D.fechaLarga(c.inicio) + ' al ' + D.fechaLarga(c.fin) +
    (c.ekon ? ' · Ekon ' + esc(c.ekon) : '') + ' · ' + esc(c.tipo || '') + ' · ' + esc(D.nombreMes(c.mes)) +
    (c.ultimaSync ? ' · revisado en Drive ' + fechaHora(c.ultimaSync) : '') + '</p></div><div class="spacer"></div>' +
    '<a class="btn" target="_blank" rel="noopener" href="' + drive.folderUrl(c.folderId) + '">Abrir carpeta</a>' +
    '<button class="btn" data-act="excel-camp" data-c="' + c.id + '">Exportar a Excel</button>' +
    (st.admin ? '<button class="btn" data-act="sync" data-c="' + c.id + '">Sincronizar</button><button class="btn rosa" data-act="ppt" data-c="' + c.id + '">Generar PPT</button>' : '') +
    '</div>';
  if (sp) html += '<div class="aviso rosa">Ya llegaste a ' + pctTxt(s.pct) + ': puedes enviar el ' + S.SHOTS[sp].label + ' (' + S.SHOTS[sp].regla + ').</div>';
  html += '<div id="prog-camp" class="progreso"></div>';

  // Resumen y shots
  html += '<div class="card"><div class="row"><div class="pct" data-num="' + Math.round(s.pct * 100) + '" data-suf=" %">' + pctTxt(s.pct) + '</div><div class="muted">' + s.cuenta.completa + ' de ' + s.total + ' pantallas con testigo aprobado</div></div>' + barra(s.pct) +
    '<div class="chips" style="margin:16px 0 14px">' +
    '<span class="chip filtro st-todas' + (!st.filtroEstado ? ' on' : '') + '" data-act="filtro" data-e="">Todas · ' + s.total + '</span>' +
    Object.keys(S.ESTADOS).map((e) => '<span class="chip filtro ' + S.ESTADOS[e].cls + (st.filtroEstado === e ? ' on' : '') + '" data-act="filtro" data-e="' + e + '">' + S.ESTADOS[e].label + ' · ' + s.cuenta[e] + '</span>').join('') +
    '</div><div class="shots">' + Object.keys(S.SHOTS).map((k) => {
      const hecho = c.shots && c.shots[k];
      const listo = s.listo[k];
      return '<div class="shot ' + (hecho ? 'hecho' : listo ? 'listo' : '') + '"><div class="t">' + S.SHOTS[k].label + '</div>' +
        '<div class="small muted">' + S.SHOTS[k].regla + '</div>' +
        (hecho ? '<div class="small" style="margin-top:6px">✓ Enviado ' + D.fechaLarga(hecho.fecha) + ' con ' + pctTxt(hecho.pct) + '</div>' +
          (st.admin ? '<button class="btn mini" style="margin-top:6px" data-act="shot-quitar" data-c="' + c.id + '" data-k="' + k + '">Deshacer</button>' : '')
          : '<div class="small" style="margin-top:6px">' + (listo ? 'Listo para enviar' : 'Aún no') + '</div>' +
          (st.admin ? '<button class="btn mini ' + (listo ? 'rosa' : '') + '" style="margin-top:6px" data-act="shot" data-c="' + c.id + '" data-k="' + k + '">Registrar envío</button>' : '')) +
        '</div>';
    }).join('') + '</div></div>';

  // Fotos fuera de su carpeta
  if (c.sueltas && c.sueltas.length) {
    html += '<div class="card"><h2>Fotos fuera de la carpeta de pantalla (' + c.sueltas.length + ')</h2><p class="small muted">Los operadores las subieron a la carpeta de la tienda o de la campaña. ' +
      (st.admin ? 'Elige a qué pantalla pertenecen y muévelas.' : '') + '</p><div class="fotos">' +
      c.sueltas.map((f) => {
        const opciones = c.pantallas.filter((p) => !f.tienda || p.tienda === f.tienda);
        return '<div class="foto"><img loading="lazy" src="' + drive.thumbUrl(f.id) + '" data-act="ver" data-c="' + c.id + '" data-suelta="' + esc(f.id) + '" alt=""><div class="pie">' + esc(f.name) +
          (f.tienda ? '<br>Tienda ' + esc(f.tienda) : '<br>En la carpeta de campaña') +
          (st.admin ? '<div class="acc"><select data-mover="' + esc(f.id) + '"><option value="">Mover a…</option>' + opciones.map((p) => '<option value="' + p.id + '">' + esc(p.tienda + ' · ' + S.etiquetaPantalla(p)) + '</option>').join('') + '</select>' +
            '<button class="btn mini" data-act="mover" data-c="' + c.id + '" data-f="' + esc(f.id) + '">Mover</button></div>' : '') +
          '</div></div>';
      }).join('') + '</div></div>';
  }

  // Pantallas por tienda
  html += '<div class="card"><div class="row" style="margin-bottom:10px"><h2 style="margin:0">Pantallas</h2><div class="spacer"></div>' +
    '<input type="search" placeholder="Buscar tienda…" data-act="buscar" value="' + esc(st.busqueda) + '">' +
    (st.admin ? '<button class="btn" data-act="agregar-pantalla" data-c="' + c.id + '">+ Agregar pantalla</button>' : '') + '</div>';
  const filtradas = c.pantallas.filter((p) => (!st.filtroEstado || S.estadoPantalla(p) === st.filtroEstado) &&
    (!st.busqueda || D.norm(p.tienda + ' ' + p.nombreTienda).includes(D.norm(st.busqueda))));
  const porTienda = new Map();
  D.ordenarPantallas(filtradas.slice()).forEach((p) => {
    if (!porTienda.has(p.tienda)) porTienda.set(p.tienda, []);
    porTienda.get(p.tienda).push(p);
  });
  if (!porTienda.size) html += '<div class="vacio">No hay pantallas con ese filtro.</div>';
  for (const [, ps] of porTienda) {
    html += '<div class="tienda"><div class="tit">' + esc(ps[0].nombreTienda) + ' <span class="muted small">· Tienda ' + esc(ps[0].tienda) + '</span> ' +
      (c.tiendas && c.tiendas[ps[0].tienda] ? '<a class="small" target="_blank" rel="noopener" href="' + drive.folderUrl(c.tiendas[ps[0].tienda]) + '">carpeta</a>' : '') + '</div>';
    for (const p of ps) html += renderPantalla(c, p);
    html += '</div>';
  }
  html += '</div>';
  $app.innerHTML = html;

  // Revisión automática en Drive al abrir la campaña (como máximo cada 5 minutos, aunque falle).
  st.autoSync = st.autoSync || {};
  const hace = (t) => (t ? Date.now() - new Date(t).getTime() : Infinity);
  if (st.admin && !st.ocupado && S.campanaActiva(c) && hace(c.ultimaSync) > 5 * 60_000 && hace(st.autoSync[c.id]) > 5 * 60_000) {
    st.autoSync[c.id] = new Date().toISOString();
    sincronizar(c, true);
  }
}

function renderPantalla(c, p) {
  const e = S.estadoPantalla(p);
  const vivas = S.fotosVivas(p).sort((a, b) => String(b.createdTime).localeCompare(String(a.createdTime)));
  let html = '<div class="pantalla"><div class="cab"><span class="sop">' + esc(S.etiquetaPantalla(p)) + '</span>' +
    '<span class="small muted">' + esc(D.CATEGORIAS[p.categoria] || 'sin categoría') + (p.manual ? ' · agregada a mano' : '') + '</span>' + chipEstado(e) +
    (p.aprobada ? '<span class="small">Compartido: <b>' + fechaDeISO(p.aprobada.createdTime) + '</b></span>' : '') +
    (p.estadoManual && e === 'revisar' ? '<span class="small muted">(marcada ' + S.ESTADOS[p.estadoManual.tipo].label + ', llegaron fotos nuevas)</span>' : '') +
    (p.otros ? '<span class="small muted">+' + p.otros + ' archivo(s) que no son foto</span>' : '') +
    '<div class="spacer"></div><a class="small" target="_blank" rel="noopener" href="' + drive.folderUrl(p.folderId) + '">carpeta</a>';
  if (st.admin) {
    html += (e !== 'regresar' ? '<button class="btn mini" data-act="manual" data-t="regresar" data-c="' + c.id + '" data-p="' + p.id + '">Regresar</button>' : '') +
      (e !== 'nohay' ? '<button class="btn mini" data-act="manual" data-t="nohay" data-c="' + c.id + '" data-p="' + p.id + '">No hay</button>' : '') +
      (p.estadoManual ? '<button class="btn mini" data-act="manual" data-t="" data-c="' + c.id + '" data-p="' + p.id + '">Quitar marca</button>' : '') +
      '<button class="btn mini peligro" data-act="quitar-pantalla" data-c="' + c.id + '" data-p="' + p.id + '" title="Deja de darle seguimiento; no borra nada de Drive">Quitar</button>';
  }
  html += '</div>';
  if (vivas.length) {
    html += '<div class="fotos">' + vivas.map((f) => {
      const ap = p.aprobada && p.aprobada.id === f.id;
      return '<div class="foto' + (ap ? ' aprobada' : '') + '">' + (ap ? '<span class="sello">Aprobada</span>' : '') +
        '<img loading="lazy" src="' + drive.thumbUrl(f.id) + '" alt="" data-act="ver" data-c="' + c.id + '" data-p="' + p.id + '" data-f="' + esc(f.id) + '">' +
        '<div class="pie">' + fechaHora(f.createdTime) +
        (st.admin ? '<div class="acc">' + (ap ? '<button class="btn mini" data-act="desaprobar" data-c="' + c.id + '" data-p="' + p.id + '">Quitar aprobación</button>'
          : '<button class="btn mini prim" data-act="aprobar" data-c="' + c.id + '" data-p="' + p.id + '" data-f="' + esc(f.id) + '">Aprobar</button>') + '</div>' : '') +
        '</div></div>';
    }).join('') + '</div>';
  }
  return html + '</div>';
}

async function sincronizar(c, silencioso = false) {
  return ocupado(async () => {
    requiereAdmin();
    const r = await S.sincronizarCampana(st.data, c);
    await guardar();
    if (!silencioso || r.nuevas || r.eliminadas) {
      toast(c.nombre + ': ' + r.nuevas + ' foto(s) nueva(s)' + (r.eliminadas ? ', ' + r.eliminadas + ' eliminada(s)' : '') + (r.sueltas ? ', ' + r.sueltas + ' fuera de lugar' : ''));
    }
  }, true);
}

// ------------------------------------------------------------- PPT
async function generarPptCampana(c) {
  return ocupado(async () => {
    requiereAdmin();
    const sset = st.data.settings;
    if (!sset.templateId) throw new Error('Primero sube tu plantilla en Configuración.');
    const prog = document.getElementById('prog-camp');
    const msg = (t) => { if (prog) prog.textContent = t; };
    msg('Descargando la plantilla…');
    const buf = await (await drive.downloadBlob(sset.templateId)).arrayBuffer();
    const orden = D.ordenarPantallas(c.pantallas.slice());
    const fotos = new Map();
    const aprobadas = orden.filter((p) => p.aprobada);
    let hechas = 0;
    const cola = aprobadas.slice();
    async function trabajador() {
      while (cola.length) {
        const p = cola.shift();
        const blob = await drive.downloadBlob(p.aprobada.id);
        fotos.set(p.id, await prepararFoto(blob));
        hechas++;
        msg('Descargando fotos aprobadas… ' + hechas + ' de ' + aprobadas.length);
      }
    }
    await Promise.all([trabajador(), trabajador(), trabajador(), trabajador()]);
    const diaps = orden.map((p) => ({ categoria: p.categoria || 'videowall', nombreTienda: p.nombreTienda, tienda: p.tienda, foto: fotos.get(p.id) || null }));
    msg('Armando la presentación…');
    const blob = await generarPpt(buf, c, diaps);
    descargar(blob, nombreArchivo(c));
    S.registrar(st.data, { tipo: 'ppt', campana: c.id, detalle: aprobadas.length + ' con foto, ' + (orden.length - aprobadas.length) + ' en "trabajando en ello"' });
    await guardar();
    msg('');
    toast('Presentación lista: ' + aprobadas.length + ' con foto y ' + (orden.length - aprobadas.length) + ' pendientes.');
  }, true);
}

// ------------------------------------------------------------- Excel
function filasCampana(c) {
  const rows = [['No.', 'Tienda', 'Soporte', 'Pantalla', 'Categoría', 'Estado', 'Compartido', 'Fotos recibidas', 'Carpeta']];
  D.ordenarPantallas(c.pantallas.slice()).forEach((p) => {
    rows.push([Number(p.tienda) || p.tienda, p.nombreTienda, p.soporte, p.etiqueta || '', D.CATEGORIAS[p.categoria] || '', S.ESTADOS[S.estadoPantalla(p)].label,
      p.aprobada ? fechaDeISO(p.aprobada.createdTime) : '', S.fotosVivas(p).length, drive.folderUrl(p.folderId)]);
  });
  const s = S.stats(c);
  rows.push([]);
  rows.push(['Avance', pctTxt(s.pct), s.cuenta.completa + ' de ' + s.total]);
  Object.keys(S.SHOTS).forEach((k) => {
    const h = c.shots && c.shots[k];
    rows.push([S.SHOTS[k].label, h ? pctTxt(h.pct) : '', h ? D.fechaLarga(h.fecha) : '']);
  });
  return rows;
}

async function exportarExcel(camps, nombre) {
  const resumen = [['Campaña', 'Ekon', 'Inicio', 'Fin', 'Pantallas', 'Con testigo', 'Avance', '1er shot', '2º shot', 'Entrega']];
  camps.forEach((c) => {
    const s = S.stats(c);
    const f = (k) => (c.shots && c.shots[k] ? D.fechaLarga(c.shots[k].fecha) + ' (' + pctTxt(c.shots[k].pct) + ')' : '');
    resumen.push([c.nombre, c.ekon || '', D.fechaLarga(c.inicio), D.fechaLarga(c.fin), s.total, s.cuenta.completa, pctTxt(s.pct), f('primer'), f('segundo'), f('entrega')]);
  });
  const hojas = [{ name: 'Resumen', rows: resumen, widths: [34, 10, 12, 12, 11, 12, 10, 20, 20, 20] }]
    .concat(camps.map((c) => ({ name: c.nombre, rows: filasCampana(c), widths: [7, 30, 24, 16, 22, 13, 13, 15, 50] })));
  descargar(await writeXlsx(hojas), nombre);
}

// ------------------------------------------------------------- nueva campaña
async function cargarCatalogo() {
  if (st.catalogo) return st.catalogo;
  const id = st.data.settings.catalogId;
  if (!id) return null;
  st.catalogo = await drive.downloadJson(id);
  return st.catalogo;
}

function renderNueva() {
  if (!st.admin) { $app.innerHTML = '<div class="card vacio">Solo ' + esc(CONFIG.ADMIN_EMAIL) + ' puede dar de alta campañas.</div>'; return; }
  const sset = st.data.settings;
  if (!sset.rootFolderId) { $app.innerHTML = '<div class="card">Primero termina la <a href="' + L + '/config">configuración</a>.</div>'; return; }
  let html = '<div class="sec-k">// testigos liverpool</div><h1>Nueva campaña</h1><p class="sub">Sube el <b>desglose Excel</b> de SIGNAM (Campañas → Descargas → Descargar desglose Excel). Solo campañas de proveedor que estén en Seguimiento operativo.</p>';
  html += '<div class="card"><input type="file" accept=".xlsx" data-act="desglose"></div>';
  const b = st.borrador;
  if (b && b.opciones) {
    html += '<div class="card"><h2>El archivo trae varias campañas</h2>' + b.opciones.map((o, i) =>
      '<p><button class="btn" data-act="elegir-campana" data-i="' + i + '">' + esc(o.nombre) + ' · ' + D.fechaLarga(o.inicio) + ' al ' + D.fechaLarga(o.fin) + ' · ' + o.filas.length + ' pantallas</button></p>').join('') + '</div>';
  }
  if (b && b.pantallas) {
    const existe = st.data.campanas.find((c) => c.nombre === b.nombre && c.inicio === b.inicio && (c.ekon || '') === (b.ekon || ''));
    const sinCat = b.pantallas.filter((p) => !p.categoria).length;
    const tiendas = new Set(b.pantallas.map((p) => p.tienda)).size;
    html += '<div class="card"><h2>' + esc(b.nombre) + '</h2><p class="sub">' + D.fechaLarga(b.inicio) + ' al ' + D.fechaLarga(b.fin) +
      (b.ekon ? ' · Ekon ' + esc(b.ekon) : '') + ' · ' + esc(b.tipo || 'sin tipo') + ' · ' + b.pantallas.length + ' pantallas en ' + tiendas + ' tiendas · se guarda en <b>' + esc(D.nombreMes(D.mesDe(b.inicio))) + '</b></p>';
    (b.avisos || []).forEach((a) => { html += '<div class="aviso warn">' + esc(a) + '</div>'; });
    if (b.tipo && !D.norm(b.tipo).includes('PROVEEDOR')) html += '<div class="aviso warn">Esta campaña es de tipo "' + esc(b.tipo) + '". Solo las de proveedor llevan testigos.</div>';
    if (existe) html += '<div class="aviso err">Ya existe una campaña con este nombre y estas fechas. Si la vuelves a dar de alta, se usarán las mismas carpetas.</div>';
    if (sinCat) html += '<div class="aviso warn">' + sinCat + ' pantalla(s) tienen un soporte que no reconozco. Elige su base de la plantilla en la columna "Base".</div>';
    html += '<div class="aviso info">Revisa esta lista contra "Ver detalle" de SIGNAM. Puedes quitar pantallas o agregar las que falten.</div>';
    html += '<table class="t"><thead><tr><th>Tienda</th><th>Nombre</th><th>Soporte</th><th>Pantalla (si se repite)</th><th>Base</th><th></th></tr></thead><tbody>' +
      b.pantallas.map((p, i) => '<tr class="' + (p.manual ? 'manual' : '') + '"><td>' + esc(p.tienda) + '</td><td>' + esc(p.nombreTienda) + '</td><td>' + esc(p.soporte) +
        '<div class="small muted">' + esc(p.plataforma) + '</div></td>' +
        '<td><input type="text" data-et="' + i + '" value="' + esc(p.etiqueta) + '" placeholder="—"></td>' +
        '<td><select data-cat="' + i + '"><option value="">Elegir…</option>' + Object.entries(D.CATEGORIAS).map(([k, t]) => '<option value="' + k + '"' + (p.categoria === k ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></td>' +
        '<td><button class="btn mini peligro" data-act="b-quitar" data-i="' + i + '">Quitar</button></td></tr>').join('') +
      '</tbody></table>';
    html += '<div style="margin-top:16px">' + renderAgregarForm('b') + '</div>';
    html += '<div class="row" style="margin-top:18px"><button class="btn prim" data-act="crear"' + (sinCat || !b.pantallas.length ? ' disabled' : '') + '>Crear carpetas y dar de alta (' + b.pantallas.length + ' pantallas)</button>' +
      '<button class="btn" data-act="b-cancelar">Cancelar</button></div><div id="prog-nueva" class="progreso"></div></div>';
  }
  $app.innerHTML = html;
}

function renderAgregarForm(modo, cId) {
  const cat = st.catalogo;
  if (!cat) {
    return '<div class="card" style="background:#fbfbfd"><h3>Agregar pantalla</h3><div class="row">' +
      '<input type="text" id="ag-tienda" placeholder="No. tienda" size="6"><input type="text" id="ag-nombre" placeholder="Nombre (ej. L POLANCO)">' +
      '<input type="text" id="ag-soporte" placeholder="Soporte (ej. VIDEO WALL CRIUS)"><input type="text" id="ag-plat" placeholder="Nombre en plataforma (opcional)">' +
      '<button class="btn" data-act="agregar" data-modo="' + modo + '"' + (cId ? ' data-c="' + cId + '"' : '') + '>Agregar</button></div>' +
      '<p class="small muted">Sube el catálogo Admira en Configuración para elegir de una lista.</p></div>';
  }
  const tiendas = [...new Map(cat.map((x) => [x.tienda, x.nombreTienda])).entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
  return '<div class="card" style="background:#fbfbfd"><h3>Agregar pantalla del catálogo</h3><div class="row">' +
    '<select id="ag-tienda-sel" data-act="ag-tienda"><option value="">Tienda…</option>' + tiendas.map(([t, n]) => '<option value="' + esc(t) + '">' + esc(t + ' · ' + n) + '</option>').join('') + '</select>' +
    '<select id="ag-pant-sel"><option value="">Primero elige la tienda</option></select>' +
    '<button class="btn" data-act="agregar" data-modo="' + modo + '"' + (cId ? ' data-c="' + cId + '"' : '') + '>Agregar</button></div></div>';
}

function opcionesPantallasCatalogo(tienda) {
  return (st.catalogo || []).map((x, i) => [x, i]).filter(([x]) => x.tienda === tienda)
    .map(([x, i]) => '<option value="' + i + '">' + esc(x.soporte + (x.plataforma ? ' — ' + x.plataforma : '') + (x.resolucion ? ' (' + x.resolucion + ')' : '')) + '</option>').join('');
}

function leerAgregar() {
  if (st.catalogo) {
    const i = document.getElementById('ag-pant-sel').value;
    if (i === '') throw new Error('Elige la tienda y la pantalla.');
    const x = st.catalogo[Number(i)];
    return { tienda: x.tienda, nombreTienda: x.nombreTienda, soporte: x.soporte, circuito: x.circuito, modelo: x.modelo, resolucion: x.resolucion, plataforma: x.plataforma, manual: true };
  }
  const t = document.getElementById('ag-tienda').value.trim();
  const n = document.getElementById('ag-nombre').value.trim();
  const s = D.norm(document.getElementById('ag-soporte').value);
  if (!t || !n || !s) throw new Error('Llena número de tienda, nombre y soporte.');
  return { tienda: String(Number(t)) === 'NaN' ? t : String(Number(t)), nombreTienda: n.toUpperCase(), soporte: s, circuito: '', plataforma: document.getElementById('ag-plat').value.trim(), manual: true };
}

async function crearCampana() {
  return ocupado(async () => {
    requiereAdmin();
    const b = st.borrador;
    const sset = st.data.settings;
    const prog = document.getElementById('prog-nueva');
    const log = [];
    const msg = (t) => { log.push(t); if (prog) prog.textContent = log.slice(-6).join('\n'); };
    const mes = D.mesDe(b.inicio);
    if (!mes) throw new Error('La campaña no tiene fecha de inicio.');
    sset.meses = sset.meses || {};
    if (!sset.meses[mes]) {
      msg('Carpeta del mes ' + D.nombreMes(mes) + '…');
      sset.meses[mes] = (await drive.findOrCreateFolder(D.nombreMes(mes), sset.rootFolderId)).id;
    }
    msg('Carpeta de la campaña…');
    const cf = await drive.findOrCreateFolder(D.nombreCarpetaCampana(b), sset.meses[mes]);
    const c = {
      id: S.uid(), ekon: b.ekon, nombre: b.nombre, tipo: b.tipo, inicio: b.inicio, fin: b.fin, mes,
      folderId: cf.id, tiendas: {}, pantallas: [], shots: {}, sueltas: [], creada: new Date().toISOString(),
    };
    const tiendas = [...new Map(b.pantallas.map((p) => [p.tienda, p])).values()];
    let i = 0;
    for (const t of tiendas) {
      i++;
      msg('Tienda ' + i + ' de ' + tiendas.length + ': ' + t.nombreTienda);
      c.tiendas[t.tienda] = (await drive.findOrCreateFolder(D.nombreCarpetaTienda(t), cf.id)).id;
    }
    i = 0;
    for (const p of b.pantallas) {
      i++;
      msg('Pantalla ' + i + ' de ' + b.pantallas.length + ': ' + p.nombreTienda + ' · ' + D.nombreCarpetaPantalla(p));
      const pf = await drive.findOrCreateFolder(D.nombreCarpetaPantalla(p), c.tiendas[p.tienda]);
      c.pantallas.push(Object.assign({}, p, { id: S.uid(), folderId: pf.id, fotos: [], aprobada: null, estadoManual: null }));
    }
    st.data.campanas.push(c);
    S.registrar(st.data, { tipo: 'campana_creada', campana: c.id, detalle: c.pantallas.length + ' pantallas en ' + tiendas.length + ' tiendas' });
    await guardar();
    st.borrador = null;
    toast('Listo: carpetas creadas para ' + c.nombre + '.');
    location.hash = L + '/c/' + c.id;
  });
}

async function agregarPantallaACampana(c, nueva) {
  return ocupado(async () => {
    requiereAdmin();
    if (!c.tiendas[nueva.tienda]) {
      c.tiendas[nueva.tienda] = (await drive.findOrCreateFolder(D.nombreCarpetaTienda(nueva), c.folderId)).id;
    }
    const p = Object.assign({}, nueva, { id: S.uid(), categoria: D.categoriaDe(nueva.soporte, nueva.circuito) || 'videowall', etiqueta: '', fotos: [], aprobada: null, estadoManual: null });
    const antes = new Map(c.pantallas.map((x) => [x.id, D.nombreCarpetaPantalla(x)]));
    c.pantallas.push(p);
    D.recalcularEtiquetas(c.pantallas);
    for (const x of c.pantallas) {
      if (x.id !== p.id && antes.get(x.id) !== D.nombreCarpetaPantalla(x)) {
        await drive.renameFile(x.folderId, D.nombreCarpetaPantalla(x));
      }
    }
    p.folderId = (await drive.findOrCreateFolder(D.nombreCarpetaPantalla(p), c.tiendas[p.tienda])).id;
    S.registrar(st.data, { tipo: 'pantalla_agregada', campana: c.id, pantalla: p.id, detalle: p.nombreTienda + ' · ' + S.etiquetaPantalla(p) });
    await guardar();
    cerrarModal();
    toast('Pantalla agregada.');
  }, true);
}

// ------------------------------------------------------------- configuración
function renderConfig() {
  if (!st.admin) {
    $app.innerHTML = '<div class="card"><div class="sec-k">// testigos liverpool</div><h1>Configuración</h1><p>Inicia sesión como ' + esc(CONFIG.ADMIN_EMAIL) + ' para configurar.</p><button class="btn prim" data-act="entrar">Iniciar sesión con Google</button></div>';
    return;
  }
  const sset = (st.data && st.data.settings) || {};
  const paso = (n, ok, titulo, cuerpo) => '<div class="card"><div class="pasos"><div class="paso"><div class="num ' + (ok ? 'ok' : '') + '">' + (ok ? '✓' : n) + '</div><div style="flex:1"><h2>' + titulo + '</h2>' + cuerpo + '</div></div></div></div>';
  let html = '<div class="sec-k">// testigos liverpool</div><h1>Configuración</h1><p class="sub">Se hace una sola vez. Todo queda en tu Drive (' + esc(st.email) + ').</p>';
  html += paso(1, !!sset.rootFolderId, 'Carpetas del sistema',
    sset.rootFolderId
      ? '<p>Carpeta para operadores: <a target="_blank" rel="noopener" href="' + drive.folderUrl(sset.rootFolderId) + '">' + esc(CONFIG.ROOT_FOLDER_NAME) + '</a> (cualquiera con el link puede subir fotos).<br>' +
        'Carpeta privada del sistema: <a target="_blank" rel="noopener" href="' + drive.folderUrl(sset.systemFolderId) + '">' + esc(CONFIG.SYSTEM_FOLDER_NAME) + '</a>.</p>' +
        '<p>ID del archivo de datos (cópialo en <span class="mono">js/config.js</span> → <span class="mono">DATA_FILE_ID</span> para que el panel se vea sin iniciar sesión):</p>' +
        '<p class="mono" style="background:#f3f4f6;padding:8px 10px;border-radius:8px">' + esc(st.dataFileId) + '</p>' +
        (CONFIG.DATA_FILE_ID === st.dataFileId ? '<div class="aviso ok">js/config.js ya tiene este ID.</div>' : '<div class="aviso warn">Aún no está en js/config.js.</div>')
      : '<p>Crea "' + esc(CONFIG.ROOT_FOLDER_NAME) + '" (donde los operadores suben fotos, editable con el link) y "' + esc(CONFIG.SYSTEM_FOLDER_NAME) + '" (privada, con los datos del panel, la plantilla y el catálogo).</p>' +
        '<button class="btn prim" data-act="setup">Crear carpetas</button><div id="prog-setup" class="progreso"></div>');
  if (sset.rootFolderId) {
    html += paso(2, !!sset.templateId, 'Plantilla de la presentación',
      (sset.templateId ? '<p>Cargada: <b>' + esc(sset.templateName) + '</b> el ' + fechaHora(sset.templateFecha) + '.</p>' : '<p>Sube tu "Plantilla Presentación de Testigos" (.pptx). Necesita la portada y las bases Videowall, Megamupi Digital, Banner Digital, Espectacular In-Store y Espectacular Out-Store.</p>') +
      '<input type="file" accept=".pptx" data-act="plantilla"><div id="prog-plantilla" class="progreso"></div>');
    html += paso(3, !!sset.catalogId, 'Catálogo Admira',
      (sset.catalogId ? '<p>Cargado: <b>' + sset.catalogCount + ' pantallas</b> el ' + fechaHora(sset.catalogFecha) + '. Súbelo de nuevo cuando cambie.</p>' : '<p>Sube el catálogo que exportas de SIGNAM (Catálogo Admira → Exportar catálogo). Sirve para agregar pantallas a mano.</p>') +
      '<input type="file" accept=".xlsx" data-act="catalogo"><div id="prog-catalogo" class="progreso"></div>');
  }
  $app.innerHTML = html;
}

async function configurar() {
  return ocupado(async () => {
    requiereAdmin();
    const prog = document.getElementById('prog-setup');
    const msg = (t) => { if (prog) prog.textContent = t; };
    msg('Creando "' + CONFIG.ROOT_FOLDER_NAME + '"…');
    const root = await drive.findOrCreateFolder(CONFIG.ROOT_FOLDER_NAME, null);
    await drive.shareAnyone(root.id, 'writer');
    msg('Creando "' + CONFIG.SYSTEM_FOLDER_NAME + '"…');
    const sys = await drive.findOrCreateFolder(CONFIG.SYSTEM_FOLDER_NAME, null);
    msg('Creando el archivo de datos…');
    let f = await drive.findByName(CONFIG.DATA_FILE_NAME, sys.id);
    if (f) {
      st.dataFileId = f.id;
      st.data = await drive.downloadJson(f.id);
    } else {
      st.data = S.nuevoData();
      f = await drive.createJson(CONFIG.DATA_FILE_NAME, sys.id, st.data);
      st.dataFileId = f.id;
    }
    await drive.shareAnyone(f.id, 'reader');
    st.data.settings = Object.assign(st.data.settings || {}, { rootFolderId: root.id, systemFolderId: sys.id });
    await guardar();
    toast('Carpetas listas.');
  }, true);
}

async function subirPlantilla(file) {
  return ocupado(async () => {
    requiereAdmin();
    const prog = document.getElementById('prog-plantilla');
    if (prog) prog.textContent = 'Revisando la plantilla…';
    const buf = await file.arrayBuffer();
    const tpl = await analizarPlantilla(buf);
    if (tpl.faltan.length) throw new Error('A la plantilla le faltan las bases: ' + tpl.faltan.map((k) => D.CATEGORIAS[k]).join(', ') + '. Cada base debe decir "CAMPAÑA", "TIENDA NO." y el nombre de la categoría.');
    const sset = st.data.settings;
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
    if (prog) prog.textContent = 'Subiendo a Drive…';
    if (sset.templateId) await drive.updateFileContent(sset.templateId, blob);
    else sset.templateId = (await drive.uploadFile(CONFIG.TEMPLATE_FILE_NAME, sset.systemFolderId, blob, blob.type)).id;
    sset.templateName = file.name; sset.templateFecha = new Date().toISOString();
    S.registrar(st.data, { tipo: 'plantilla', detalle: file.name });
    await guardar();
    toast('Plantilla guardada.');
  }, true);
}

async function subirCatalogo(file) {
  return ocupado(async () => {
    requiereAdmin();
    const prog = document.getElementById('prog-catalogo');
    if (prog) prog.textContent = 'Leyendo el catálogo…';
    const filas = D.parseCatalogo(await readXlsx(await file.arrayBuffer()));
    const sset = st.data.settings;
    if (prog) prog.textContent = 'Guardando ' + filas.length + ' pantallas…';
    if (sset.catalogId) await drive.updateJson(sset.catalogId, filas);
    else sset.catalogId = (await drive.createJson(CONFIG.CATALOG_FILE_NAME, sset.systemFolderId, filas)).id;
    sset.catalogCount = filas.length; sset.catalogFecha = new Date().toISOString();
    st.catalogo = filas;
    S.registrar(st.data, { tipo: 'catalogo', detalle: filas.length + ' pantallas' });
    await guardar();
    toast('Catálogo guardado: ' + filas.length + ' pantallas.');
  }, true);
}

// ------------------------------------------------------------- registro
const TIPOS = {
  foto_nueva: 'Foto nueva', foto_eliminada: 'Foto eliminada en Drive', foto_restaurada: 'Foto restaurada', aprobada_eliminada: 'Se borró la foto aprobada',
  aprobada: 'Foto aprobada', desaprobada: 'Aprobación quitada', estado: 'Estado marcado', shot: 'Shot registrado', shot_quitado: 'Shot deshecho',
  campana_creada: 'Campaña dada de alta', pantalla_agregada: 'Pantalla agregada', pantalla_quitada: 'Pantalla quitada', movida: 'Foto movida a su carpeta',
  ppt: 'PPT generado', plantilla: 'Plantilla actualizada', catalogo: 'Catálogo actualizado',
};

function renderRegistro() {
  const sel = st.filtroRegistro || '';
  const ev = st.data.registro.filter((e) => !sel || e.campana === sel).slice(0, 600);
  let html = '<div class="row"><div><div class="sec-k">// testigos liverpool</div><h1>Registro</h1><p class="sub">Todo lo que ha pasado: fotos que llegan o desaparecen de Drive, aprobaciones y shots.</p></div><div class="spacer"></div>' +
    '<select data-act="filtro-registro"><option value="">Todas las campañas</option>' + st.data.campanas.map((c) => '<option value="' + c.id + '"' + (c.id === sel ? ' selected' : '') + '>' + esc(c.nombre) + '</option>').join('') + '</select></div>';
  if (!ev.length) html += '<div class="card vacio">Sin movimientos todavía.</div>';
  else {
    html += '<div class="card"><table class="t registro"><thead><tr><th>Fecha</th><th>Qué pasó</th><th>Campaña</th><th>Pantalla</th><th>Detalle</th></tr></thead><tbody>' +
      ev.map((e) => {
        const c = e.campana ? campana(e.campana) : null;
        const p = c && e.pantalla ? pantalla(c, e.pantalla) : null;
        return '<tr><td class="small">' + fechaHora(e.fecha) + '</td><td>' + esc(TIPOS[e.tipo] || e.tipo) + '</td><td>' + esc(c ? c.nombre : '') + '</td><td>' +
          esc(p ? p.nombreTienda + ' · ' + S.etiquetaPantalla(p) : '') + '</td><td class="small">' +
          (e.archivoId ? '<a target="_blank" rel="noopener" href="' + drive.fileUrl(e.archivoId) + '">' + esc(e.archivo || 'archivo') + '</a> ' : esc(e.archivo || '')) + esc(e.detalle || '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  $app.innerHTML = html;
}

// ------------------------------------------------------------- modal
function abrirModal(html) {
  const m = document.getElementById('modal');
  m.innerHTML = '<div class="caja">' + html + '</div>';
  m.hidden = false;
}
function cerrarModal() { const m = document.getElementById('modal'); m.hidden = true; m.innerHTML = ''; }

function verFoto(c, p, fId, sueltaId) {
  const id = fId || sueltaId;
  const f = p ? (p.fotos || []).find((x) => x.id === id) : (c.sueltas || []).find((x) => x.id === id);
  const ap = p && p.aprobada && p.aprobada.id === id;
  abrirModal('<img src="' + drive.thumbUrl(id, 1600) + '" alt="">' +
    '<div class="row"><div><b>' + esc(f ? nombreFoto(f) : '') + '</b><div class="small muted">' + (p ? esc(p.nombreTienda + ' · ' + S.etiquetaPantalla(p)) + ' · ' : '') + (f ? fechaHora(f.createdTime) : '') + '</div></div><div class="spacer"></div>' +
    '<a class="btn" target="_blank" rel="noopener" href="' + drive.fileUrl(id) + '">Abrir en Drive</a>' +
    (st.admin && p && !ap ? '<button class="btn prim" data-act="aprobar" data-c="' + c.id + '" data-p="' + p.id + '" data-f="' + esc(id) + '">Aprobar esta</button>' : '') +
    '<button class="btn" data-act="cerrar">Cerrar</button></div>');
}

// ------------------------------------------------------------- eventos
async function onClick(ev) {
  const el = ev.target.closest('[data-act]');
  if (ev.target.id === 'modal') { cerrarModal(); return; }
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'menu-abrir') { abrirMenu(true); return; }
  if (act === 'menu-cerrar') { abrirMenu(false); return; }
  if (act === 'menu-ir') { abrirMenu(false); return; }
  if (['mes', 'filtro-registro', 'ag-tienda', 'buscar', 'desglose', 'plantilla', 'catalogo'].includes(act)) return;
  const c = el.dataset.c ? campana(el.dataset.c) : null;
  const p = c && el.dataset.p ? pantalla(c, el.dataset.p) : null;
  try {
    switch (act) {
      case 'entrar':
        await auth.signIn();
        await despuesDeEntrar();
        render();
        break;
      case 'salir':
        auth.signOut(); st.admin = false; st.email = null; st.catalogo = null;
        st.data = null;
        if (st.dataFileId && CONFIG.API_KEY) await cargarPublico();
        location.hash = '#/'; render();
        break;
      case 'abrir': location.hash = L + '/c/' + el.dataset.c; break;
      case 'cerrar': cerrarModal(); break;
      case 'filtro': st.filtroEstado = el.dataset.e || null; render(); break;
      case 'sync': await sincronizar(c); break;
      case 'sync-todas':
        await ocupado(async () => {
          requiereAdmin();
          const activas = st.data.campanas.filter((x) => x.mes === st.mes && S.campanaActiva(x));
          let n = 0, nuevas = 0;
          for (const x of activas) { n++; toast('Sincronizando ' + n + ' de ' + activas.length + ': ' + x.nombre); nuevas += (await S.sincronizarCampana(st.data, x)).nuevas; }
          await guardar();
          toast('Listo: ' + nuevas + ' foto(s) nueva(s) en ' + activas.length + ' campaña(s).');
        }, true);
        break;
      case 'ppt': await generarPptCampana(c); break;
      case 'excel-camp': await exportarExcel([c], 'Seguimiento_' + c.nombre.replace(/[^\wÁÉÍÓÚÑáéíóúñ-]+/g, '_') + '.xlsx'); break;
      case 'excel-mes': await exportarExcel(st.data.campanas.filter((x) => x.mes === st.mes), 'Seguimiento_de_testigos_' + D.nombreMes(st.mes).replace(/\s+/g, '_') + '.xlsx'); break;
      case 'ver': verFoto(c, p, el.dataset.f, el.dataset.suelta); break;
      case 'aprobar':
        requiereAdmin();
        {
          const f = p.fotos.find((x) => x.id === el.dataset.f);
          p.aprobada = { id: f.id, name: f.name, createdTime: f.createdTime, fecha: new Date().toISOString() };
          p.estadoManual = null;
          S.registrar(st.data, { tipo: 'aprobada', campana: c.id, pantalla: p.id, archivo: f.name, archivoId: f.id });
          cerrarModal(); render(); await guardar();
        }
        break;
      case 'desaprobar':
        requiereAdmin();
        S.registrar(st.data, { tipo: 'desaprobada', campana: c.id, pantalla: p.id, archivo: p.aprobada && p.aprobada.name, archivoId: p.aprobada && p.aprobada.id });
        p.aprobada = null; render(); await guardar();
        break;
      case 'manual':
        requiereAdmin();
        if (el.dataset.t) {
          if (p.aprobada && !confirm('Esta pantalla tiene una foto aprobada. ¿Quitar la aprobación y marcarla "' + S.ESTADOS[el.dataset.t].label + '"?')) return;
          p.aprobada = null;
          p.estadoManual = { tipo: el.dataset.t, fecha: new Date().toISOString() };
        } else p.estadoManual = null;
        S.registrar(st.data, { tipo: 'estado', campana: c.id, pantalla: p.id, detalle: el.dataset.t ? S.ESTADOS[el.dataset.t].label : 'marca quitada' });
        render(); await guardar();
        break;
      case 'shot':
        requiereAdmin();
        {
          const s = S.stats(c);
          const k = el.dataset.k;
          if (!s.listo[k] && !confirm('Aún no llegas a ' + S.SHOTS[k].regla + ' (vas en ' + pctTxt(s.pct) + '). ¿Registrar el envío de todos modos?')) return;
          c.shots = c.shots || {};
          c.shots[k] = { fecha: hoyISO(), pct: s.pct };
          S.registrar(st.data, { tipo: 'shot', campana: c.id, detalle: S.SHOTS[k].label + ' con ' + pctTxt(s.pct) });
          render(); await guardar();
        }
        break;
      case 'shot-quitar':
        requiereAdmin();
        delete c.shots[el.dataset.k];
        S.registrar(st.data, { tipo: 'shot_quitado', campana: c.id, detalle: S.SHOTS[el.dataset.k].label });
        render(); await guardar();
        break;
      case 'quitar-pantalla':
        requiereAdmin();
        if (!confirm('¿Dejar de darle seguimiento a ' + p.nombreTienda + ' · ' + S.etiquetaPantalla(p) + '? Su carpeta y fotos se quedan en Drive.')) return;
        c.pantallas = c.pantallas.filter((x) => x.id !== p.id);
        S.registrar(st.data, { tipo: 'pantalla_quitada', campana: c.id, detalle: p.nombreTienda + ' · ' + S.etiquetaPantalla(p) });
        render(); await guardar();
        break;
      case 'agregar-pantalla':
        requiereAdmin();
        await cargarCatalogo();
        abrirModal('<h2>Agregar pantalla a ' + esc(c.nombre) + '</h2>' + renderAgregarForm('c', c.id) + '<button class="btn" data-act="cerrar">Cancelar</button>');
        break;
      case 'agregar': {
        const nueva = leerAgregar();
        if (el.dataset.modo === 'b') {
          st.borrador.pantallas.push(Object.assign(nueva, { categoria: D.categoriaDe(nueva.soporte, nueva.circuito), etiqueta: '' }));
          D.recalcularEtiquetas(st.borrador.pantallas);
          D.ordenarPantallas(st.borrador.pantallas);
          render();
        } else {
          await agregarPantallaACampana(campana(el.dataset.c), nueva);
        }
        break;
      }
      case 'mover': {
        requiereAdmin();
        const sel = document.querySelector('select[data-mover="' + CSS.escape(el.dataset.f) + '"]');
        const destino = sel && sel.value ? pantalla(c, sel.value) : null;
        if (!destino) throw new Error('Elige a qué pantalla mover la foto.');
        const f = c.sueltas.find((x) => x.id === el.dataset.f);
        await ocupado(async () => {
          try {
            await drive.moveFile(f.id, destino.folderId, f.carpeta);
          } catch (e) {
            if (e.status === 403) throw new Error('Google Drive no permite mover esta foto porque la subió otra persona. Ábrela en Drive y arrástrala a su carpeta, o pide al operador que la suba ahí.');
            throw e;
          }
          S.registrar(st.data, { tipo: 'movida', campana: c.id, pantalla: destino.id, archivo: f.name, archivoId: f.id });
          await S.sincronizarCampana(st.data, c);
          await guardar();
          toast('Foto movida.');
        }, true);
        break;
      }
      case 'b-quitar':
        st.borrador.pantallas.splice(Number(el.dataset.i), 1);
        D.recalcularEtiquetas(st.borrador.pantallas);
        render();
        break;
      case 'b-cancelar': st.borrador = null; render(); break;
      case 'elegir-campana': {
        const o = st.borrador.opciones[Number(el.dataset.i)];
        st.borrador = Object.assign({}, o, { pantallas: D.construirPantallas(o.filas), avisos: st.borrador.avisos });
        render();
        break;
      }
      case 'crear': await crearCampana(); break;
      case 'setup': await configurar(); break;
      default: break;
    }
  } catch (e) { fallo(e); }
}

async function onChange(ev) {
  const el = ev.target;
  try {
    if (el.dataset.act === 'mes') { st.mes = el.value; render(); return; }
    if (el.dataset.act === 'filtro-registro') { st.filtroRegistro = el.value; render(); return; }
    if (el.dataset.act === 'ag-tienda') { document.getElementById('ag-pant-sel').innerHTML = '<option value="">Pantalla…</option>' + opcionesPantallasCatalogo(el.value); return; }
    if (el.dataset.cat !== undefined && st.borrador) { st.borrador.pantallas[Number(el.dataset.cat)].categoria = el.value || null; render(); return; }
    if (el.dataset.et !== undefined && st.borrador) {
      const p = st.borrador.pantallas[Number(el.dataset.et)];
      p.etiqueta = el.value.trim(); p.etiquetaManual = true; return;
    }
    if (el.dataset.act === 'desglose' && el.files[0]) {
      const file = el.files[0];
      await ocupado(async () => {
        const { campanas, avisos } = D.parseDesglose(await readXlsx(await file.arrayBuffer()));
        await cargarCatalogo().catch(() => null);
        if (campanas.length > 1) st.borrador = { opciones: campanas, avisos };
        else st.borrador = Object.assign({}, campanas[0], { pantallas: D.construirPantallas(campanas[0].filas), avisos });
      }, true);
      return;
    }
    if (el.dataset.act === 'plantilla' && el.files[0]) { await subirPlantilla(el.files[0]); return; }
    if (el.dataset.act === 'catalogo' && el.files[0]) { await subirCatalogo(el.files[0]); return; }
  } catch (e) { fallo(e); }
}

function onInput(ev) {
  const el = ev.target;
  if (el.dataset.act === 'buscar') {
    st.busqueda = el.value;
    const pos = el.selectionStart;
    render();
    const nuevo = document.querySelector('input[data-act="buscar"]');
    if (nuevo) { nuevo.focus(); nuevo.setSelectionRange(pos, pos); }
  }
}

init();
