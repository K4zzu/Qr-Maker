/**
 * Fondo de la galería: rastros de módulos que siguen la misma curva que las cartas. Cada uno se
 * dibuja una sola vez en un canvas y después solo cambia su transform, así que animarlo casi
 * no cuesta.
 */
const TAU = Math.PI * 2;
const COLORS = ['#a78bfa', '#818cf8', '#a78bfa', '#e879f9'];

/** Espiral logarítmica de las cartas: radio y ángulo de la posición `p` (0 = centro). */
export const spiralRadius = (p) => 64 * Math.exp(0.118 * p);
export const spiralAngle = (p) => p * 0.72 + 1.2;

// medio lado de cada dibujo, en sus propias unidades
const SPIRAL_HALF = 1500;
const ORBIT_HALF = 1000;
const ORBIT_R = 480; // radio del anillo de las cartas
/** Lado en CSS de los canvas; el tamaño final lo da el transform. */
export const TRAIL_SIZE = 1000;

function prepare(canvas, half) {
  const c = canvas.getContext('2d');
  const k = canvas.width / (half * 2);
  c.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2);
  return c;
}

function module(c, r, a, size, color, alpha) {
  c.save();
  c.rotate(a);
  c.translate(r, 0);
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.fillRect(-size / 2, -size / 2, size, size);
  c.restore();
}

/** Dos brazos en espiral. El dibujo se repite en cada paso de `p`, para que el bucle no se note. */
export function drawSpiral(canvas) {
  const c = prepare(canvas, SPIRAL_HALF);
  const steps = 10; // módulos por cada paso: bastante juntos para que se lea la curva
  for (let arm = 0; arm < 2; arm++) {
    for (let j = -8 * steps; spiralRadius(j / steps) < SPIRAL_HALF; j++) {
      const p = j / steps;
      const i = ((j % steps) + steps) % steps;
      const big = i === arm * 5;
      const r = spiralRadius(p);
      // entre las vueltas de las cartas, para que no los tapen
      const a = spiralAngle(p) + Math.PI * (0.5 + arm);
      module(c, r, a, r * (big ? 0.036 : 0.016), COLORS[big ? 3 : i % 3], big ? 0.9 : 0.75);
    }
  }
}

/** Anillos concéntricos; el segundo es el de las cartas. */
export function drawOrbit(canvas) {
  const c = prepare(canvas, ORBIT_HALF);
  [0.62, 1, 1.4, 1.85].forEach((ring, n) => {
    const count = 60 + n * 24;
    for (let j = 0; j < count; j++) {
      const big = j % 6 === 0;
      module(c, ORBIT_R * ring, (j / count) * TAU, big ? 15 : 7, COLORS[big ? 3 : (j + n) % 3], big ? 0.9 : 0.6);
    }
  });
}

/**
 * Espiral avanzada hasta `pos`. Moverse por una espiral logarítmica equivale a girarla y
 * escalarla, y al completar un paso queda igual que al principio: basta la parte decimal.
 */
export function spiralTransform(pos, x, y, k) {
  const d = pos - Math.floor(pos);
  const scale = (Math.exp(-0.118 * d) * k * SPIRAL_HALF * 2) / TRAIL_SIZE;
  return `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scaleX(1.12) rotate(${(-0.72 * d).toFixed(4)}rad) scale(${scale.toFixed(4)})`;
}

/** Anillos girados `turn` vueltas y aplastados como la órbita de las cartas (radios rx, ry). */
export function orbitTransform(turn, x, y, rx, ry) {
  const scale = ((rx / ORBIT_R) * ORBIT_HALF * 2) / TRAIL_SIZE;
  return `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scaleY(${(ry / rx).toFixed(4)}) rotate(${(-turn * TAU).toFixed(4)}rad) scale(${scale.toFixed(4)})`;
}
