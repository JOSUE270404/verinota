import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  combinarScore, categoriaPorScore, nivelConfianza, decidir, generarExplicacion, unirLista,
  UMBRAL_FALSA, UMBRAL_CONFIABLE, MIN_PALABRAS_COMPLETO,
} from '../public/js/decision.js';

test('score = 0.8·p + 0.2·riesgo', () => {
  assert.equal(combinarScore(1, 1), 1);
  assert.equal(combinarScore(0, 0), 0);
  assert.equal(combinarScore(0.5, 0.5), 0.5);
  assert.equal(combinarScore(0.7, 0.3), 0.62); // sin errores de punto flotante
});

test('score fuera de rango se limita a 0–1', () => {
  assert.equal(combinarScore(2, -1), 0.8);
  assert.equal(combinarScore(NaN, undefined), 0);
});

test('borde 0.62 → falsa; justo abajo → verificar', () => {
  assert.equal(categoriaPorScore(UMBRAL_FALSA), 'falsa');
  assert.equal(categoriaPorScore(0.6199), 'verificar');
  assert.equal(categoriaPorScore(0.99), 'falsa');
});

test('borde 0.38 → confiable; justo arriba → verificar', () => {
  assert.equal(categoriaPorScore(UMBRAL_CONFIABLE), 'confiable');
  assert.equal(categoriaPorScore(0.3801), 'verificar');
  assert.equal(categoriaPorScore(0), 'confiable');
});

test('niveles de confianza', () => {
  assert.equal(nivelConfianza(0.81), 'alta');   // |0.31| > 0.3
  assert.equal(nivelConfianza(0.19), 'alta');
  assert.equal(nivelConfianza(0.8), 'media');   // |0.3| no es > 0.3
  assert.equal(nivelConfianza(0.66), 'media');  // |0.16| > 0.15
  assert.equal(nivelConfianza(0.65), 'baja');   // |0.15| no es > 0.15
  assert.equal(nivelConfianza(0.5), 'baja');
});

test('menos de 50 palabras → siempre verificar con confianza baja', () => {
  const d = decidir({ p: 0.99, riesgo: 1, palabras: MIN_PALABRAS_COMPLETO - 1 });
  assert.equal(d.categoria, 'verificar');
  assert.equal(d.confianza, 'baja');
  assert.equal(d.incompleto, true);
  const c = decidir({ p: 0.01, riesgo: 0, palabras: 20 });
  assert.equal(c.categoria, 'verificar');
});

test('50 palabras → se usa el score', () => {
  assert.equal(decidir({ p: 0.95, riesgo: 0.8, palabras: 50 }).categoria, 'falsa');
  assert.equal(decidir({ p: 0.05, riesgo: 0, palabras: 50 }).categoria, 'confiable');
  assert.equal(decidir({ p: 0.5, riesgo: 0.5, palabras: 50 }).categoria, 'verificar');
});

test('los indicadores pueden mover la categoría', () => {
  // p = 0.7 solo → 0.56 (verificar); con riesgo 0.3 → 0.62 (falsa)
  assert.equal(decidir({ p: 0.7, riesgo: 0, palabras: 100 }).categoria, 'verificar');
  assert.equal(decidir({ p: 0.7, riesgo: 0.3, palabras: 100 }).categoria, 'falsa');
});

test('unirLista en español', () => {
  assert.equal(unirLista([]), '');
  assert.equal(unirLista(['a']), 'a');
  assert.equal(unirLista(['a', 'b', 'c']), 'a, b y c');
  assert.equal(unirLista(['a', 'iglesia']), 'a e iglesia');
  assert.equal(unirLista(['a', 'hielo']), 'a y hielo');
});

test('explicación con palabras e indicadores', () => {
  const txt = generarExplicacion({
    p: 0.78,
    influyentes: { falsa: [{ palabra: 'urgente' }, { palabra: 'gobierno' }, { palabra: 'ocultan' }, { palabra: 'x' }], confiable: [] },
    indicadores: [
      { tipo: 'riesgo', detectado: true, frase: 'no cita ninguna fuente' },
      { tipo: 'riesgo', detectado: true, frase: 'pide compartir el mensaje' },
      { tipo: 'riesgo', detectado: false, frase: 'no aparece' },
    ],
  });
  assert.equal(txt, "El modelo estima un 78 % de probabilidad de patrones de noticia falsa. "
    + "Las palabras que más influyeron fueron 'urgente', 'gobierno' y 'ocultan'. "
    + 'También se detectó: no cita ninguna fuente y pide compartir el mensaje.');
});

test('explicación usa las palabras hacia "confiable" si p < 0.5', () => {
  const txt = generarExplicacion({ p: 0.2, influyentes: { falsa: [{ palabra: 'a' }], confiable: [{ palabra: 'informó' }] } });
  assert.match(txt, /La palabra que más influyó fue 'informó'\./);
});
