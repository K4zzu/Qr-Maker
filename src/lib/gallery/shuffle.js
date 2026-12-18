/**
 * Coreografía de la mezcla: cada carta sale despedida, gira, se deshace en módulos, se rearma
 * con la muestra nueva y vuelve a su sitio. Solo cálculo: lo dibuja el bucle de la galería.
 */
import { clamp } from '../dom.js';

const FLIGHT_MS = 1350;
const SPREAD_MS = 320; // no salen todas a la vez
export const SHUFFLE_MS = FLIGHT_MS + SPREAD_MS;
/** Cuadrícula en la que se deshace una carta. */
export const CELLS = 7;

const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

/** Vuelo al azar para `n` cartas: a dónde va cada una (fracción de pantalla), giro y retraso. */
export function planFlights(n, random = Math.random) {
  return Array.from({ length: n }, () => ({
    x: 0.08 + random() * 0.84,
    y: 0.1 + random() * 0.8,
    turns: (random() < 0.5 ? -1 : 1) * (random() < 0.35 ? 2 : 1),
    delay: random() * SPREAD_MS,
    // en qué momento aparece y desaparece cada cuadrito
    cells: Array.from({ length: CELLS * CELLS }, () => random()),
  }));
}

/**
 * Estado de una carta a los `ms` de empezar: `away` (0 en su sitio, 1 en lo más lejos), `rot` en
 * grados, `whole` (1 entera, 0 deshecha) y `swapped` (ya lleva la muestra nueva).
 */
export function flightAt(flight, ms) {
  const u = clamp((ms - flight.delay) / FLIGHT_MS, 0, 1);
  const e = easeInOut(u);
  // se deshace entre el 30 % y el 50 % del vuelo y se rearma hasta el 70 %
  const q = clamp((u - 0.3) / 0.4, 0, 1);
  return {
    away: Math.sin(Math.PI * e) ** 0.85,
    rot: flight.turns * 360 * e,
    whole: Math.abs(q * 2 - 1),
    swapped: q >= 0.5,
  };
}
