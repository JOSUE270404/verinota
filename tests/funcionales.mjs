// funcionales.mjs — Pruebas funcionales de VeriNota en un navegador real (Chrome).
// Uso: npm run test:funcional
//   CHROME_PATH=/ruta/a/chrome   (opcional; por defecto la ruta típica de Windows)
//   URL=https://verinota.vercel.app   (opcional: probar producción en vez del servidor local;
//                                      los casos 13 y 14 necesitan el servidor local)
//
// Corre los 13 casos de tests/muestras + el caso 14 (falla la carga del modelo),
// guarda una captura por caso en docs/capturas/caso-XX.png y el resumen en
// tests/resultados-funcionales.json.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const MUESTRAS = path.join(ROOT, 'tests', 'muestras');
const CAPTURAS = path.join(ROOT, 'docs', 'capturas');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const URL_REMOTA = process.env.URL || null;

// ---------- Servidor estático mínimo (permite retrasar o romper el modelo) ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream' };
const control = { retrasoPesos: 0, fallarPesos: false };

function iniciarServidor() {
  const server = http.createServer((req, res) => {
    const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const archivo = path.join(PUBLIC, ruta === '/' ? 'index.html' : ruta);
    if (!archivo.startsWith(PUBLIC) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
      res.writeHead(404); res.end('no encontrado'); return;
    }
    const enviar = () => {
      if (ruta.endsWith('weights.bin') && control.fallarPesos) { res.writeHead(500); res.end('falla simulada'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(archivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(archivo).pipe(res);
    };
    if (ruta.endsWith('weights.bin') && control.retrasoPesos) setTimeout(enviar, control.retrasoPesos);
    else enviar();
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

// ---------- Utilidades del navegador ----------
const muestra = (n) => JSON.parse(fs.readFileSync(path.join(MUESTRAS, `caso-${String(n).padStart(2, '0')}.json`), 'utf8'));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function abrir(browser, base, { esperarModelo = true } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  await page.evaluateOnNewDocument(() => {
    localStorage.clear();
    window.__largas = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__largas.push(Math.round(e.duration)); })
      .observe({ type: 'longtask', buffered: true });
  });
  await page.goto(`${base}/#analizar`, { waitUntil: 'domcontentloaded' });
  if (esperarModelo) await page.waitForFunction(() => window.__verinota?.ia.estado === 'listo', { timeout: 60000 });
  return { page, errores };
}

async function escribir(page, titulo, texto) {
  await page.evaluate((t, x) => {
    const ti = document.querySelector('#titulo');
    const tx = document.querySelector('#texto');
    ti.value = t; tx.value = x;
    tx.dispatchEvent(new Event('input', { bubbles: true }));
  }, titulo ?? '', texto ?? '');
}

async function analizar(page, titulo, texto) {
  await escribir(page, titulo, texto);
  await page.evaluate(() => { window.__largas = []; });
  const t0 = Date.now();
  await page.click('#btn-analizar');
  await esperar(60);
  await page.waitForFunction(() => !document.querySelector('#btn-analizar').disabled, { timeout: 30000 });
  await esperar(250);
  return { ...(await leerEstado(page)), ms: Date.now() - t0 };
}

function leerEstado(page) {
  return page.evaluate(() => {
    const $ = (s) => document.querySelector(s);
    const visible = !$('#resultado').hidden;
    const cats = { 'Posiblemente falsa': 'falsa', 'Posiblemente confiable': 'confiable', 'Información que requiere verificación': 'verificar' };
    return {
      resultado: visible,
      categoria: visible ? cats[$('#res-categoria').textContent] : null,
      porcentaje: visible ? $('#res-porcentaje').textContent : null,
      confianza: visible ? $('#res-confianza').textContent : null,
      chip: visible && !$('#res-cache').hidden ? $('#res-cache').textContent : null,
      avisos: [...document.querySelectorAll('#res-avisos li')].map((l) => l.textContent),
      explicacion: visible ? $('#res-explicacion').textContent : null,
      tiempos: visible ? $('#res-tiempos').textContent.trim() : null,
      resaltadas: document.querySelectorAll('#res-texto mark').length,
      mensaje: $('#mensaje-entrada').hidden ? null : $('#mensaje-entrada').textContent,
      boton: { desactivado: $('#btn-analizar').disabled, texto: $('#btn-analizar').textContent.trim() },
      estadoModelo: $('.estado-modelo-linea .estado-texto').textContent,
      reintentar: !$('#btn-reintentar').hidden,
      largas: window.__largas || [],
    };
  });
}

async function capturar(page, n, enfoque) {
  await page.evaluate((sel) => {
    const el = sel && document.querySelector(sel);
    if (el && !el.hidden) el.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
    window.scrollBy(0, -12);
  }, enfoque);
  await esperar(250);
  const prefijo = URL_REMOTA ? 'prod-caso' : 'caso';
  const archivo = path.join(CAPTURAS, `${prefijo}-${String(n).padStart(2, '0')}.png`);
  await page.screenshot({ path: archivo });
  return path.relative(ROOT, archivo).replaceAll('\\', '/');
}

// ---------- Casos ----------
async function main() {
  fs.mkdirSync(CAPTURAS, { recursive: true });
  const server = URL_REMOTA ? null : await iniciarServidor();
  const base = URL_REMOTA || `http://127.0.0.1:${server.address().port}`;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader'] });
  const resultados = [];
  const registrar = (n, tipo, esperado, obtenido, ok, captura, extra = {}) => {
    resultados.push({ caso: n, tipo, esperado, obtenido, ok, captura, ...extra });
    console.log(`${ok ? '✔' : '✖'} Caso ${String(n).padStart(2)} · ${tipo} → ${obtenido}`);
  };

  try {
    // Una sola página para los casos 1–12 (como un usuario real).
    const { page, errores } = await abrir(browser, base);
    const info = await page.evaluate(() => ({ backend: window.__verinota.ia.info.backend, autoprueba: window.__verinota.ia.info.autoprueba }));
    console.log(`Servidor: ${base} · backend: ${info.backend} · autoprueba: ${JSON.stringify(info.autoprueba)}`);

    for (const n of [1, 2, 3, 4, 5, 6]) {
      const m = muestra(n);
      const r = await analizar(page, m.titulo, m.texto);
      const ok = r.resultado && m.esperado.includes(r.categoria);
      const cap = await capturar(page, n, '#resultado');
      registrar(n, m.tipo, m.esperado.join(' o '), `${r.categoria} · ${r.porcentaje} · ${r.confianza}`, ok, cap,
        { fuente: m.fuente.medio, explicacion: r.explicacion, tiempos: r.tiempos, resaltadas: r.resaltadas });
    }

    { // 7 — incompleto
      const m = muestra(7);
      const r = await analizar(page, m.titulo, m.texto);
      const conAviso = r.categoria === 'verificar' && r.avisos.some((a) => a.includes('menos de 50 palabras'));
      const bloqueado = !r.resultado && r.mensaje?.includes('muy corto');
      const cap = await capturar(page, 7, r.resultado ? '#resultado' : null);
      registrar(7, m.tipo, m.esperado.join(' o '), bloqueado ? `bloqueado: ${r.mensaje}` : `${r.categoria} · aviso: ${r.avisos[0]}`, conAviso || bloqueado, cap);
    }

    { // 8 — extenso
      const m = muestra(8);
      const r = await analizar(page, m.titulo, m.texto);
      const truncado = r.avisos.some((a) => a.includes('se analizó el inicio'));
      const ok = r.resultado && truncado && r.largas.every((d) => d < 200);
      const cap = await capturar(page, 8, '#resultado');
      registrar(8, m.tipo, m.esperado.join(', '), `${r.categoria} · aviso de truncado: ${truncado ? 'sí' : 'no'} · tareas largas: [${r.largas.join(', ')}] · ${r.ms} ms`, ok, cap);
    }

    { // 9 — caracteres especiales / XSS
      const m = muestra(9);
      const r = await analizar(page, m.titulo, m.texto);
      const xss = await page.evaluate(() => ({
        bandera: window.__xss ?? 0,
        elementos: document.querySelectorAll('#res-texto img, #res-texto script, #res-texto b, #lista-historial img').length,
        textoLiteral: document.querySelector('#res-texto').textContent.includes('<script>'),
      }));
      const ok = r.resultado && xss.bandera === 0 && xss.elementos === 0 && xss.textoLiteral;
      const cap = await capturar(page, 9, '.texto-resaltado-caja');
      registrar(9, m.tipo, m.esperado.join(', '), `${r.categoria} · __xss=${xss.bandera} · etiquetas inyectadas=${xss.elementos} · se muestra como texto=${xss.textoLiteral}`, ok, cap);
    }

    { // 10 — vacío
      const m = muestra(10);
      const mensajes = [];
      for (const v of m.variantes) mensajes.push((await analizar(page, '', v)).mensaje);
      const ok = mensajes.every((x) => x === 'Pega el texto de una noticia para analizarla');
      const cap = await capturar(page, 10, null);
      registrar(10, m.tipo, m.esperado.join(', '), `${mensajes.length} variantes → "${mensajes[0]}"`, ok, cap);
    }

    { // 11 — inglés
      const m = muestra(11);
      const r = await analizar(page, m.titulo, m.texto);
      const ok = !r.resultado && r.mensaje?.startsWith('No se reconoce suficiente vocabulario');
      const cap = await capturar(page, 11, null);
      registrar(11, m.tipo, m.esperado.join(', '), r.mensaje ?? `${r.categoria} (sin mensaje)`, ok, cap);
    }

    { // 12 — mismo texto dos veces
      const m1 = muestra(1);
      const m4 = muestra(4);
      await analizar(page, m4.titulo, m4.texto);
      const r = await analizar(page, m1.titulo, m1.texto); // ya se analizó en el caso 1
      const repetido = await (async () => { await page.click('#btn-analizar'); await esperar(200); return leerEstado(page); })();
      const ok = r.chip === 'Resultado en caché' && r.tiempos.includes('caché') && repetido.mensaje?.includes('ya fue analizado');
      const cap = await capturar(page, 12, '#resultado');
      registrar(12, muestra(12).tipo, 'segunda vez desde caché', `${r.chip} · "${r.tiempos}" · otro clic sin cambios: "${repetido.mensaje}"`, ok, cap);
    }

    const historial = await page.evaluate(() => JSON.parse(localStorage.getItem('verinota:historial') || '[]').length);
    console.log(`Historial: ${historial} entradas · errores de consola: ${errores.length ? errores.join(' | ') : 'ninguno'}`);
    resultados.erroresConsola = errores;
    await page.close();

    if (!URL_REMOTA) {
      { // 13 — analizar mientras carga
        control.retrasoPesos = 4000;
        const { page: p } = await abrir(browser, base, { esperarModelo: false });
        await esperar(500);
        const m = muestra(1);
        await escribir(p, m.titulo, m.texto);
        await p.evaluate(() => document.querySelector('#btn-analizar').click()); // intento de clic
        await esperar(200);
        const r = await leerEstado(p);
        const cap = await capturar(p, 13, null);
        await p.waitForFunction(() => window.__verinota?.ia.estado === 'listo', { timeout: 60000 });
        const despues = await leerEstado(p);
        const ok = r.boton.desactivado && r.boton.texto === 'Cargando modelo…' && !r.resultado && !despues.boton.desactivado;
        registrar(13, muestra(13).tipo, 'botón desactivado con "Cargando modelo…"',
          `mientras carga: desactivado=${r.boton.desactivado}, "${r.boton.texto}", resultado=${r.resultado} · al terminar: "${despues.boton.texto}"`, ok, cap);
        control.retrasoPesos = 0;
        await p.close();
      }
      { // 14 — falla la carga del modelo
        control.fallarPesos = true;
        const { page: p } = await abrir(browser, base, { esperarModelo: false });
        await p.waitForFunction(() => window.__verinota?.ia.estado === 'error', { timeout: 60000 });
        const r = await leerEstado(p);
        const cap = await capturar(p, 14, null);
        control.fallarPesos = false;
        await p.click('#btn-reintentar');
        await p.waitForFunction(() => window.__verinota?.ia.estado === 'listo', { timeout: 60000 });
        const despues = await leerEstado(p);
        const ok = r.reintentar && r.mensaje?.includes('No se pudo cargar el modelo') && despues.estadoModelo.startsWith('Modelo listo');
        registrar(14, 'Falla la carga del modelo (extra, tabla 6.1)', 'mensaje + botón "Reintentar" que recupera',
          `"${r.mensaje}" · Reintentar visible=${r.reintentar} · tras reintentar: "${despues.estadoModelo}"`, ok, cap);
        await p.close();
      }
    }
  } finally {
    await browser.close();
    server?.close();
  }

  const salida = path.join(ROOT, 'tests', URL_REMOTA ? 'resultados-funcionales-produccion.json' : 'resultados-funcionales.json');
  fs.writeFileSync(salida, JSON.stringify({ fecha: new Date().toISOString(), base: URL_REMOTA || 'local', resultados, erroresConsola: resultados.erroresConsola }, null, 2));
  const fallas = resultados.filter((r) => !r.ok).length;
  console.log(`\n${resultados.length - fallas}/${resultados.length} casos como se esperaba · ${path.relative(ROOT, salida)}`);
  process.exitCode = fallas ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });
