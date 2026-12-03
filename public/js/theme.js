// theme.js — Modo claro / oscuro, recordado en localStorage.
// El tema inicial se aplica antes con un script pequeño en <head> para evitar el destello.

const CLAVE = 'verinota:tema';
const COLORES = { claro: '#3949ab', oscuro: '#171e2d' };

export function temaActual() {
  return document.documentElement.dataset.tema === 'oscuro' ? 'oscuro' : 'claro';
}

function aplicar(tema, botones) {
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORES[tema]);
  for (const b of botones) {
    const oscuro = tema === 'oscuro';
    b.setAttribute('aria-pressed', String(oscuro));
    b.setAttribute('aria-label', oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
    b.title = oscuro ? 'Modo claro' : 'Modo oscuro';
  }
}

function guardado() {
  try { return localStorage.getItem(CLAVE); } catch { return null; }
}

export function iniciarTema(botones) {
  const sistema = matchMedia('(prefers-color-scheme: dark)');
  aplicar(guardado() || (sistema.matches ? 'oscuro' : 'claro'), botones);

  for (const b of botones) {
    b.addEventListener('click', () => {
      const nuevo = temaActual() === 'oscuro' ? 'claro' : 'oscuro';
      aplicar(nuevo, botones);
      try { localStorage.setItem(CLAVE, nuevo); } catch { /* sin almacenamiento */ }
    });
  }
  // Si el usuario nunca eligió, se sigue al sistema.
  sistema.addEventListener('change', (e) => {
    if (!guardado()) aplicar(e.matches ? 'oscuro' : 'claro', botones);
  });
}
