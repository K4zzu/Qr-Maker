/**
 * Posición normalizada (-1..1) del mouse o de la inclinación del móvil, compartida por el
 * fondo, la galería y el estudio.
 */
export const pointer = { mx: 0, my: 0 };

/** Publica la posición en `pointer` y en las variables CSS --mx, --my, --gx y --gy. */
export function setPointer(mx, my) {
  pointer.mx = mx;
  pointer.my = my;
  const root = document.documentElement.style;
  root.setProperty('--mx', mx.toFixed(3));
  root.setProperty('--my', my.toFixed(3));
  root.setProperty('--gx', `${((mx + 1) * 50).toFixed(1)}%`);
  root.setProperty('--gy', `${((my + 1) * 50).toFixed(1)}%`);
}
