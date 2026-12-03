// decision.js — Combina la probabilidad del modelo con los indicadores de redacción
// y decide una de las tres categorías. Los umbrales se exportan para las pruebas.

export const PESO_MODELO = 0.8;
export const PESO_RIESGO = 0.2;
export const UMBRAL_FALSA = 0.62;
export const UMBRAL_CONFIABLE = 0.38;
export const MIN_PALABRAS_COMPLETO = 50;
export const CONFIANZA_ALTA = 0.3;
export const CONFIANZA_MEDIA = 0.15;

export const CATEGORIAS = {
  falsa: {
    id: 'falsa',
    etiqueta: 'Posiblemente falsa',
    descripcion: 'El texto se parece a las noticias falsas del corpus de entrenamiento.',
  },
  confiable: {
    id: 'confiable',
    etiqueta: 'Posiblemente confiable',
    descripcion: 'El texto tiene la redacción típica de las noticias verdaderas.',
  },
  verificar: {
    id: 'verificar',
    etiqueta: 'Información que requiere verificación',
    descripcion: 'No hay señales claras: contrasta la noticia con otras fuentes.',
  },
};

const limitar = (x) => Math.min(1, Math.max(0, Number(x) || 0));

/** score = 0.8·p + 0.2·riesgo, redondeado a 4 decimales para evitar errores de punto flotante. */
export function combinarScore(p, riesgo) {
  return Math.round((PESO_MODELO * limitar(p) + PESO_RIESGO * limitar(riesgo)) * 10000) / 10000;
}

export function categoriaPorScore(score) {
  if (score >= UMBRAL_FALSA) return 'falsa';
  if (score <= UMBRAL_CONFIABLE) return 'confiable';
  return 'verificar';
}

export function nivelConfianza(score) {
  // Redondeo: |0.8 − 0.5| da 0.30000000000000004 y caería en "alta" por error.
  const d = Math.round(Math.abs(score - 0.5) * 10000) / 10000;
  if (d > CONFIANZA_ALTA) return 'alta';
  if (d > CONFIANZA_MEDIA) return 'media';
  return 'baja';
}

/**
 * @param {{ p: number, riesgo: number, palabras: number }} entrada
 * @returns {{ score: number, categoria: 'falsa'|'confiable'|'verificar', confianza: 'alta'|'media'|'baja', incompleto: boolean }}
 */
export function decidir({ p, riesgo, palabras }) {
  const score = combinarScore(p, riesgo);
  const incompleto = !(palabras >= MIN_PALABRAS_COMPLETO);
  return {
    score,
    categoria: incompleto ? 'verificar' : categoriaPorScore(score),
    confianza: incompleto ? 'baja' : nivelConfianza(score),
    incompleto,
  };
}

/** ['a', 'b', 'c'] → 'a, b y c' (usa "e" antes de i/hi). */
export function unirLista(items) {
  if (items.length <= 1) return items.join('');
  const ultimo = items[items.length - 1];
  const conj = /^['"«]?h?i(?![aeiouáéíóú])/i.test(ultimo) ? 'e' : 'y';
  return `${items.slice(0, -1).join(', ')} ${conj} ${ultimo}`;
}

/**
 * Texto final que explica el resultado a partir de las palabras influyentes (A)
 * y los indicadores de redacción (B).
 */
export function generarExplicacion({ p, influyentes = { falsa: [], confiable: [] }, indicadores = [], incompleto = false }) {
  const partes = [];
  const pct = Math.round(limitar(p) * 100);
  partes.push(`El modelo estima un ${pct} % de probabilidad de patrones de noticia falsa.`);

  const lista = p >= 0.5 ? influyentes.falsa : influyentes.confiable;
  const top = (lista || []).slice(0, 3).map((w) => `'${w.palabra}'`);
  if (top.length === 1) partes.push(`La palabra que más influyó fue ${top[0]}.`);
  else if (top.length > 1) partes.push(`Las palabras que más influyeron fueron ${unirLista(top)}.`);

  const riesgos = indicadores.filter((i) => i.detectado && i.tipo === 'riesgo').map((i) => i.frase);
  if (riesgos.length) partes.push(`También se detectó: ${unirLista(riesgos)}.`);

  const positivos = indicadores.filter((i) => i.detectado && i.tipo === 'positivo').map((i) => i.frase);
  if (positivos.length) partes.push(`A su favor: ${unirLista(positivos)}.`);

  if (incompleto) partes.push('Como el texto es corto, el resultado se marca como "Requiere verificación".');
  return partes.join(' ');
}
