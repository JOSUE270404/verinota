// history.js — Historial de análisis en localStorage (últimas 15) con exportación a JSON.

const CLAVE = 'verinota:historial';
export const MAX_ENTRADAS = 15;

export function listar() {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE) || '[]');
    return Array.isArray(datos) ? datos : [];
  } catch {
    return []; // JSON dañado o almacenamiento bloqueado
  }
}

function guardar(lista) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(lista));
    return true;
  } catch {
    return false; // cuota llena o modo privado
  }
}

/** Agrega al inicio; si el mismo texto ya estaba, lo mueve arriba. */
export function agregar(entrada) {
  const lista = listar().filter((e) => e.texto !== entrada.texto);
  lista.unshift(entrada);
  lista.length = Math.min(lista.length, MAX_ENTRADAS);
  // Si no cabe, se van quitando las más viejas.
  while (!guardar(lista) && lista.length > 1) lista.pop();
  return lista;
}

export function obtener(id) {
  return listar().find((e) => e.id === id) || null;
}

/** true si este navegador nunca ha tenido historial (ni siquiera uno borrado). */
export function sinIniciar() {
  try { return localStorage.getItem(CLAVE) === null; } catch { return false; }
}

/** Carga las consultas de ejemplo, solo si el historial nunca se ha usado. */
export function sembrar(ejemplos) {
  if (!sinIniciar()) return false;
  return guardar(ejemplos.slice(0, MAX_ENTRADAS));
}

// Se guarda una lista vacía (no se quita la clave) para que los ejemplos no vuelvan a aparecer.
export function borrarTodo() {
  guardar([]);
}

export function exportarJSON(lista = listar()) {
  const datos = { app: 'VeriNota', exportado: new Date().toISOString(), total: lista.length, entradas: lista };
  const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  // Fecha LOCAL (toISOString usa UTC y de noche da el día siguiente). sv-SE da AAAA-MM-DD.
  a.download = `verinota-historial-${new Date().toLocaleDateString('sv-SE')}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
