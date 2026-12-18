/** Utilidades pequeñas compartidas por toda la app. */

/** true si el sistema pide reducir el movimiento: se respeta en todas las animaciones. */
export const REDUCE =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** true en pantallas táctiles; coincide con la media query de los estilos para móvil. */
export const TOUCH =
  typeof window !== 'undefined' && window.matchMedia('(hover: none), (pointer: coarse)').matches;

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Une clases CSS ignorando las vacías. */
export const cx = (...names) => names.filter(Boolean).join(' ');
