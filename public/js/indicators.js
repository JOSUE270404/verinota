// indicators.js — Indicadores de redacción (reglas, sin modelo).
// Cada indicador devuelve { id, tipo, detectado, peso, mensaje, frase, evidencia }.
//   tipo 'riesgo'   → si se detecta, suma su peso al riesgo.
//   tipo 'positivo' → si se detecta, resta (peso negativo).
// riesgo final = suma de pesos detectados, limitada a 0–1.

const SENSACIONALISTAS = [
  'urgente', 'impactante', 'no lo vas a creer', 'no vas a creer', 'milagro', 'milagroso', 'milagrosa',
  'lo que no quieren que sepas', 'no quieren que sepas', '100% real', '100 % real', 'increíble', 'increible',
  'escándalo', 'escandaloso', 'alerta máxima', 'te sorprenderá', 'nadie te lo dice', 'nadie habla de esto',
  'los medios no', 'ocultan', 'nos ocultan', 'la verdad oculta', 'cura definitiva',
  'confirmado al 100', 'aterrador', 'insólito', 'antes de que lo borren', 'antes de que lo eliminen',
];

const LLAMADOS_COMPARTIR = [
  'compártelo', 'compartelo', 'compártela', 'compártanlo', 'compartan', 'comparte este', 'comparte esta',
  'reenvía', 'reenvia', 'reenvíalo', 'reenvíen', 'difunde', 'difúndelo', 'difundan', 'pásalo', 'pasalo',
  'pásala', 'que todos se enteren', 'hazlo viral', 'viralízalo', 'a todos tus contactos',
];

const ATRIBUCION = [
  'según', 'informó', 'informaron', 'de acuerdo con', 'declaró', 'declararon', 'afirmó', 'señaló',
  'indicó', 'explicó', 'anunció', 'reportó', 'detalló', 'precisó', 'comunicado', 'en conferencia',
];

const INSTITUCIONES = [
  'secretaría de', 'secretaria de', 'ministerio de', 'instituto', 'universidad', 'comisión nacional',
  'banco de méxico', 'banxico', 'suprema corte', 'senado', 'cámara de diputados', 'congreso de',
  'organización mundial', 'naciones unidas', 'onu', 'oms', 'ops', 'inegi', 'imss', 'issste', 'cofepris',
  'unam', 'ipn', 'conacyt', 'conahcyt', 'fiscalía', 'ine', 'cdc', 'fda', 'servicio meteorológico',
  'protección civil', 'gobierno de', 'ayuntamiento', 'presidencia', 'hospital', 'cruz roja', 'unicef',
];

const MESES = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre';
const DIAS = 'lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo';

const LUGARES = [
  'méxico', 'mexico', 'cdmx', 'ciudad de', 'estado de', 'municipio de', 'aguascalientes', 'baja california',
  'campeche', 'chiapas', 'chihuahua', 'coahuila', 'colima', 'durango', 'guanajuato', 'guerrero', 'hidalgo',
  'jalisco', 'michoacán', 'michoacan', 'morelos', 'nayarit', 'nuevo león', 'oaxaca', 'puebla', 'querétaro',
  'quintana roo', 'san luis potosí', 'sinaloa', 'sonora', 'tabasco', 'tamaulipas', 'tlaxcala', 'veracruz',
  'yucatán', 'zacatecas', 'monterrey', 'guadalajara', 'estados unidos', 'españa', 'argentina', 'colombia',
  'chile', 'perú', 'venezuela', 'brasil', 'canadá', 'china', 'rusia', 'europa', 'madrid', 'washington',
];

// Siglas comunes que no cuentan como "gritar en mayúsculas".
const SIGLAS = new Set(['COVID', 'UNAM', 'INEGI', 'ISSSTE', 'COFEPRIS', 'CONACYT', 'CONAHCYT', 'IMSS', 'CDMX',
  'OMS', 'ONU', 'UNICEF', 'PEMEX', 'BANXICO', 'SARS', 'FIFA', 'NASA', 'OTAN']);

export const PESOS = {
  mayusculas: 0.15,
  exclamaciones: 0.15,
  sensacionalista: 0.25,
  compartir: 0.2,
  sinFuente: 0.15,
  sinDatos: 0.1,
  fuenteOficial: -0.15,
  datosConcretos: -0.1,
  tonoNeutral: -0.1,
};

function escapar(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Una sola expresión regular por lista, compilada UNA vez al cargar el módulo.
// (Antes se creaba un RegExp por frase en cada análisis: ~150 regex, 170 ms la primera vez.)
// Frases completas (no dentro de otra palabra); las más largas primero para que
// "nos ocultan" gane sobre "ocultan".
function compilar(lista) {
  const alternativas = [...lista].sort((a, b) => b.length - a.length).map(escapar).join('|');
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternativas})(?![\\p{L}])`, 'giu');
}

const RE = {
  sensacionalistas: compilar(SENSACIONALISTAS),
  compartir: compilar(LLAMADOS_COMPARTIR),
  atribucion: compilar(ATRIBUCION),
  instituciones: compilar(INSTITUCIONES),
  lugares: compilar(LUGARES),
  fecha: new RegExp(`\\b\\d{1,2}\\s+de\\s+(${MESES})\\b|\\b(${MESES})\\s+de\\s+\\d{4}\\b|\\b(${DIAS})\\b|\\b(19|20)\\d{2}\\b|\\b\\d{1,2}/\\d{1,2}/\\d{2,4}\\b`, 'iu'),
};

/** Frases encontradas, sin repetir, en el orden en que aparecen. */
function buscar(re, texto) {
  return [...new Set(Array.from(texto.matchAll(re), (m) => m[0].toLowerCase()))];
}

function ind(id, tipo, detectado, mensaje, frase, evidencia = []) {
  return { id, tipo, detectado, peso: PESOS[id], mensaje, frase, evidencia };
}

/**
 * @param {string} texto texto crudo (con mayúsculas y signos originales)
 * @returns {{ indicadores: ReturnType<typeof ind>[], riesgo: number }}
 */
export function analizarIndicadores(texto) {
  const t = typeof texto === 'string' ? texto.normalize('NFC') : '';
  const lower = t.toLowerCase();

  // Mayúsculas
  // Siglas conocidas (IMSS, COVID…) y palabras cortas en mayúsculas AISLADAS no cuentan;
  // en una racha ("NO LO VAS A CREER") sí, porque eso es gritar.
  const esMayus = (c) => c !== c.toLowerCase() && c === c.toUpperCase();
  const palabras = t.match(/\p{L}+/gu) || [];
  const gritada = palabras.map((w) => w === w.toUpperCase() && w !== w.toLowerCase() && !SIGLAS.has(w));
  let nLetras = 0;
  let mayus = 0;
  const palabrasGritadas = [];
  palabras.forEach((w, i) => {
    nLetras += w.length;
    if (gritada[i]) {
      const enRacha = gritada[i - 1] || gritada[i + 1];
      if (w.length >= 5 || enRacha) {
        mayus += w.length;
        if (w.length >= 5) palabrasGritadas.push(w);
      }
      return; // sigla corta aislada: no cuenta
    }
    if (SIGLAS.has(w)) return; // sigla conocida

    for (const c of w) if (esMayus(c)) mayus++;
  });
  const propMayus = nLetras ? mayus / nLetras : 0;
  const hayMayus = propMayus > 0.15 || palabrasGritadas.length >= 3;

  // Exclamaciones
  const nExcl = (t.match(/[!¡]/g) || []).length;
  const hayExcl = /[!¡]{2,}/.test(t) || nExcl >= 3;

  const sensacionalistas = buscar(RE.sensacionalistas, lower);
  const compartir = buscar(RE.compartir, lower);
  const atribuciones = buscar(RE.atribucion, lower);
  const instituciones = buscar(RE.instituciones, lower);

  const hayFecha = RE.fecha.test(lower);
  const hayCifra = /\d/.test(t);
  const lugares = buscar(RE.lugares, lower);
  const tiposDato = [hayFecha, hayCifra, lugares.length > 0].filter(Boolean).length;

  const sinFuente = atribuciones.length === 0 && instituciones.length === 0;
  const fuenteOficial = atribuciones.length > 0 && instituciones.length > 0;
  const estiloAlarmista = hayMayus || hayExcl || sensacionalistas.length > 0 || compartir.length > 0;

  const cita = (arr, n = 3) => arr.slice(0, n).map((s) => `"${s}"`).join(', ');

  const indicadores = [
    ind('mayusculas', 'riesgo', hayMayus,
      `Uso excesivo de mayúsculas (${Math.round(propMayus * 100)} % de las letras${palabrasGritadas.length ? `; palabras como ${cita(palabrasGritadas)}` : ''}).`,
      'uso excesivo de mayúsculas', palabrasGritadas.slice(0, 5)),
    ind('exclamaciones', 'riesgo', hayExcl,
      `Signos de exclamación repetidos (${nExcl} en total).`,
      'signos de exclamación repetidos'),
    ind('sensacionalista', 'riesgo', sensacionalistas.length > 0,
      `Lenguaje sensacionalista: ${cita(sensacionalistas)}.`,
      `lenguaje sensacionalista (${cita(sensacionalistas, 2)})`, sensacionalistas),
    ind('compartir', 'riesgo', compartir.length > 0,
      `Pide compartir el mensaje: ${cita(compartir)}.`,
      'pide compartir el mensaje', compartir),
    ind('sinFuente', 'riesgo', sinFuente,
      'No cita ninguna fuente: no aparece "según", "informó", "de acuerdo con" ni una institución.',
      'no cita ninguna fuente'),
    ind('sinDatos', 'riesgo', tiposDato === 0,
      'No incluye fechas, cifras ni lugares que se puedan verificar.',
      'no incluye datos verificables'),
    ind('fuenteOficial', 'positivo', fuenteOficial,
      `Atribuye la información a una fuente (${cita(instituciones, 2)}).`,
      'cita una fuente institucional', instituciones),
    ind('datosConcretos', 'positivo', tiposDato >= 2,
      `Incluye datos concretos: ${[hayFecha && 'fechas', hayCifra && 'cifras', lugares.length && 'lugares'].filter(Boolean).join(', ')}.`,
      'incluye fechas, cifras o lugares concretos'),
    ind('tonoNeutral', 'positivo', !estiloAlarmista,
      'Tono neutral: sin mayúsculas excesivas, exclamaciones ni frases alarmistas.',
      'tiene un tono neutral'),
  ];

  const suma = indicadores.filter((i) => i.detectado).reduce((s, i) => s + i.peso, 0);
  const riesgo = Math.round(Math.min(1, Math.max(0, suma)) * 1000) / 1000;
  return { indicadores, riesgo };
}
