// generar-historial-ejemplo.mjs — Genera public/js/historial-ejemplo.js con 5 consultas de ejemplo.
// Cada ejemplo es un análisis REAL: se abre la app en Chrome, se analiza la muestra con el modelo
// y se guarda lo que la app escribió en el historial. Solo se cambian el id y la fecha (fijos)
// y se marca `ejemplo: true` para que la interfaz lo distinga.
//
// Uso (con la app servida en http://localhost:5173):  node tests/generar-historial-ejemplo.mjs
//   URL=http://…  CHROME_PATH=/ruta/a/chrome   (opcionales)

import { readFile, writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';

const URL_APP = process.env.URL || 'http://localhost:5173';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// Muestra → fecha (hora local de México, UTC−6). La más reciente va primero en el historial.
const ELEGIDOS = [
  { caso: 'caso-06', fecha: '2026-12-02T21:14:00-06:00' }, // falsa: corte de internet
  { caso: 'caso-03', fecha: '2026-12-02T09:42:00-06:00' }, // confiable: El Financiero
  { caso: 'caso-07', fecha: '2026-12-01T18:05:00-06:00' }, // verificar: texto incompleto
  { caso: 'caso-05', fecha: '2026-11-30T13:27:00-06:00' }, // falsa: cura milagrosa
  { caso: 'caso-01', fecha: '2026-11-28T10:51:00-06:00' }, // confiable: La República
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => localStorage.setItem('verinota:historial', '[]'));
await page.goto(`${URL_APP}/#analizar`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__verinota?.ia.estado === 'listo', { timeout: 60000 });

const entradas = [];
for (const [i, { caso, fecha }] of ELEGIDOS.entries()) {
  const m = JSON.parse(await readFile(new URL(`./muestras/${caso}.json`, import.meta.url), 'utf8'));
  const e = await page.evaluate(async (titulo, texto) => {
    document.querySelector('#titulo').value = titulo;
    const tx = document.querySelector('#texto');
    tx.value = texto;
    tx.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#btn-analizar').click();
    const espera = (ms) => new Promise((r) => setTimeout(r, ms));
    await espera(80);
    while (document.querySelector('#btn-analizar').disabled) await espera(50);
    return JSON.parse(localStorage.getItem('verinota:historial'))[0];
  }, m.titulo ?? '', m.texto);
  entradas.push({ ...e, id: `ejemplo-${i + 1}`, fecha: new Date(fecha).toISOString(), desdeCache: false, ejemplo: true });
  console.log(`${caso} → ${e.categoria} · ${Math.round(e.p * 100)} %`);
}
await browser.close();

const salida = `// historial-ejemplo.js — GENERADO por tests/generar-historial-ejemplo.mjs (no editar a mano).
// 5 análisis reales del modelo sobre muestras de tests/muestras/, marcados como ejemplo.
// Se cargan solo la primera vez que alguien abre la app (cuando todavía no hay historial).
export const HISTORIAL_EJEMPLO = ${JSON.stringify(entradas, null, 2)};
`;
await writeFile(new URL('../public/js/historial-ejemplo.js', import.meta.url), salida);
console.log(`Listo: public/js/historial-ejemplo.js (${entradas.length} entradas)`);
