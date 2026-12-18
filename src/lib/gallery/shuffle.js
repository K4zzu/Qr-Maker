/**
 * Coreografía de la mezcla: la galería se arremolina y cada carta se deshace en módulos desde una
 * esquina, con un destello de color en el borde que avanza, y se rearma con la muestra nueva
 * mientras vuelve a su sitio. Es la misma transición que la de los paneles de Créditos y Acerca.
 * Solo cálculo: lo dibuja el bucle de la galería.
 */
import { clamp } from '../dom.js';

const FLIGHT_MS = 1500;
// la ola va de las cartas del fondo a las cercanas. Es larga para que las primeras ya se estén
// rearmando cuando las últimas se deshacen: si no, la pantalla queda vacía un momento
const SPREAD_MS = 950;
export const SHUFFLE_MS = FLIGHT_MS + SPREAD_MS;
/** Cuadrícula en la que se deshace una carta. */
export const CELLS = 13;

// momentos del vuelo, de 0 a 1
const LIFTED = 0.3;
const OUT = [0.14, 0.46]; // se deshace
const IN = [0.48, 0.86]; // se rearma
const RETURN = 0.6;

const smooth = (p) => p * p * (3 - 2 * p);
const ramp = (u, from, to) => clamp((u - from) / (to - from), 0, 1);

/** Orden en que desaparece cada módulo: por distancia a una esquina, con algo de azar. */
function cornerWave(right, bottom, random) {
  return Array.from({ length: CELLS * CELLS }, (_, i) => {
    const x = i % CELLS;
    const y = Math.floor(i / CELLS);
    const d = Math.hypot(right ? CELLS - 1 - x : x, bottom ? CELLS - 1 - y : y) / (CELLS * Math.SQRT2);
    return d * 0.7 + random() * 0.3;
  });
}

/**
 * Vuelo de cada carta. `depths`: lo cerca que está cada una (0 al fondo, 1 delante). Todas giran
 * en el mismo sentido, las del fondo más.
 */
export function planFlights(depths, random = Math.random) {
  const sense = random() < 0.5 ? -1 : 1;
  return depths.map((depth) => {
    const near = clamp(depth, 0, 1);
    return {
      delay: near * SPREAD_MS * 0.8 + random() * SPREAD_MS * 0.2,
      swirl: sense * (1.15 - 0.7 * near), // radianes alrededor del centro
      spread: 1 + (random() - 0.35) * 0.3, // se acerca o se aleja un poco del centro
      tilt: sense * (14 + random() * 16),
      // se deshace y se rearma en el mismo sentido, como si pasara una ola
      out: cornerWave(false, true, random),
      in: cornerWave(false, true, random),
    };
  });
}

/**
 * Estado de una carta a los `ms` de empezar: `away` (0 en su sitio, 1 en lo más lejos del
 * remolino), `whole` (1 entera, 0 deshecha) con la ola `cells` que toca, `shine` (brillo
 * holográfico, que se apaga mientras está en módulos) y `swapped` (ya lleva la muestra nueva).
 */
export function flightAt(flight, ms) {
  const u = clamp((ms - flight.delay) / FLIGHT_MS, 0, 1);
  const swapped = u >= (OUT[1] + IN[0]) / 2;
  return {
    away: smooth(ramp(u, 0, LIFTED)) * (1 - smooth(ramp(u, RETURN, 1))),
    whole: swapped ? ramp(u, ...IN) : 1 - ramp(u, ...OUT),
    cells: swapped ? flight.in : flight.out,
    shine: Math.max(1 - ramp(u, 0, OUT[0]), ramp(u, IN[1], 1)),
    swapped,
  };
}

/** Cuánto se ve un módulo (0 nada, 1 del todo); entre medias, lo cubre el destello. */
export const moduleVisibility = (whole, threshold) => clamp((whole * 1.25 - threshold) / 0.25, 0, 1);

/** Sacudida inicial de toda la galería, en píxeles. */
export const jolt = (ms) => (ms < 600 ? Math.sin(ms * 0.045) * 11 * Math.exp(-ms / 170) : 0);
