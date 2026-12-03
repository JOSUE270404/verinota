// worker.js — Web Worker de VeriNota: carga el modelo, predice y explica.
// Worker clásico: TF.js se carga desde CDN con importScripts (el hilo principal nunca carga TF.js)
// y el tokenizador compartido se importa como ES module con import() dinámico.

const TFJS_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
const MODEL_VERSION = 2; // cambiar al reentrenar: el modelo se sirve con caché "immutable"
const MODEL_BASE = new URL('../model/', self.location.href);
const MAX_CANDIDATOS = 40; // palabras que se prueban en la oclusión
const TOP_INFLUYENTES = 5; // por cada dirección

// Palabras funcionales que no se proponen como "influyentes" (sí entran al modelo).
const STOPWORDS = new Set(('a al algo algunas algunos ante antes aquí así aun aunque cada como con contra cual cuando de del '
  + 'desde donde dos el él ella ellas ellos en entre era eran es esa esas ese eso esos esta está estaba estado están este '
  + 'esto estos estas fue fueron ha había han hasta hay la las le les lo los más mas me mi mis mucho muy ni no nos o otra '
  + 'otras otro otros para pero por porque pues que qué se sea ser si sí sido sin sobre son su sus también tan tanto te '
  + 'tiene tienen todo todos toda todas tras tu un una uno unos unas y ya yo').split(' '));

let tok = null;  // módulo tokenizer.js
let model = null;
let meta = null; // contenido de tokenizer.json
let backend = null;

async function cargar() {
  const t0 = performance.now();
  importScripts(TFJS_URL);
  tok = await import('./tokenizer.js');

  // Backend webgl con respaldo a cpu: en algunos navegadores no hay WebGL dentro de workers.
  let ok = false;
  try { ok = await tf.setBackend('webgl'); } catch { ok = false; }
  if (!ok) await tf.setBackend('cpu');
  await tf.ready();
  backend = tf.getBackend();
  if (backend !== 'webgl') console.warn(`[VeriNota] WebGL no disponible en el worker; se usa ${backend}`);

  const [m, metaRes] = await Promise.all([
    tf.loadLayersModel(new URL(`model.json?v=${MODEL_VERSION}`, MODEL_BASE).href),
    fetch(new URL(`tokenizer.json?v=${MODEL_VERSION}`, MODEL_BASE)),
  ]);
  if (!metaRes.ok) throw new Error(`No se pudo leer tokenizer.json (${metaRes.status})`);
  model = m;
  meta = await metaRes.json();
  const tCarga = performance.now() - t0;

  // Warm-up con tensores de ceros para las DOS formas que se usan: [1, L] y [LOTE, L].
  // En WebGL dentro del worker, la primera ejecución de una forma nueva compila shaders
  // y se observó que puede devolver valores incorrectos (ver bitácora, error #6).
  const t1 = performance.now();
  for (let i = 0; i < 2; i++) {
    tf.tidy(() => model.predict(tf.zeros([1, meta.maxLen], 'int32')).dataSync());
    tf.tidy(() => model.predict(tf.zeros([MAX_CANDIDATOS, meta.maxLen], 'int32')).dataSync());
  }
  const tWarmup = performance.now() - t1;

  // Autoprueba: la misma fila debe dar lo mismo sola que dentro del lote.
  const autoprueba = await verificarLote();
  if (!autoprueba.ok && backend !== 'cpu') {
    console.warn(`[VeriNota] El lote en ${backend} no coincide (dif ${autoprueba.dif}); se cambia a cpu`);
    await tf.setBackend('cpu');
    backend = tf.getBackend();
    tf.tidy(() => model.predict(tf.zeros([MAX_CANDIDATOS, meta.maxLen], 'int32')).dataSync());
  }

  return {
    backend,
    autoprueba,
    tiempos: { carga: redondear(tCarga), warmup: redondear(tWarmup) },
    maxLen: meta.maxLen,
    maxWords: meta.maxWords,
    embedding: meta.embedding,
    relleno: meta.relleno,
    fecha: meta.fecha,
    metricas: meta.metricas,
    numTensors: tf.memory().numTensors,
  };
}

async function verificarLote() {
  const L = meta.maxLen;
  const filas = [];
  for (let k = 0; k < MAX_CANDIDATOS; k++) {
    const v = new Int32Array(L);
    for (let i = 0; i < L; i++) v[i] = 2 + ((i * 7 + k * 13) % (meta.maxWords - 2));
    filas.push(v);
  }
  const sueltas = filas.slice(0, 3).map((v) => predecirFilas(v, 1)[0]);
  const lote = predecirFilas(aplanar(filas), MAX_CANDIDATOS);
  const dif = Math.max(...sueltas.map((s, i) => Math.abs(s - lote[i])));
  return { ok: dif < 1e-3, dif: Math.round(dif * 1e6) / 1e6 };
}

function aplanar(filas) {
  const L = meta.maxLen;
  const flat = new Int32Array(filas.length * L);
  filas.forEach((v, i) => flat.set(v, i * L));
  return flat;
}

function redondear(ms) {
  return Math.round(ms * 10) / 10;
}

function predecirFilas(flat, filas) {
  return tf.tidy(() => Array.from(
    model.predict(tf.tensor2d(flat, [filas, meta.maxLen], 'int32')).dataSync(),
  ));
}

function analizar(texto, opciones = {}) {
  if (!model) throw new Error('El modelo no está cargado');
  const L = meta.maxLen;
  const relleno = meta.relleno || 'ceros';

  // ---- Predicción ----
  const t0 = performance.now();
  const words = tok.toWords(texto);
  const usadas = words.slice(0, L); // el modelo solo ve el inicio del texto
  const base = tok.encode(words, meta.wordIndex, L, { relleno });
  const [p] = predecirFilas(base, 1);
  const tPred = performance.now() - t0;

  // ---- Explicación por oclusión ----
  const t1 = performance.now();
  const freq = new Map();
  for (const w of usadas) {
    // Se excluyen palabras funcionales, marcadores internos (<num>) y palabras fuera del vocabulario.
    if (STOPWORDS.has(w) || w.length < 3 || w.startsWith('<') || meta.wordIndex[w] === undefined) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const candidatos = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, MAX_CANDIDATOS)
    .map(([w]) => w);

  // Una variante por palabra: todas sus apariciones se cambian por <OOV>.
  const variantes = candidatos.map((w) => {
    const id = meta.wordIndex[w];
    const v = base.slice();
    for (let i = 0; i < L; i++) if (v[i] === id) v[i] = tok.OOV_ID;
    return v;
  });

  let probs = [];
  if (variantes.length) {
    if (opciones.modo === 'sueltas') {
      // Versión lenta, solo para medir: una predicción por palabra.
      probs = variantes.map((v) => predecirFilas(v, 1)[0]);
    } else {
      // Todas las variantes en un solo batch de forma FIJA [40, maxLen]: las filas que sobran
      // se rellenan con el texto original. Así siempre se reutilizan los shaders del warm-up.
      const filas = [...variantes];
      while (filas.length < MAX_CANDIDATOS) filas.push(base);
      probs = predecirFilas(aplanar(filas), MAX_CANDIDATOS).slice(0, variantes.length);
    }
  }
  const deltas = candidatos.map((palabra, i) => ({
    palabra,
    delta: Math.round((p - probs[i]) * 10000) / 10000,
    apariciones: freq.get(palabra),
  }));
  const influyentes = {
    falsa: deltas.filter((d) => d.delta > 0.001).sort((a, b) => b.delta - a.delta).slice(0, TOP_INFLUYENTES),
    confiable: deltas.filter((d) => d.delta < -0.001).sort((a, b) => a.delta - b.delta).slice(0, TOP_INFLUYENTES),
  };
  const tExp = performance.now() - t1;

  return {
    p,
    tokens: words.length,
    truncado: words.length > L,
    maxLen: L,
    oov: tok.oovRatio(usadas, meta.wordIndex),
    influyentes,
    candidatos: candidatos.length,
    modo: opciones.modo === 'sueltas' ? 'sueltas' : 'batch',
    ...(opciones.depurar ? { deltas, probs } : {}),
    tiempos: { prediccion: redondear(tPred), explicacion: redondear(tExp) },
    backend,
    numTensors: tf.memory().numTensors,
  };
}

self.onmessage = async (e) => {
  const { id, tipo, texto, opciones } = e.data || {};
  try {
    let resultado;
    if (tipo === 'cargar') resultado = await cargar();
    else if (tipo === 'analizar') resultado = analizar(texto, opciones);
    else if (tipo === 'memoria') resultado = { numTensors: tf.memory().numTensors, numBytes: tf.memory().numBytes };
    else throw new Error(`Mensaje desconocido: ${tipo}`);
    self.postMessage({ id, ok: true, resultado });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err?.message || err) });
  }
};
