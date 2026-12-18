import { clamp } from './dom.js';

const RAD = Math.PI / 180;
/** Grados de inclinación que equivalen a llevar el mouse hasta el borde de la pantalla. */
const RANGE = 20;

/**
 * Inclinación del móvil en grados, vista desde la pantalla: `roll` hacia la derecha y
 * `pitch` hacia el usuario. Parte de la gravedad y no de beta/gamma directos, porque gamma
 * salta de golpe cuando el móvil está vertical, que es como se suele sostener.
 * `angle` es el giro de la pantalla (0 vertical, 90/270 apaisada).
 */
export function tiltFromOrientation(beta, gamma, angle = 0) {
  const b = beta * RAD;
  const g = gamma * RAD;
  const a = angle * RAD;
  const ux = -Math.cos(b) * Math.sin(g);
  const uy = Math.sin(b);
  const uz = Math.cos(b) * Math.cos(g);
  const sx = ux * Math.cos(a) - uy * Math.sin(a);
  const sy = ux * Math.sin(a) + uy * Math.cos(a);
  return { roll: Math.asin(clamp(-sx, -1, 1)) / RAD, pitch: Math.atan2(sy, uz) / RAD };
}

/** Diferencia entre dos ángulos por el camino corto (-180..180). */
export const angleDiff = (a, b) => ((((a - b + 180) % 360) + 360) % 360) - 180;

/** Inclinación respecto a la postura de reposo, en el mismo rango que el mouse (-1..1). */
export function tiltToPointer(tilt, rest) {
  return {
    mx: clamp(angleDiff(tilt.roll, rest.roll) / RANGE, -1, 1),
    my: clamp(angleDiff(tilt.pitch, rest.pitch) / RANGE, -1, 1),
  };
}
