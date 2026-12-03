// tokenizer.js — Tokenizador de VeriNota.
// ES module puro (sin DOM): se importa desde Node (entrenamiento y pruebas)
// y desde el Web Worker (inferencia). Así el texto se procesa exactamente igual en ambos lados.

export const PAD_ID = 0;
export const OOV_ID = 1;
export const OOV_TOKEN = '<oov>';
export const NUM_TOKEN = '<num>';
export const DEFAULT_MAX_WORDS = 4000;
export const DEFAULT_MAX_LEN = 300;

const URL_RE = /(?:https?:\/\/|www\.)\S+/gi;
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const HTML_TAG_RE = /<\/?[a-z][^>]*>/gi;
const HTML_ENTITY_RE = /&(?:[a-z]+|#\d+);/gi;
const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu;
const DIGITS_RE = /\d+(?:[.,]\d+)*/g;
// Todo lo que no sea letra (incluye acentos y ñ) ni el marcador <num> se vuelve espacio.
const NON_WORD_RE = /[^\p{L}\s]/gu;
const NUM_PLACEHOLDER = ' qqnumqq ';

/**
 * Normaliza un texto: minúsculas, sin URLs, correos, HTML ni emojis;
 * dígitos → "<num>", signos → espacio. Conserva acentos y ñ.
 * @param {string} text
 * @returns {string}
 */
export function clean(text) {
  if (typeof text !== 'string') return '';
  let t = text.normalize('NFC').toLowerCase();
  t = t.replace(HTML_TAG_RE, ' ');
  t = t.replace(HTML_ENTITY_RE, ' ');
  t = t.replace(URL_RE, ' ');
  t = t.replace(EMAIL_RE, ' ');
  t = t.replace(EMOJI_RE, ' ');
  t = t.replace(DIGITS_RE, NUM_PLACEHOLDER);
  t = t.replace(NON_WORD_RE, ' ');
  t = t.replace(/qqnumqq/g, NUM_TOKEN);
  return t.replace(/\s+/g, ' ').trim();
}

/**
 * Limpia y separa en palabras.
 * @param {string} text
 * @returns {string[]}
 */
export function toWords(text) {
  const c = clean(text);
  return c ? c.split(' ') : [];
}

/**
 * Construye el índice de vocabulario con las palabras más frecuentes.
 * id 0 = padding, id 1 = <OOV>; las palabras empiezan en 2.
 * @param {string[]} docs textos crudos
 * @param {number} maxWords tamaño total del vocabulario (incluye padding y OOV)
 * @returns {Record<string, number>}
 */
export function fitWordIndex(docs, maxWords = DEFAULT_MAX_WORDS) {
  const counts = new Map();
  for (const doc of docs) {
    for (const w of toWords(doc)) counts.set(w, (counts.get(w) || 0) + 1);
  }
  // Orden estable: frecuencia descendente y, en empate, alfabético.
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const wordIndex = { [OOV_TOKEN]: OOV_ID };
  let id = 2;
  for (const [w] of sorted) {
    if (id >= maxWords) break;
    if (w === OOV_TOKEN) continue;
    wordIndex[w] = id++;
  }
  return wordIndex;
}

/**
 * Convierte palabras en ids con longitud fija. Los textos largos se truncan (se conserva el inicio).
 *
 * Relleno de los textos cortos:
 *  - 'ceros'   → padding con 0 al final (comportamiento clásico).
 *  - 'repetir' → se repiten las palabras del texto hasta llenar maxLen.
 *    Con GlobalAveragePooling1D el padding entra en el promedio y el modelo aprende
 *    "texto corto = falsa" (en el corpus las falsas son más cortas). Repitiendo, el promedio
 *    representa el contenido y no la longitud. Es el modo que usa el modelo de VeriNota.
 * @param {string[]} words
 * @param {Record<string, number>} wordIndex
 * @param {number} maxLen
 * @param {{ relleno?: 'ceros' | 'repetir' }} [opciones]
 * @returns {Int32Array}
 */
export function encode(words, wordIndex, maxLen = DEFAULT_MAX_LEN, { relleno = 'ceros' } = {}) {
  const out = new Int32Array(maxLen); // ya viene lleno de ceros (padding)
  const n = Math.min(words.length, maxLen);
  for (let i = 0; i < n; i++) {
    const id = wordIndex[words[i]];
    out[i] = id === undefined ? OOV_ID : id;
  }
  if (relleno === 'repetir' && n > 0) {
    for (let i = n; i < maxLen; i++) out[i] = out[i % n];
  }
  return out;
}

/**
 * Proporción de palabras desconocidas (útil para detectar otro idioma).
 * @param {string[]} words
 * @param {Record<string, number>} wordIndex
 * @returns {number} 0–1
 */
export function oovRatio(words, wordIndex) {
  if (!words.length) return 1;
  let oov = 0;
  for (const w of words) if (wordIndex[w] === undefined) oov++;
  return oov / words.length;
}
