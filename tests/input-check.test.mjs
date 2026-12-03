import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validarEntrada, contarPalabras, vocabularioSuficiente, MENSAJES,
  MIN_PALABRAS_BLOQUEO, MIN_PALABRAS_COMPLETO, MAX_PALABRAS, MAX_CARACTERES, MAX_OOV,
} from '../public/js/input-check.js';

const palabras = (n, w = 'noticia') => Array(n).fill(w).join(' ');

test('vacío, solo espacios y solo saltos de línea → bloqueado', () => {
  for (const t of ['', '   ', '\n\n\n', '\t \n ', null, undefined]) {
    const r = validarEntrada(t);
    assert.equal(r.ok, false);
    assert.equal(r.codigo, 'vacio');
    assert.equal(r.mensaje, MENSAJES.vacio);
  }
});

test('menos de 20 palabras → bloqueado con mensaje', () => {
  const r = validarEntrada(palabras(MIN_PALABRAS_BLOQUEO - 1));
  assert.equal(r.ok, false);
  assert.equal(r.codigo, 'corto');
  assert.equal(r.mensaje, 'El texto es muy corto, agrega al menos 20 palabras');
});

test('exactamente 20 palabras → permitido pero incompleto', () => {
  const r = validarEntrada(palabras(20));
  assert.equal(r.ok, true);
  assert.equal(r.incompleto, true);
  assert.deepEqual(r.avisos.map((a) => a.codigo), ['incompleto']);
});

test('entre 20 y 50 palabras → permitido con aviso', () => {
  const r = validarEntrada(palabras(MIN_PALABRAS_COMPLETO - 1));
  assert.equal(r.ok, true);
  assert.equal(r.incompleto, true);
});

test('50 palabras o más → completo, sin avisos', () => {
  const r = validarEntrada(palabras(MIN_PALABRAS_COMPLETO));
  assert.equal(r.ok, true);
  assert.equal(r.incompleto, false);
  assert.deepEqual(r.avisos, []);
});

test('más de 3000 palabras → aviso de texto extenso', () => {
  const r = validarEntrada(palabras(MAX_PALABRAS + 1, 'si'));
  assert.equal(r.ok, true);
  assert.deepEqual(r.avisos.map((a) => a.codigo), ['extenso']);
});

test('más de 25 000 caracteres → aviso de texto extenso', () => {
  const r = validarEntrada(palabras(1000, 'x'.repeat(30)));
  assert.ok(r.palabras <= MAX_PALABRAS);
  assert.ok(r.palabras * 31 > MAX_CARACTERES);
  assert.ok(r.avisos.some((a) => a.codigo === 'extenso'));
});

test('caracteres especiales, emojis y HTML no rompen el conteo', () => {
  const t = '<script>alert(1)</script> 😱🔥 ©®™ ñÑáü ' + palabras(30);
  const r = validarEntrada(t);
  assert.equal(r.ok, true);
  // "😱🔥" y "©®™" no tienen letras ni dígitos: no cuentan como palabras.
  assert.equal(contarPalabras('😱🔥 ©®™ hola'), 1);
});

test('solo símbolos → bloqueado por corto', () => {
  assert.equal(validarEntrada('!!! ??? *** ### 😱 😱 😱').codigo, 'corto');
});

test('vocabulario: más del 70 % desconocido → insuficiente', () => {
  assert.equal(vocabularioSuficiente(MAX_OOV), true);
  assert.equal(vocabularioSuficiente(0.71), false);
  assert.equal(vocabularioSuficiente(0.1), true);
  assert.equal(vocabularioSuficiente(NaN), false);
});
