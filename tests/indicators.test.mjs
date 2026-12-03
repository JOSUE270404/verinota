import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analizarIndicadores } from '../public/js/indicators.js';

const det = (texto) => Object.fromEntries(analizarIndicadores(texto).indicadores.map((i) => [i.id, i.detectado]));

const CLICKBAIT = '¡¡URGENTE!! NO LO VAS A CREER: el gobierno nos ocultan la cura milagrosa. '
  + 'Compártelo con todos tus contactos antes de que lo borren!!!';
const NEUTRAL = 'La Secretaría de Salud informó el martes 14 de marzo de 2023 que en Jalisco '
  + 'se aplicaron 120 mil dosis de la vacuna durante la primera semana de la campaña.';

test('texto clickbait: detecta mayúsculas, exclamaciones, sensacionalismo y llamado a compartir', () => {
  const d = det(CLICKBAIT);
  assert.equal(d.mayusculas, true);
  assert.equal(d.exclamaciones, true);
  assert.equal(d.sensacionalista, true);
  assert.equal(d.compartir, true);
  assert.equal(d.sinFuente, true);
  assert.equal(d.tonoNeutral, false);
  assert.ok(analizarIndicadores(CLICKBAIT).riesgo >= 0.8);
});

test('texto neutral con fuente y datos: riesgo 0 y señales positivas', () => {
  const d = det(NEUTRAL);
  assert.equal(d.sinFuente, false);
  assert.equal(d.fuenteOficial, true);
  assert.equal(d.datosConcretos, true);
  assert.equal(d.tonoNeutral, true);
  assert.equal(analizarIndicadores(NEUTRAL).riesgo, 0);
});

test('las siglas no cuentan como mayúsculas excesivas', () => {
  const t = 'El IMSS y el ISSSTE informaron que la COVID bajó según la UNAM y el INEGI en la ciudad, '
    + 'de acuerdo con el reporte semanal que se publicó en el sitio oficial de cada institución.';
  assert.equal(det(t).mayusculas, false);
});

test('"comparte frontera" no es un llamado a compartir', () => {
  assert.equal(det('México comparte frontera con Guatemala y Belice.').compartir, false);
});

test('las palabras se buscan completas', () => {
  // "urgentemente" no es "urgente"
  assert.equal(det('Se pidió atender urgentemente el caso.').sensacionalista, false);
});

test('sin fechas, cifras ni lugares → sinDatos', () => {
  assert.equal(det('Dicen que es verdad y que hay que tener cuidado con eso.').sinDatos, true);
});

test('riesgo siempre entre 0 y 1', () => {
  for (const t of ['', CLICKBAIT, NEUTRAL, '!!!!!!!!']) {
    const { riesgo } = analizarIndicadores(t);
    assert.ok(riesgo >= 0 && riesgo <= 1);
  }
});
