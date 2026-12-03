// quantize.mjs — Cuantiza los pesos del modelo exportado para que pese menos.
// Uso: node training/quantize.mjs [uint8|uint16|float16]   (por defecto uint8)
//
// - Respalda el modelo float32 en training/modelo-float32/ (no se despliega).
// - Escribe public/model/model.json + weights.bin cuantizados. TF.js los decuantiza al cargar:
//     valor = q · scale + min
// - Evalúa ambos modelos en validación y test y compara métricas y probabilidades.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import * as tf from '@tensorflow/tfjs';
import { toWords, encode } from '../public/js/tokenizer.js';

const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MODEL_DIR = path.join(ROOT, 'public', 'model');
const BACKUP_DIR = path.join(ROOT, 'training', 'modelo-float32');
const DTYPE = process.argv[2] || 'uint8';
const BITS = { uint8: 8, uint16: 16 };

function leerModelo(dir) {
  const json = JSON.parse(fs.readFileSync(path.join(dir, 'model.json'), 'utf8'));
  const bin = fs.readFileSync(path.join(dir, 'weights.bin'));
  return { json, bin };
}

async function cargar({ json, bin }) {
  return tf.loadLayersModel(tf.io.fromMemory({
    modelTopology: json.modelTopology,
    weightSpecs: json.weightsManifest[0].weights,
    weightData: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length),
  }));
}

function cuantizar(valores, dtype) {
  if (dtype === 'float16') {
    const out = new Uint16Array(valores.length);
    const f = new Float32Array(1);
    const u = new Uint32Array(f.buffer);
    for (let i = 0; i < valores.length; i++) {
      f[0] = valores[i];
      const x = u[0];
      const sign = (x >>> 16) & 0x8000;
      let exp = ((x >>> 23) & 0xff) - 127 + 15;
      let mant = x & 0x7fffff;
      if (exp <= 0) { out[i] = sign; continue; }          // subnormales → 0 (pesos pequeños)
      if (exp >= 31) { out[i] = sign | 0x7c00; continue; } // desborde → infinito
      mant += 0x1000; // redondeo
      if (mant & 0x800000) { mant = 0; exp++; }
      out[i] = sign | (exp << 10) | (mant >>> 13);
    }
    return { bytes: Buffer.from(out.buffer), quantization: { dtype } };
  }
  const niveles = 2 ** BITS[dtype] - 1;
  let min = Infinity;
  let max = -Infinity;
  for (const v of valores) { if (v < min) min = v; if (v > max) max = v; }
  const scale = (max - min) / niveles || 1;
  const Arr = dtype === 'uint8' ? Uint8Array : Uint16Array;
  const out = new Arr(valores.length);
  for (let i = 0; i < valores.length; i++) out[i] = Math.round((valores[i] - min) / scale);
  return { bytes: Buffer.from(out.buffer), quantization: { dtype, min, scale } };
}

function leerSplit(nombre) {
  const wb = XLSX.readFile(path.join(ROOT, 'training', 'data', `${nombre}.xlsx`));
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]);
  const campo = (r, n) => r[Object.keys(r).find((k) => k.trim().toLowerCase() === n)];
  return rows.map((r) => {
    const c = campo(r, 'category');
    const s = String(c).toLowerCase();
    return {
      texto: `${String(campo(r, 'headline') ?? '').trim()}. ${String(campo(r, 'text') ?? '').trim()}`,
      y: c === false || s === 'fake' || s === 'false' ? 1 : 0,
    };
  });
}

function predecir(model, filas, meta) {
  const L = meta.maxLen;
  const x = new Int32Array(filas.length * L);
  filas.forEach((f, i) => x.set(encode(toWords(f.texto), meta.wordIndex, L, { relleno: meta.relleno }), i * L));
  return tf.tidy(() => Array.from(model.predict(tf.tensor2d(x, [filas.length, L], 'int32')).dataSync()));
}

const exactitud = (probs, filas) => probs.filter((p, i) => (p >= 0.5 ? 1 : 0) === filas[i].y).length / filas.length;

async function main() {
  await tf.setBackend('cpu');
  let original = leerModelo(MODEL_DIR);
  if (original.json.weightsManifest[0].weights.some((w) => w.quantization)) {
    if (!fs.existsSync(BACKUP_DIR)) throw new Error('El modelo ya está cuantizado y no hay respaldo float32.');
    console.log('El modelo de public/ ya está cuantizado: se usa el respaldo float32.');
    original = leerModelo(BACKUP_DIR);
  } else {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    fs.writeFileSync(path.join(BACKUP_DIR, 'model.json'), JSON.stringify(original.json));
    fs.writeFileSync(path.join(BACKUP_DIR, 'weights.bin'), original.bin);
  }

  // Cuantizar peso por peso (cada uno con su propio min y scale).
  const specs = original.json.weightsManifest[0].weights;
  let offset = 0;
  const partes = [];
  const nuevasSpecs = [];
  for (const spec of specs) {
    const n = spec.shape.reduce((a, b) => a * b, 1);
    const valores = new Float32Array(original.bin.buffer.slice(original.bin.byteOffset + offset, original.bin.byteOffset + offset + n * 4));
    offset += n * 4;
    const { bytes, quantization } = cuantizar(valores, DTYPE);
    partes.push(bytes);
    nuevasSpecs.push({ ...spec, quantization });
  }
  const binQ = Buffer.concat(partes);
  const jsonQ = structuredClone(original.json);
  jsonQ.weightsManifest[0].weights = nuevasSpecs;

  // Evaluar los dos modelos con exactamente los mismos textos.
  const meta = JSON.parse(fs.readFileSync(path.join(MODEL_DIR, 'tokenizer.json'), 'utf8'));
  const mF = await cargar(original);
  const mQ = await cargar({ json: jsonQ, bin: binQ });
  const resumen = { dtype: DTYPE, bytesFloat32: original.bin.length, bytesCuantizado: binQ.length };
  for (const nombre of ['development', 'test']) {
    const filas = leerSplit(nombre);
    const pF = predecir(mF, filas, meta);
    const pQ = predecir(mQ, filas, meta);
    const difMax = Math.max(...pF.map((p, i) => Math.abs(p - pQ[i])));
    const cambios = pF.filter((p, i) => (p >= 0.5) !== (pQ[i] >= 0.5)).length;
    resumen[nombre] = {
      accFloat32: +exactitud(pF, filas).toFixed(4),
      accCuantizado: +exactitud(pQ, filas).toFixed(4),
      difMaxProbabilidad: +difMax.toFixed(5),
      prediccionesQueCambian: cambios,
    };
  }
  console.log(JSON.stringify(resumen, null, 2));

  fs.writeFileSync(path.join(MODEL_DIR, 'model.json'), JSON.stringify(jsonQ));
  fs.writeFileSync(path.join(MODEL_DIR, 'weights.bin'), binQ);
  const reportPath = path.join(ROOT, 'training', 'report.json');
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  report.cuantizacion = resumen;
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`weights.bin: ${(resumen.bytesFloat32 / 1024).toFixed(1)} KB → ${(binQ.length / 1024).toFixed(1)} KB`);
}

main().catch((e) => { console.error(e); process.exit(1); });
