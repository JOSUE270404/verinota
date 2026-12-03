// ai-client.js — Habla con el Web Worker por postMessage usando promesas.
// También guarda una caché (Map) con el SHA-256 del texto limpio: si el texto se repite,
// no se vuelve a llamar al worker.

import { clean } from './tokenizer.js';

const MAX_CACHE = 50;

export function crearClienteIA({ onEstado = () => {} } = {}) {
  const urlWorker = new URL('./worker.js', import.meta.url);
  const pendientes = new Map();
  const cache = new Map();
  let worker = null;
  let estado = 'inactivo';
  let info = null;
  let seq = 0;

  function cambiarEstado(nuevo, extra) {
    estado = nuevo;
    onEstado(nuevo, extra);
  }

  function rechazarTodo(err) {
    for (const { reject } of pendientes.values()) reject(err);
    pendientes.clear();
  }

  function enviar(tipo, datos = {}) {
    return new Promise((resolve, reject) => {
      const id = ++seq;
      pendientes.set(id, { resolve, reject });
      worker.postMessage({ id, tipo, ...datos });
    });
  }

  /** Crea el worker y carga el modelo (una sola vez por sesión). */
  function iniciar() {
    worker = new Worker(urlWorker);
    worker.onmessage = (e) => {
      const { id, ok, resultado, error } = e.data;
      const p = pendientes.get(id);
      if (!p) return;
      pendientes.delete(id);
      if (ok) p.resolve(resultado);
      else p.reject(new Error(error));
    };
    // Errores no capturados del worker (archivo no encontrado, error de sintaxis…).
    worker.onerror = (e) => {
      e.preventDefault();
      const err = new Error(e.message || 'No se pudo iniciar el analizador');
      console.error('[VeriNota] worker.onerror:', e.message || e);
      rechazarTodo(err);
      cambiarEstado('error', { mensaje: err.message });
    };

    cambiarEstado('cargando');
    const carga = enviar('cargar').then(
      (r) => {
        info = r;
        cambiarEstado('listo', r);
        return r;
      },
      (err) => {
        console.error('[VeriNota] Falló la carga del modelo:', err.message);
        cambiarEstado('error', { mensaje: err.message });
        throw err;
      },
    );
    carga.catch(() => {});
    return carga;
  }

  async function claveDe(texto) {
    const limpio = clean(texto);
    if (globalThis.crypto?.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(limpio));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return limpio; // contexto sin crypto.subtle (http que no es localhost)
  }

  /**
   * Analiza un texto. Devuelve la respuesta del worker más { desdeCache }.
   * @param {string} texto
   * @param {{ sinCache?: boolean, modo?: 'batch' | 'sueltas' }} [opciones]
   */
  async function analizar(texto, opciones = {}) {
    if (estado !== 'listo') throw new Error('El modelo todavía no está listo');
    const t0 = performance.now();
    const clave = await claveDe(texto);
    if (!opciones.sinCache && cache.has(clave)) {
      const r = structuredClone(cache.get(clave));
      return { ...r, desdeCache: true, tiempos: { cache: Math.round((performance.now() - t0) * 10) / 10 } };
    }
    const r = await enviar('analizar', { texto, opciones: { modo: opciones.modo, depurar: opciones.depurar } });
    cache.set(clave, r);
    if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
    return { ...r, desdeCache: false };
  }

  /** Termina el worker actual y vuelve a cargar el modelo. */
  function reintentar() {
    worker?.terminate();
    rechazarTodo(new Error('Se reinició el analizador'));
    return iniciar();
  }

  function memoria() {
    return enviar('memoria');
  }

  return {
    iniciar,
    analizar,
    reintentar,
    memoria,
    get estado() { return estado; },
    get info() { return info; },
    get tamCache() { return cache.size; },
  };
}
