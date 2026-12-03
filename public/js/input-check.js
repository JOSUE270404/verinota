// input-check.js — Validación de la entrada antes de mandarla al worker.

export const MIN_PALABRAS_BLOQUEO = 20;
export const MIN_PALABRAS_COMPLETO = 50;
export const MAX_PALABRAS = 3000;
export const MAX_CARACTERES = 25000;
export const MAX_OOV = 0.7;

export const MENSAJES = {
  vacio: 'Pega el texto de una noticia para analizarla',
  corto: 'El texto es muy corto, agrega al menos 20 palabras',
  incompleto: 'El texto tiene menos de 50 palabras, así que el resultado siempre será "Requiere verificación". Agrega más contenido para un análisis más confiable.',
  extenso: 'El texto es muy extenso (más de 3000 palabras o 25 000 caracteres): se analizó el inicio del texto.',
  truncado: (n) => `Se analizó el inicio del texto: el modelo solo usa las primeras ${n} palabras.`,
  vocabulario: 'No se reconoce suficiente vocabulario en español para analizar este texto',
};

/**
 * Cuenta las palabras "reales" (con al menos una letra o dígito).
 * @param {string} texto
 */
export function contarPalabras(texto) {
  if (typeof texto !== 'string') return 0;
  return (texto.match(/\S+/g) || []).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/**
 * @param {string} texto
 * @returns {{ ok: boolean, codigo: string, mensaje?: string, palabras: number,
 *            incompleto: boolean, avisos: { codigo: string, mensaje: string }[] }}
 */
export function validarEntrada(texto) {
  const t = typeof texto === 'string' ? texto : '';
  if (!t.trim()) {
    return { ok: false, codigo: 'vacio', mensaje: MENSAJES.vacio, palabras: 0, incompleto: true, avisos: [] };
  }
  const palabras = contarPalabras(t);
  if (palabras < MIN_PALABRAS_BLOQUEO) {
    return { ok: false, codigo: 'corto', mensaje: MENSAJES.corto, palabras, incompleto: true, avisos: [] };
  }
  const avisos = [];
  const incompleto = palabras < MIN_PALABRAS_COMPLETO;
  if (incompleto) avisos.push({ codigo: 'incompleto', mensaje: MENSAJES.incompleto });
  if (palabras > MAX_PALABRAS || t.length > MAX_CARACTERES) avisos.push({ codigo: 'extenso', mensaje: MENSAJES.extenso });
  return { ok: true, codigo: 'ok', palabras, incompleto, avisos };
}

/**
 * ¿Hay suficiente vocabulario conocido? (otro idioma o puros símbolos → no)
 * @param {number} oov proporción de palabras desconocidas, 0–1
 */
export function vocabularioSuficiente(oov) {
  return Number.isFinite(oov) && oov <= MAX_OOV;
}
