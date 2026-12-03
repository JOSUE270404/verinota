// train.mjs — Entrena el modelo de VeriNota con el Spanish Fake News Corpus.
// Uso: npm run train
//   Variables opcionales: EMB=24 MAXLEN=300 MAXWORDS=4000 EPOCHS=40 SEED=42
//   EXPERIMENTOS=1 → prueba las configuraciones del plan y elige la mejor por validación.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as tf from '@tensorflow/tfjs';
import { toWords, fitWordIndex, encode } from '../public/js/tokenizer.js';

const require = createRequire(import.meta.url);
const XLSX = require('xlsx');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'training', 'data');
const MODEL_DIR = path.join(ROOT, 'public', 'model');
const REPORT = path.join(ROOT, 'training', 'report.json');

const SEED = Number(process.env.SEED ?? 42);
const EPOCHS = Number(process.env.EPOCHS ?? 40);
const BATCH = 32;
const LR = 0.002;
const PATIENCE = 5;
const RELLENO = process.env.RELLENO ?? 'repetir'; // ver encode() en tokenizer.js

// ---------- Gradiente rápido para la capa Embedding ----------
// En el backend CPU de TF.js (JS puro), el gradiente de gather usa unsortedSegmentSum,
// que recorre las 4000 palabras del vocabulario una por una en cada batch:
// medido ≈140 s por batch. Con scatterND (que suma los índices repetidos) baja a ≈0.5 s
// y el resultado es idéntico (diferencia máxima 0 en la prueba de verificación).
// Solo aplica al entrenamiento; la inferencia en el navegador no calcula gradientes.
tf.registerGradient({
  kernelName: 'GatherV2',
  inputsToSave: ['x', 'indices'],
  gradFunc: (dy, saved, attrs) => {
    const [x, indices] = saved;
    if ((attrs.axis ?? 0) !== 0 || (attrs.batchDims ?? 0) !== 0 || x.shape.length !== 2) {
      throw new Error('Gradiente de gather optimizado solo para axis 0 sobre matrices 2D');
    }
    return {
      x: () => tf.scatterND(tf.reshape(indices, [-1, 1]), tf.reshape(dy, [-1, x.shape[1]]), x.shape),
      indices: () => tf.zerosLike(indices),
    };
  },
});

// ---------- Utilidades ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleIdx(n, rnd) {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return idx;
}

// Lee un campo sin importar mayúsculas/minúsculas (test.xlsx usa CATEGORY, TEXT…).
function field(row, name) {
  const key = Object.keys(row).find((k) => k.trim().toLowerCase() === name.toLowerCase());
  return key === undefined ? undefined : row[key];
}

// Fake → 1, True → 0. En test.xlsx la categoría viene como booleano (false = falsa).
function toLabel(v) {
  if (typeof v === 'boolean') return v ? 0 : 1;
  const s = String(v).trim().toLowerCase();
  if (s === 'fake' || s === 'false') return 1;
  if (s === 'true') return 0;
  throw new Error(`Etiqueta desconocida: ${v}`);
}

function loadSplit(name) {
  const file = path.join(DATA, `${name}.xlsx`);
  if (!fs.existsSync(file)) return null;
  const wb = XLSX.readFile(file);
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
  const texts = [];
  const labels = [];
  for (const r of rows) {
    const head = String(field(r, 'Headline') ?? '').trim();
    const body = String(field(r, 'Text') ?? '').trim();
    if (!head && !body) continue;
    texts.push(head ? `${head}. ${body}` : body);
    labels.push(toLabel(field(r, 'Category')));
  }
  return { texts, labels };
}

function toTensors(split, wordIndex, maxLen) {
  const n = split.texts.length;
  const x = new Int32Array(n * maxLen);
  split.texts.forEach((t, i) => x.set(encode(toWords(t), wordIndex, maxLen, { relleno: RELLENO }), i * maxLen));
  return {
    x: tf.tensor2d(x, [n, maxLen], 'int32'),
    y: tf.tensor2d(Float32Array.from(split.labels), [n, 1]),
  };
}

function buildModel({ maxWords, emb, maxLen }) {
  const model = tf.sequential();
  model.add(tf.layers.embedding({
    inputDim: maxWords, outputDim: emb, inputLength: maxLen,
    embeddingsInitializer: tf.initializers.randomUniform({ minval: -0.05, maxval: 0.05, seed: SEED }),
    name: 'embedding',
  }));
  model.add(tf.layers.globalAveragePooling1d({ name: 'promedio' }));
  model.add(tf.layers.dense({
    units: 16, activation: 'relu', name: 'oculta',
    kernelInitializer: tf.initializers.glorotUniform({ seed: SEED + 1 }),
  }));
  model.add(tf.layers.dropout({ rate: 0.3, seed: SEED + 2, name: 'dropout' }));
  model.add(tf.layers.dense({
    units: 1, activation: 'sigmoid', name: 'salida',
    kernelInitializer: tf.initializers.glorotUniform({ seed: SEED + 3 }),
  }));
  model.compile({ optimizer: tf.train.adam(LR), loss: 'binaryCrossentropy', metrics: ['accuracy'] });
  return model;
}

function metrics(model, data, threshold = 0.5) {
  const probs = tf.tidy(() => model.predict(data.x).dataSync());
  const y = data.y.dataSync();
  let tp = 0, tn = 0, fp = 0, fn = 0;
  for (let i = 0; i < y.length; i++) {
    const pred = probs[i] >= threshold ? 1 : 0;
    if (pred === 1 && y[i] === 1) tp++;
    else if (pred === 0 && y[i] === 0) tn++;
    else if (pred === 1 && y[i] === 0) fp++;
    else fn++;
  }
  const accuracy = (tp + tn) / y.length;
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const r = (v) => Math.round(v * 10000) / 10000;
  return {
    n: y.length,
    accuracy: r(accuracy), precision: r(precision), recall: r(recall), f1: r(f1),
    // Clase positiva = falsa. Filas = real, columnas = predicho.
    matrizConfusion: { realFalsa: { predFalsa: tp, predConfiable: fn }, realConfiable: { predFalsa: fp, predConfiable: tn } },
  };
}

async function trainOne(cfg, splits) {
  const t0 = Date.now();
  const wordIndex = fitWordIndex(splits.train.texts, cfg.maxWords); // solo con train
  const train = toTensors(splits.train, wordIndex, cfg.maxLen);
  const val = toTensors(splits.val, wordIndex, cfg.maxLen);
  const test = toTensors(splits.test, wordIndex, cfg.maxLen);

  const model = buildModel(cfg);
  const rnd = mulberry32(SEED);
  const historia = [];
  let best = { valLoss: Infinity, epoch: -1, weights: null };
  let waited = 0;

  for (let epoch = 1; epoch <= EPOCHS; epoch++) {
    // Barajado con semilla fija para que el entrenamiento sea reproducible.
    const order = tf.tensor1d(shuffleIdx(train.y.shape[0], rnd), 'int32');
    const xs = tf.gather(train.x, order);
    const ys = tf.gather(train.y, order);
    const h = await model.fit(xs, ys, {
      epochs: 1, batchSize: BATCH, shuffle: false, validationData: [val.x, val.y], verbose: 0,
    });
    tf.dispose([order, xs, ys]);
    const e = {
      epoch,
      loss: +h.history.loss[0].toFixed(4),
      acc: +h.history.acc[0].toFixed(4),
      valLoss: +h.history.val_loss[0].toFixed(4),
      valAcc: +h.history.val_acc[0].toFixed(4),
    };
    historia.push(e);
    console.log(`  época ${String(epoch).padStart(2)}  loss ${e.loss}  acc ${e.acc}  val_loss ${e.valLoss}  val_acc ${e.valAcc}`);

    if (e.valLoss < best.valLoss - 1e-4) {
      if (best.weights) tf.dispose(best.weights);
      best = { valLoss: e.valLoss, epoch, weights: model.getWeights().map((w) => w.clone()) };
      waited = 0;
    } else if (++waited >= PATIENCE) {
      console.log(`  early stopping: sin mejora en ${PATIENCE} épocas`);
      break;
    }
  }
  model.setWeights(best.weights); // restaurar los mejores pesos
  tf.dispose(best.weights);

  const result = {
    config: cfg,
    mejorEpoca: best.epoch,
    epocasEntrenadas: historia.length,
    segundos: Math.round((Date.now() - t0) / 100) / 10,
    validacion: metrics(model, val),
    test: metrics(model, test),
    entrenamiento: metrics(model, train),
    historia,
  };
  tf.dispose([train.x, train.y, val.x, val.y, test.x, test.y]);
  return { model, wordIndex, result };
}

async function exportModel(model) {
  fs.mkdirSync(MODEL_DIR, { recursive: true });
  await model.save(tf.io.withSaveHandler(async (artifacts) => {
    const wd = artifacts.weightData;
    const buf = Array.isArray(wd)
      ? Buffer.concat(wd.map((b) => Buffer.from(b)))
      : Buffer.from(wd);
    fs.writeFileSync(path.join(MODEL_DIR, 'weights.bin'), buf);
    const modelJson = {
      format: 'layers-model',
      generatedBy: `TensorFlow.js tfjs-layers v${tf.version.tfjs}`,
      convertedBy: null,
      modelTopology: artifacts.modelTopology,
      weightsManifest: [{ paths: ['weights.bin'], weights: artifacts.weightSpecs }],
    };
    fs.writeFileSync(path.join(MODEL_DIR, 'model.json'), JSON.stringify(modelJson));
    return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'JSON', weightDataBytes: buf.length } };
  }));
}

// ---------- Programa principal ----------
async function main() {
  await tf.setBackend('cpu');
  console.log(`TensorFlow.js ${tf.version.tfjs} · backend ${tf.getBackend()}`);

  const train = loadSplit('train');
  let val = loadSplit('development');
  const test = loadSplit('test');
  if (!train || !test) throw new Error('Faltan training/data/train.xlsx o test.xlsx');
  if (!val) {
    // Sin development: separar el 15 % de train con semilla fija.
    const idx = shuffleIdx(train.texts.length, mulberry32(SEED));
    const cut = Math.round(idx.length * 0.15);
    const pick = (ids) => ({ texts: ids.map((i) => train.texts[i]), labels: ids.map((i) => train.labels[i]) });
    val = pick(idx.slice(0, cut));
    Object.assign(train, pick(idx.slice(cut)));
  }
  const count = (s) => `${s.texts.length} (falsas ${s.labels.filter((l) => l === 1).length})`;
  console.log(`train ${count(train)} · validación ${count(val)} · test ${count(test)}`);
  const splits = { train, val, test };

  const base = {
    emb: Number(process.env.EMB ?? 24),
    maxLen: Number(process.env.MAXLEN ?? 300),
    maxWords: Number(process.env.MAXWORDS ?? 4000),
  };
  // Orden del plan si no se alcanza la meta: Embedding 32 → maxLen 400 → 6000 palabras.
  const configs = process.env.EXPERIMENTOS
    ? [base,
      { ...base, emb: 32 },
      { ...base, emb: 32, maxLen: 400 },
      { ...base, emb: 32, maxLen: 400, maxWords: 6000 }]
    : [base];

  const runs = [];
  let chosen = null;
  for (const cfg of configs) {
    console.log(`\n▶ Embedding ${cfg.emb} · maxLen ${cfg.maxLen} · maxWords ${cfg.maxWords}`);
    const run = await trainOne(cfg, splits);
    const { validacion: v, test: t } = run.result;
    console.log(`  validación acc ${v.accuracy} · test acc ${t.accuracy} · F1 ${t.f1}`);
    runs.push(run.result);
    // Se elige por exactitud en VALIDACIÓN (elegir por test sería hacer trampa).
    if (!chosen || v.accuracy > chosen.result.validacion.accuracy) {
      if (chosen) chosen.model.dispose();
      chosen = run;
    } else {
      run.model.dispose();
    }
  }

  await exportModel(chosen.model);
  const r = chosen.result;
  const fecha = new Date().toISOString();
  const tokenizerJson = {
    version: 1,
    fecha,
    maxLen: r.config.maxLen,
    maxWords: r.config.maxWords,
    relleno: RELLENO,
    embedding: r.config.emb,
    metricas: { validacion: r.validacion, test: r.test, mejorEpoca: r.mejorEpoca },
    wordIndex: chosen.wordIndex,
  };
  fs.writeFileSync(path.join(MODEL_DIR, 'tokenizer.json'), JSON.stringify(tokenizerJson));

  const report = {
    fecha,
    tfjs: tf.version.tfjs,
    dataset: 'Spanish Fake News Corpus (Posadas-Durán et al.) — train.xlsx, development.xlsx, test.xlsx',
    particiones: { train: train.texts.length, validacion: val.texts.length, test: test.texts.length },
    hiperparametros: { optimizador: 'adam', lr: LR, batch: BATCH, epocasMax: EPOCHS, paciencia: PATIENCE, semilla: SEED, relleno: RELLENO },
    elegido: r.config,
    meta: { accuracyTest: 0.75, alcanzada: r.test.accuracy >= 0.75 },
    resultados: runs,
  };
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));

  const size = (f) => (fs.statSync(path.join(MODEL_DIR, f)).size / 1024).toFixed(1) + ' KB';
  console.log('\n===== Modelo elegido =====');
  console.log(r.config);
  console.log('Test:', JSON.stringify({ accuracy: r.test.accuracy, precision: r.test.precision, recall: r.test.recall, f1: r.test.f1 }));
  console.log('Matriz de confusión (test):', JSON.stringify(r.test.matrizConfusion));
  console.log(`Archivos: model.json ${size('model.json')} · weights.bin ${size('weights.bin')} · tokenizer.json ${size('tokenizer.json')}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
