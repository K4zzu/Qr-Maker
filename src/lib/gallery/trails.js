import { clamp, makeCanvas } from '../dom.js';

/**
 * Fondo de la galería: cintas de luz holográfica que siguen la misma curva que las cartas, con
 * unos pocos módulos viajando por ellas. Cada fondo se dibuja una sola vez en un canvas y
 * después solo cambia su transform, así que animarlo casi no cuesta.
 */
const TAU = Math.PI * 2;
// colores del holograma, de un borde al otro de la cinta: violeta en el centro, que es el color
// de la página, y los demás hacia los bordes
const FOIL = [
  [255, 220, 120],
  [255, 110, 190],
  [185, 135, 255],
  [100, 190, 255],
  [93, 255, 203],
];
const MODULE = '#f3edff';
const GLOW_ALPHA = 0.62;
const GLOW_PX = 320; // la luz es difusa: basta una imagen pequeña ampliada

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

/** Perfil de la cinta a distancia `d` de su centro (-1..1 = ancho visible): color e intensidad. */
function foilAt(d) {
  const t = clamp((d + 1) / 2, 0, 1) * (FOIL.length - 1);
  const i = Math.min(FOIL.length - 2, Math.floor(t));
  const f = t - i;
  return [0, 1, 2].map((c) => FOIL[i][c] + (FOIL[i + 1][c] - FOIL[i][c]) * f);
}
const bell = (d) => Math.exp(-d * d * 3.2);

/** Pinta la luz punto a punto: `at(x, y)` devuelve [distancia al centro de la cinta, fuerza]. */
function drawGlow(c, half, at) {
  const glow = makeCanvas(GLOW_PX, GLOW_PX);
  const g = glow.getContext('2d');
  const img = g.createImageData(GLOW_PX, GLOW_PX);
  for (let i = 0, y = 0; y < GLOW_PX; y++) {
    for (let x = 0; x < GLOW_PX; x++, i += 4) {
      const [d, power] = at(((x + 0.5) / GLOW_PX - 0.5) * 2 * half, ((y + 0.5) / GLOW_PX - 0.5) * 2 * half);
      const alpha = bell(d) * power * GLOW_ALPHA;
      if (alpha < 0.004) continue;
      const rgb = foilAt(d);
      img.data[i] = rgb[0];
      img.data[i + 1] = rgb[1];
      img.data[i + 2] = rgb[2];
      img.data[i + 3] = alpha * 255;
    }
  }
  g.putImageData(img, 0, 0);
  c.globalAlpha = 1;
  c.imageSmoothingQuality = 'high';
  c.drawImage(glow, -half, -half, half * 2, half * 2);
  glow.width = glow.height = 0;
}

// los brazos van entre las vueltas de las cartas, para que no los tapen
const ARM_SHIFT = Math.PI / 2;

/**
 * Dos brazos en espiral, como una galaxia. El dibujo se repite en cada paso de `p` para que el
 * bucle no se note: por eso el color cambia a lo ancho de la cinta y no a lo largo.
 */
export function drawSpiral(canvas) {
  const c = prepare(canvas, SPIRAL_HALF);
  drawGlow(c, SPIRAL_HALF, (x, y) => {
    const r = Math.hypot(x, y);
    const p = Math.log(r / spiralRadius(0)) / 0.118;
    // ángulo hasta el brazo más cercano: -0.5..0.5 de la separación entre brazos
    const turn = (Math.atan2(y, x) - spiralAngle(p) - ARM_SHIFT) / Math.PI;
    return [(turn - Math.round(turn)) / 0.36, clamp((r - 10) / 50, 0, 1)];
  });
  for (let arm = 0; arm < 2; arm++) {
    for (let j = -16; spiralRadius(j / 2) < SPIRAL_HALF; j++) {
      const p = j / 2 + arm * 0.25;
      const big = j % 2 === 0;
      const r = spiralRadius(p);
      module(c, r, spiralAngle(p) + ARM_SHIFT + Math.PI * arm, r * (big ? 0.036 : 0.018), MODULE, big ? 1 : 0.8);
    }
  }
}

/** Anillo de luz por donde van las cartas y otro exterior más tenue, como los de Saturno. */
export function drawOrbit(canvas) {
  const c = prepare(canvas, ORBIT_HALF);
  drawGlow(c, ORBIT_HALF, (x, y) => {
    const r = Math.hypot(x, y) / ORBIT_R;
    const a = Math.atan2(y, x);
    const outer = r > 1.42;
    // dos zonas más brillantes, que recorren el anillo al girar
    const shine = 0.5 + 0.5 * Math.cos(a * 2 + (outer ? 1.6 : 0)) ** 2;
    return outer ? [(r - 1.68) / 0.26, 0.6 * shine] : [(r - 1) / 0.42, shine];
  });
  [0.72, 1.28, 1.68].forEach((ring, n) => {
    const count = 10 + n * 4;
    for (let j = 0; j < count; j++) {
      const big = j % 2 === 0;
      module(c, ORBIT_R * ring, ((j + n * 0.3) / count) * TAU, big ? 16 : 8, MODULE, big ? 1 : 0.8);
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
