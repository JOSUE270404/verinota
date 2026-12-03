// main.js — Router, interfaz y eventos de VeriNota.
// Regla de seguridad: el texto del usuario se pinta SOLO con textContent / createElement.

import { crearClienteIA } from './ai-client.js';
import { validarEntrada, contarPalabras, vocabularioSuficiente, MENSAJES, MIN_PALABRAS_COMPLETO, MAX_CARACTERES } from './input-check.js';
import { analizarIndicadores } from './indicators.js';
import { decidir, generarExplicacion, CATEGORIAS } from './decision.js';
import * as historial from './history.js';
import { iniciarTema } from './theme.js';
import { EJEMPLOS } from './ejemplos.js';

const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const SVG_NS = 'http://www.w3.org/2000/svg';
const fmt = new Intl.NumberFormat('es-MX');
const fmtFecha = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

const UI_CATEGORIA = {
  falsa: { icono: 'i-falsa', clase: 'cat-falsa' },
  confiable: { icono: 'i-confiable', clase: 'cat-confiable' },
  verificar: { icono: 'i-verificar', clase: 'cat-verificar' },
};
const RUTAS = { inicio: 'Inicio', analizar: 'Analizar', historial: 'Historial', acerca: 'Acerca de' };

// ---------- Utilidades de DOM ----------
function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k === 'style') Object.assign(n.style, v);
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos.flat()) {
    if (h == null || h === false) continue;
    n.append(h instanceof Node ? h : document.createTextNode(String(h)));
  }
  return n;
}

function icono(nombre, clase = 'icono') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', clase);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#${nombre}`);
  svg.append(use);
  return svg;
}

let temporizadorAviso = null;
function avisoFlotante(texto) {
  const a = $('#aviso-flotante');
  a.textContent = texto;
  a.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { a.hidden = true; }, 2500);
}

// ---------- Estado ----------
const estado = {
  procesando: false,
  ultimoTexto: null,     // último texto analizado (para no repetir)
  resultadoActual: null,
  enfocarResultado: false,
};

// ---------- Cliente de IA ----------
const ia = crearClienteIA({ onEstado: alCambiarEstadoModelo });
window.__verinota = { ia }; // útil para depurar y medir desde la consola

function alCambiarEstadoModelo(nuevo, extra) {
  const textos = {
    cargando: 'Cargando modelo…',
    listo: `Modelo listo${extra?.backend ? ` (${extra.backend})` : ''}`,
    error: 'No se pudo cargar el modelo',
  };
  for (const p of $$('.estado-modelo')) {
    p.dataset.estado = nuevo;
    $('.estado-texto', p).textContent = textos[nuevo] || nuevo;
  }
  $('#btn-reintentar').hidden = nuevo !== 'error';
  if (nuevo === 'error') {
    mostrarMensaje('No se pudo cargar el modelo. Revisa tu conexión a internet y presiona "Reintentar".');
  } else if (nuevo === 'listo') {
    ocultarMensajeSiEsDeModelo();
    pintarMetricas(extra);
  }
  actualizarBoton();
}

function actualizarBoton() {
  const b = $('#btn-analizar');
  const etiqueta = $('.etiqueta-boton', b);
  if (ia.estado === 'cargando' || ia.estado === 'inactivo') {
    b.disabled = true; etiqueta.textContent = 'Cargando modelo…';
  } else if (ia.estado === 'error') {
    b.disabled = true; etiqueta.textContent = 'Modelo no disponible';
  } else if (estado.procesando) {
    b.disabled = true; etiqueta.textContent = 'Analizando…';
  } else {
    b.disabled = false; etiqueta.textContent = 'Analizar';
  }
  b.setAttribute('aria-busy', String(estado.procesando || ia.estado === 'cargando'));
}

// ---------- Router ----------
function rutaActual() {
  const r = location.hash.replace(/^#/, '');
  return Object.hasOwn(RUTAS, r) ? r : 'inicio';
}

function navegar({ inicial = false } = {}) {
  const ruta = rutaActual();
  for (const v of $$('.vista')) v.hidden = v.dataset.vista !== ruta;
  for (const a of $$('.menu-nav a')) {
    if (a.dataset.ruta === ruta) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.title = ruta === 'inicio' ? 'VeriNota · Analizador inteligente de noticias' : `${RUTAS[ruta]} · VeriNota`;
  if (ruta === 'historial') pintarHistorial();
  if (inicial) return;
  window.scrollTo(0, 0);
  if (ruta === 'analizar' && estado.enfocarResultado) {
    estado.enfocarResultado = false;
    $('#resultado').focus();
    $('#resultado').scrollIntoView({ block: 'start' });
  } else {
    $(`.vista[data-vista="${ruta}"] h1`)?.focus({ preventScroll: true });
  }
}

// ---------- Formulario ----------
const campoTitulo = $('#titulo');
const campoTexto = $('#texto');

function textoCompleto() {
  const titulo = campoTitulo.value.trim();
  const cuerpo = campoTexto.value.trim();
  return titulo && cuerpo ? `${titulo}. ${cuerpo}` : titulo || cuerpo;
}

function actualizarContador() {
  const n = contarPalabras(textoCompleto());
  const chars = campoTexto.value.length;
  $('#cuenta-palabras').textContent = `${fmt.format(n)} ${n === 1 ? 'palabra' : 'palabras'}`;
  $('#cuenta-caracteres').textContent = `${fmt.format(chars)} / ${fmt.format(MAX_CARACTERES)} caracteres`;
  const barra = $('.progreso-barra');
  barra.style.width = `${Math.min(100, (n / MIN_PALABRAS_COMPLETO) * 100)}%`;
  barra.classList.toggle('completo', n >= MIN_PALABRAS_COMPLETO);
}

function mostrarMensaje(texto, tipo = 'error') {
  const m = $('#mensaje-entrada');
  m.textContent = texto;
  m.classList.toggle('mensaje-info', tipo === 'info');
  m.dataset.origen = tipo === 'modelo' ? 'modelo' : '';
  m.hidden = false;
}

function ocultarMensaje() {
  $('#mensaje-entrada').hidden = true;
}

function ocultarMensajeSiEsDeModelo() {
  const m = $('#mensaje-entrada');
  if (m.textContent.startsWith('No se pudo cargar el modelo')) m.hidden = true;
}

async function analizar() {
  if (estado.procesando || ia.estado !== 'listo') return;
  const texto = textoCompleto();
  const v = validarEntrada(texto);
  if (!v.ok) {
    mostrarMensaje(v.mensaje);
    campoTexto.focus();
    return;
  }
  if (texto === estado.ultimoTexto && !$('#resultado').hidden) {
    mostrarMensaje('Este texto ya fue analizado: el resultado está abajo.', 'info');
    $('#resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  ocultarMensaje();
  estado.procesando = true;
  actualizarBoton();
  const t0 = performance.now();
  try {
    const r = await ia.analizar(texto);
    if (!vocabularioSuficiente(r.oov)) {
      $('#resultado').hidden = true;
      estado.ultimoTexto = null;
      mostrarMensaje(MENSAJES.vocabulario);
      return;
    }
    const { indicadores, riesgo } = analizarIndicadores(texto);
    const d = decidir({ p: r.p, riesgo, palabras: v.palabras });
    const avisos = v.avisos.map((a) => a.mensaje);
    if (r.truncado && !v.avisos.some((a) => a.codigo === 'extenso')) avisos.push(MENSAJES.truncado(r.maxLen));

    const resultado = {
      id: (crypto.randomUUID?.() || String(Date.now())),
      fecha: new Date().toISOString(),
      titulo: campoTitulo.value.trim(),
      cuerpo: campoTexto.value.trim(),
      texto,
      palabras: v.palabras,
      p: r.p,
      riesgo,
      score: d.score,
      categoria: d.categoria,
      confianza: d.confianza,
      incompleto: d.incompleto,
      influyentes: r.influyentes,
      indicadores,
      explicacion: generarExplicacion({ p: r.p, influyentes: r.influyentes, indicadores, incompleto: d.incompleto }),
      avisos,
      desdeCache: r.desdeCache,
      tiempos: { ...r.tiempos, total: Math.round((performance.now() - t0) * 10) / 10 },
      backend: r.backend,
    };
    estado.ultimoTexto = texto;
    mostrarResultado(resultado);
    historial.agregar(resultado);
    $('#resultado').focus({ preventScroll: true });
    $('#resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error('[VeriNota] Error al analizar:', err);
    mostrarMensaje(`Ocurrió un error al analizar: ${err.message}`);
  } finally {
    estado.procesando = false;
    actualizarBoton();
  }
}

function limpiar() {
  campoTitulo.value = '';
  campoTexto.value = '';
  estado.ultimoTexto = null;
  $('#resultado').hidden = true;
  ocultarMensaje();
  actualizarContador();
  campoTexto.focus();
}

function pegarEjemplo(clave) {
  const e = EJEMPLOS[clave];
  if (!e) return;
  campoTitulo.value = e.titulo;
  campoTexto.value = e.texto;
  $('.menu-ejemplos').open = false;
  ocultarMensaje();
  actualizarContador();
  campoTexto.focus();
}

// ---------- Resultado ----------
function mostrarResultado(r, { origen = 'analisis' } = {}) {
  estado.resultadoActual = r;
  const cat = CATEGORIAS[r.categoria];
  const ui = UI_CATEGORIA[r.categoria];
  const seccion = $('#resultado');
  seccion.classList.remove('cat-falsa', 'cat-confiable', 'cat-verificar');
  seccion.classList.add(ui.clase);

  $('#res-icono').setAttribute('href', `#${ui.icono}`);
  $('#res-categoria').textContent = cat.etiqueta;
  $('#res-confianza').textContent = `Confianza ${r.confianza}`;
  const chipCache = $('#res-cache');
  chipCache.hidden = !(r.desdeCache || origen === 'historial');
  chipCache.textContent = origen === 'historial' ? `Del historial · ${fmtFecha.format(new Date(r.fecha))}` : 'Resultado en caché';

  const pct = Math.round(r.p * 100);
  $('#res-porcentaje').textContent = `${pct} %`;
  $('#res-medidor-arco').setAttribute('stroke-dasharray', `${Math.max(0.5, r.p * 100)} 100`);

  const avisos = $('#res-avisos');
  avisos.replaceChildren(...r.avisos.map((a) => el('li', {}, icono('i-alerta'), el('span', { text: a }))));

  $('#res-explicacion').textContent = r.explicacion;
  pintarInfluyentes(r.influyentes);
  pintarTextoResaltado(r);
  pintarIndicadores(r.indicadores);

  const t = r.tiempos || {};
  $('#res-tiempos span').textContent = origen === 'historial'
    ? `Análisis original: predicción ${t.prediccion ?? '—'} ms · explicación ${t.explicacion ?? '—'} ms`
    : r.desdeCache
      ? `Resultado en caché · ${t.total} ms (sin llamar al modelo)`
      : `Predicción: ${t.prediccion} ms · Explicación: ${t.explicacion} ms · Total: ${t.total} ms`;

  seccion.hidden = false;
}

function pintarInfluyentes(inf) {
  const maximo = Math.max(0.0001, ...[...inf.falsa, ...inf.confiable].map((w) => Math.abs(w.delta)));
  const fila = (w, dir) => el('li', { class: `inf-${dir}` },
    el('span', { class: 'palabra', text: w.palabra }),
    el('span', { class: 'barrita', 'aria-hidden': 'true' }, el('span', { style: { width: `${(Math.abs(w.delta) / maximo) * 100}%` } })),
    el('span', { class: 'delta', text: `${w.delta > 0 ? '+' : '−'}${Math.abs(w.delta * 100).toFixed(1)} pts` }));
  const vacia = () => el('li', {}, el('span', { class: 'vacia', text: 'Ninguna palabra empuja en este sentido.' }));
  $('#res-inf-falsa').replaceChildren(...(inf.falsa.length ? inf.falsa.map((w) => fila(w, 'falsa')) : [vacia()]));
  $('#res-inf-confiable').replaceChildren(...(inf.confiable.length ? inf.confiable.map((w) => fila(w, 'confiable')) : [vacia()]));
}

function pintarTextoResaltado(r) {
  const mapa = new Map();
  const maximo = Math.max(0.0001, ...[...r.influyentes.falsa, ...r.influyentes.confiable].map((w) => Math.abs(w.delta)));
  for (const w of r.influyentes.falsa) mapa.set(w.palabra, { dir: 'falsa', delta: w.delta });
  for (const w of r.influyentes.confiable) mapa.set(w.palabra, { dir: 'confiable', delta: w.delta });

  const resaltar = (texto) => {
    const frag = document.createDocumentFragment();
    let ultimo = 0;
    for (const m of texto.matchAll(/\p{L}+/gu)) {
      const info = mapa.get(m[0].normalize('NFC').toLowerCase());
      if (!info) continue;
      if (m.index > ultimo) frag.append(texto.slice(ultimo, m.index));
      const intensidad = Math.round(20 + 45 * (Math.abs(info.delta) / maximo));
      frag.append(el('mark', {
        class: `r-${info.dir}`,
        style: { '--intensidad': `${intensidad}%` },
        title: `Empuja hacia ${info.dir} (${info.delta > 0 ? '+' : '−'}${Math.abs(info.delta * 100).toFixed(1)} pts)`,
      }, m[0]));
      ultimo = m.index + m[0].length;
    }
    if (ultimo < texto.length) frag.append(texto.slice(ultimo));
    return frag;
  };

  const caja = $('#res-texto');
  caja.replaceChildren();
  if (r.titulo) caja.append(el('span', { class: 'r-titulo' }, resaltar(r.titulo)), '\n\n');
  caja.append(resaltar(r.cuerpo || r.texto));
}

function pintarIndicadores(lista) {
  const detectados = lista.filter((i) => i.detectado);
  const item = (i) => el('li', { class: i.tipo === 'positivo' ? 'ind-positivo' : 'ind-riesgo' },
    icono(i.tipo === 'positivo' ? 'i-ok' : 'i-alerta'), el('span', { text: i.mensaje }));
  const riesgos = detectados.filter((i) => i.tipo === 'riesgo');
  const positivos = detectados.filter((i) => i.tipo === 'positivo');
  const ul = $('#res-indicadores');
  ul.replaceChildren();
  if (riesgos.length) ul.append(el('li', {}, el('h4', { text: 'Señales de alerta' })), ...riesgos.map(item));
  if (positivos.length) ul.append(el('li', {}, el('h4', { text: 'Señales positivas' })), ...positivos.map(item));
  if (!detectados.length) ul.append(el('li', { class: 'ind-no' }, icono('i-alerta'), el('span', { text: 'No se detectó ningún indicador.' })));
}

async function copiarResultado() {
  const r = estado.resultadoActual;
  if (!r) return;
  const ind = r.indicadores.filter((i) => i.detectado).map((i) => `- ${i.mensaje}`).join('\n');
  const texto = [
    `VeriNota — ${CATEGORIAS[r.categoria].etiqueta}`,
    `Probabilidad de patrones de noticia falsa: ${Math.round(r.p * 100)} % · Confianza ${r.confianza}`,
    '',
    r.explicacion,
    ...(ind ? ['', 'Indicadores detectados:', ind] : []),
    ...(r.avisos.length ? ['', ...r.avisos.map((a) => `Aviso: ${a}`)] : []),
    '',
    'VeriNota detecta patrones de redacción; no verifica hechos. Contrasta con medios confiables.',
  ].join('\n');
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const ta = el('textarea', { style: { position: 'fixed', opacity: '0' } });
    ta.value = texto;
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  avisoFlotante('Resultado copiado');
}

// ---------- Historial ----------
function pintarHistorial() {
  const filtro = $('#filtro').value;
  const todas = historial.listar();
  const lista = filtro === 'todas' ? todas : todas.filter((e) => e.categoria === filtro);
  const ul = $('#lista-historial');
  ul.replaceChildren(...lista.map((e) => {
    const ui = UI_CATEGORIA[e.categoria] || UI_CATEGORIA.verificar;
    const extracto = e.titulo || (e.cuerpo || e.texto || '').slice(0, 160) + ((e.cuerpo || e.texto || '').length > 160 ? '…' : '');
    return el('li', { class: `tarjeta item-historial ${ui.clase}` },
      el('div', {},
        el('p', { class: 'meta' },
          el('span', { class: 'chip chip-cat' }, icono(ui.icono), CATEGORIAS[e.categoria]?.etiqueta ?? e.categoria),
          e.ejemplo && el('span', { class: 'chip chip-ejemplo', text: 'Ejemplo' }),
          el('time', { datetime: e.fecha, text: fmtFecha.format(new Date(e.fecha)) })),
        el('p', { class: 'extracto', text: extracto })),
      el('p', { class: 'porcentaje' }, `${Math.round(e.p * 100)} %`, el('small', { text: 'prob. falsa' })),
      el('div', { class: 'acciones' },
        el('button', { class: 'boton boton-secundario boton-chico', type: 'button', onclick: () => verDeNuevo(e.id) },
          icono('i-ver'), 'Ver de nuevo')));
  }));
  $('#historial-nota-ejemplo').hidden = !todas.some((e) => e.ejemplo);
  const vacio = $('#historial-vacio');
  vacio.hidden = lista.length > 0;
  $('#historial-vacio-texto').textContent = todas.length
    ? 'No hay consultas con esta categoría.'
    : 'Todavía no has analizado ninguna noticia.';
  $('#btn-exportar').disabled = todas.length === 0;
  $('#btn-borrar').disabled = todas.length === 0;
}

function verDeNuevo(id) {
  const e = historial.obtener(id);
  if (!e) return;
  campoTitulo.value = e.titulo || '';
  campoTexto.value = e.cuerpo || e.texto || '';
  actualizarContador();
  ocultarMensaje();
  mostrarResultado(e, { origen: 'historial' });
  estado.ultimoTexto = e.texto;
  estado.enfocarResultado = true;
  location.hash = '#analizar';
}

function pedirBorrado() {
  $('#n-borrar').textContent = String(historial.listar().length);
  $('#confirmar-borrado').hidden = false;
  $('#btn-cancelar-borrar').focus();
}

function cancelarBorrado() {
  $('#confirmar-borrado').hidden = true;
  $('#btn-borrar').focus();
}

function confirmarBorrado() {
  historial.borrarTodo();
  $('#confirmar-borrado').hidden = true;
  pintarHistorial();
  const m = $('#historial-estado');
  m.textContent = 'Se borró todo el historial.';
  m.hidden = false;
  setTimeout(() => { m.hidden = true; }, 3000);
  $('#t-historial').focus();
}

// ---------- Acerca de: métricas reales ----------
function pintarMetricas(info) {
  if (!info?.metricas) return;
  const { validacion, test } = info.metricas;
  const f = (x) => x.toFixed(3);
  const fila = (nombre, m) => el('tr', {},
    el('th', { scope: 'row', text: `${nombre} (${m.n})` }),
    el('td', { text: f(m.accuracy) }), el('td', { text: f(m.precision) }),
    el('td', { text: f(m.recall) }), el('td', { text: f(m.f1) }));
  $('#tabla-metricas tbody').replaceChildren(fila('Validación', validacion), fila('Prueba', test));
  $('#tabla-metricas').hidden = false;
  const mc = test.matrizConfusion;
  const valores = { ff: mc.realFalsa.predFalsa, fc: mc.realFalsa.predConfiable, cf: mc.realConfiable.predFalsa, cc: mc.realConfiable.predConfiable };
  for (const td of $$('#matriz td[data-m]')) td.textContent = String(valores[td.dataset.m]);
  $('#matriz').hidden = false;
  const fecha = info.fecha ? new Date(info.fecha).toLocaleDateString('es-MX', { dateStyle: 'long' }) : '';
  $('#metricas-estado').textContent = `Modelo entrenado el ${fecha}. Mejor época: ${info.metricas.mejorEpoca}.`;
  const metaTxt = { maxlen: `${info.maxLen} ids`, embedding: `${fmt.format(info.maxWords)} × ${info.embedding}` };
  for (const t of $$('[data-meta]')) if (metaTxt[t.dataset.meta]) t.textContent = metaTxt[t.dataset.meta];
}

// ---------- Eventos ----------
function iniciar() {
  iniciarTema($$('.btn-tema'));

  $('#form-analisis').addEventListener('submit', (e) => { e.preventDefault(); analizar(); });
  campoTexto.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); analizar(); }
  });
  for (const c of [campoTitulo, campoTexto]) {
    c.addEventListener('input', () => {
      actualizarContador();
      const m = $('#mensaje-entrada');
      if (!m.hidden && !m.textContent.startsWith('No se pudo cargar')) ocultarMensaje();
    });
  }
  $('#btn-limpiar').addEventListener('click', limpiar);
  for (const b of $$('[data-ejemplo]')) b.addEventListener('click', () => pegarEjemplo(b.dataset.ejemplo));
  document.addEventListener('click', (e) => {
    const menu = $('.menu-ejemplos');
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  });
  document.addEventListener('keydown', (e) => {
    const menu = $('.menu-ejemplos');
    if (e.key === 'Escape' && menu.open) { menu.open = false; $('summary', menu).focus(); }
  });
  $('#btn-reintentar').addEventListener('click', () => { ocultarMensaje(); ia.reintentar(); });
  $('#btn-copiar').addEventListener('click', copiarResultado);

  $('#filtro').addEventListener('change', pintarHistorial);
  $('#btn-exportar').addEventListener('click', () => { historial.exportarJSON(); avisoFlotante('Historial exportado'); });
  $('#btn-borrar').addEventListener('click', pedirBorrado);
  $('#btn-cancelar-borrar').addEventListener('click', cancelarBorrado);
  $('#btn-confirmar-borrar').addEventListener('click', confirmarBorrado);

  window.addEventListener('hashchange', () => navegar());
  navegar({ inicial: true });
  actualizarContador();

  // La primera vez se muestran 5 consultas de ejemplo (análisis reales, marcados como ejemplo).
  // El archivo solo se descarga en ese caso; "Borrar todo" las quita para siempre.
  if (historial.sinIniciar()) {
    import('./historial-ejemplo.js')
      .then(({ HISTORIAL_EJEMPLO }) => {
        if (historial.sembrar(HISTORIAL_EJEMPLO) && rutaActual() === 'historial') pintarHistorial();
      })
      .catch((err) => console.warn('[VeriNota] No se cargaron los ejemplos del historial:', err));
  }

  // El modelo se carga una sola vez, al abrir la app.
  ia.iniciar();
}

iniciar();
