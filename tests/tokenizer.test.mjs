import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clean, toWords, fitWordIndex, encode, oovRatio,
  PAD_ID, OOV_ID, OOV_TOKEN, NUM_TOKEN,
} from '../public/js/tokenizer.js';

test('clean: pasa a minúsculas y quita signos', () => {
  assert.equal(clean('¡URGENTE! ¿Qué pasó?'), 'urgente qué pasó');
});

test('clean: conserva acentos y ñ', () => {
  assert.equal(clean('Niño, ÁRBOL, pingüino, Ñandú'), 'niño árbol pingüino ñandú');
});

test('clean: quita URLs y correos', () => {
  assert.equal(clean('Mira https://ejemplo.com/a?b=1 y www.sitio.mx o escribe a nota@diario.com.mx ya'),
    'mira y o escribe a ya');
});

test('clean: quita etiquetas HTML y entidades', () => {
  assert.equal(clean('<p>Hola <b>mundo</b></p>&nbsp;<script>alert(1)</script>'),
    `hola mundo alert ${NUM_TOKEN}`);
});

test('clean: quita emojis', () => {
  assert.equal(clean('Increíble 😱🔥👍🏽 noticia 🇲🇽'), 'increíble noticia');
});

test('clean: dígitos se vuelven <num>', () => {
  assert.equal(clean('En 2024 murieron 1,500 personas y 3.5 %'),
    `en ${NUM_TOKEN} murieron ${NUM_TOKEN} personas y ${NUM_TOKEN}`);
});

test('clean: entrada no válida devuelve cadena vacía', () => {
  assert.equal(clean(null), '');
  assert.equal(clean(undefined), '');
  assert.equal(clean('   \n\t  '), '');
});

test('toWords: separa en palabras', () => {
  assert.deepEqual(toWords('Hola,   mundo.\nAdiós'), ['hola', 'mundo', 'adiós']);
  assert.deepEqual(toWords(''), []);
});

test('fitWordIndex: ids 0 y 1 reservados, orden por frecuencia', () => {
  const wi = fitWordIndex(['a a a b b c', 'a b']);
  assert.equal(wi[OOV_TOKEN], OOV_ID);
  assert.equal(wi.a, 2);
  assert.equal(wi.b, 3);
  assert.equal(wi.c, 4);
  assert.ok(!Object.values(wi).includes(PAD_ID));
});

test('fitWordIndex: respeta maxWords', () => {
  const wi = fitWordIndex(['uno dos tres cuatro cinco seis'], 4);
  // 4 ids en total: 0 (pad), 1 (oov), 2 y 3
  assert.equal(Object.keys(wi).length, 3);
  assert.ok(Math.max(...Object.values(wi)) < 4);
});

test('encode: padding al final', () => {
  const wi = { [OOV_TOKEN]: 1, hola: 2, mundo: 3 };
  const v = encode(['hola', 'mundo'], wi, 5);
  assert.ok(v instanceof Int32Array);
  assert.deepEqual([...v], [2, 3, 0, 0, 0]);
});

test('encode: palabras desconocidas → <OOV>', () => {
  const wi = { [OOV_TOKEN]: 1, hola: 2 };
  assert.deepEqual([...encode(['hola', 'xyz'], wi, 3)], [2, OOV_ID, 0]);
});

test('encode: trunca a 300 conservando el inicio', () => {
  const wi = { [OOV_TOKEN]: 1, a: 2, b: 3 };
  const words = ['b', ...Array(400).fill('a')];
  const v = encode(words, wi);
  assert.equal(v.length, 300);
  assert.equal(v[0], 3);
  assert.equal(v[299], 2);
});

test('encode: relleno "repetir" llena con el mismo texto', () => {
  const wi = { [OOV_TOKEN]: 1, a: 2, b: 3 };
  assert.deepEqual([...encode(['a', 'b', 'zz'], wi, 8, { relleno: 'repetir' })], [2, 3, 1, 2, 3, 1, 2, 3]);
});

test('encode: relleno "repetir" con texto vacío deja ceros', () => {
  assert.deepEqual([...encode([], { [OOV_TOKEN]: 1 }, 4, { relleno: 'repetir' })], [0, 0, 0, 0]);
});

test('encode: relleno "repetir" no altera textos largos', () => {
  const wi = { [OOV_TOKEN]: 1, a: 2, b: 3 };
  const words = ['b', ...Array(400).fill('a')];
  assert.deepEqual([...encode(words, wi, 300, { relleno: 'repetir' })], [...encode(words, wi, 300)]);
});

test('oovRatio: proporción de palabras desconocidas', () => {
  const wi = { [OOV_TOKEN]: 1, hola: 2 };
  assert.equal(oovRatio(['hola', 'x', 'y', 'hola'], wi), 0.5);
  assert.equal(oovRatio([], wi), 1);
});
