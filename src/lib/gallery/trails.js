/**
 * Fondo de la galería: sigue la misma curva que las cartas. Cada dibujo se hace una sola vez en
 * un canvas y después solo cambia su transform, así que animarlo casi no cuesta.
 *
 * Hay dos estilos para comparar: `lineas` (trazos finos, como un mapa astronómico) y
 * `estrellas` (polvo de estrellas). Se elige con ?fondo=lineas o ?fondo=estrellas.
 */
import { rng } from './samples.js';

const TAU = Math.PI * 2;

/** Espiral logarítmica de las cartas: radio y ángulo de la posición `p` (0 = centro). */
export const spiralRadius = (p) => 64 * Math.exp(0.118 * p);
export const spiralAngle = (p) => p * 0.72 + 1.2;

// medio lado de cada dibujo, en sus propias unidades
export const SPIRAL_HALF = 1320;
const ORBIT_HALF = 1000;
const ORBIT_R = 480; // radio del anillo de las cartas
/** Lado en CSS de los canvas; el tamaño final lo da el transform. */
export const TRAIL_SIZE = 1000;

const THEMES = {
  dark: { line: '#c4b5fd', accent: '#f0abfc', stars: ['#ffffff', '#ffffff', '#d8ccff', '#f5b8ff', '#a5d8ff'] },
  light: { line: '#5b21b6', accent: '#a21caf', stars: ['#5b21b6', '#6d28d9', '#7c3aed', '#a21caf', '#3730a3'] },
};

function prepare(canvas, half) {
  const c = canvas.getContext('2d');
  const k = canvas.width / (half * 2);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height / 2);
  return c;
}

function dot(c, r, a, radius, color, alpha) {
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.beginPath();
  c.arc(Math.cos(a) * r, Math.sin(a) * r, radius, 0, TAU);
  c.fill();
}

function star(c, r, a, radius, color, alpha) {
  // las grandes llevan un halo
  if (radius > 2.6) dot(c, r, a, radius * 2.6, color, alpha * 0.16);
  dot(c, r, a, radius, color, alpha);
}

/*
 * Los dibujos en espiral deben quedar iguales al avanzar un paso de `p` (girar 0.72 y escalar):
 * así el bucle no se nota. Por eso los tamaños crecen con el radio y todo se repite en cada paso.
 */
const SPIRAL = {
  lineas(c, theme) {
    const arms = 6;
    for (let arm = 0; arm < arms; arm++) {
      const turn = (arm / arms) * TAU + Math.PI / 6;
      const main = arm % 3 === 0;
      c.globalAlpha = main ? 0.7 : 0.35;
      // el trazo se afina hacia el centro: es una figura rellena entre sus dos bordes
      const width = main ? 0.0026 : 0.0018;
      const edge = (p, side) => {
        const r = spiralRadius(p) * (1 + side * width);
        c.lineTo(Math.cos(spiralAngle(p) + turn) * r, Math.sin(spiralAngle(p) + turn) * r);
      };
      const end = Math.log(SPIRAL_HALF / 64) / 0.118;
      c.fillStyle = theme.line;
      c.beginPath();
      for (let p = -10; p < end; p += 0.05) edge(p, 1);
      for (let p = end; p > -10; p -= 0.05) edge(p, -1);
      c.fill();
      if (!main) continue;
      // un astro en cada paso: punto con su órbita alrededor
      for (let p = -10; spiralRadius(p) < SPIRAL_HALF; p++) {
        const r = spiralRadius(p);
        const a = spiralAngle(p) + turn;
        dot(c, r, a, r * 0.009, theme.accent, 1);
        c.strokeStyle = theme.line;
        c.lineWidth = r * 0.003;
        c.globalAlpha = 0.6;
        c.beginPath();
        c.arc(Math.cos(a) * r, Math.sin(a) * r, r * 0.022, 0, TAU);
        c.stroke();
        c.globalAlpha = 0.7;
      }
    }
  },
  estrellas(c, theme) {
    const random = rng(7);
    for (let i = 0; i < 46; i++) {
      const p0 = random();
      const a0 = random() * TAU;
      const size = 0.0016 + random() ** 4 * 0.0068;
      const color = theme.stars[(random() * theme.stars.length) | 0];
      const alpha = 0.35 + random() * 0.65;
      for (let p = p0 - 10; spiralRadius(p) < SPIRAL_HALF; p++) {
        const r = spiralRadius(p);
        star(c, r, a0 + 0.72 * (p - p0), Math.max(0.8, r * size), color, alpha);
      }
    }
  },
};

const ORBIT = {
  lineas(c, theme) {
    [0.6, 0.8, 1, 1.28, 1.62, 2].forEach((ring, n) => {
      const main = n % 2 === 0;
      c.strokeStyle = theme.line;
      c.lineWidth = main ? 2.6 : 1.8;
      c.globalAlpha = main ? 0.6 : 0.3;
      c.beginPath();
      c.arc(0, 0, ORBIT_R * ring, 0, TAU);
      c.stroke();
      // planetas repartidos por cada órbita
      const count = 2 + n;
      for (let j = 0; j < count; j++) {
        const a = (j / count) * TAU + n * 1.1;
        dot(c, ORBIT_R * ring, a, main ? 7 : 5, theme.accent, 1);
        c.strokeStyle = theme.line;
        c.globalAlpha = 0.6;
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(Math.cos(a) * ORBIT_R * ring, Math.sin(a) * ORBIT_R * ring, 15, 0, TAU);
        c.stroke();
      }
    });
  },
  estrellas(c, theme) {
    const random = rng(11);
    for (let i = 0; i < 1500; i++) {
      // dos anillos densos y polvo suelto alrededor
      const spread = (random() + random() + random() - 1.5) / 1.5;
      const kind = random();
      const ring = kind < 0.5 ? 1 + spread * 0.42 : kind < 0.8 ? 1.6 + spread * 0.3 : 0.5 + random() * 1.55;
      const radius = 1.3 + random() ** 4 * 4.4;
      const color = theme.stars[(random() * theme.stars.length) | 0];
      star(c, ORBIT_R * ring, random() * TAU, radius, color, 0.35 + random() * 0.65);
    }
  },
};

/** Estilo pedido en la dirección (?fondo=...); por defecto, líneas. */
export function trailStyle(search) {
  const name = new URLSearchParams(search).get('fondo');
  return Object.hasOwn(SPIRAL, name ?? '') ? name : 'lineas';
}

/** Dibuja los dos fondos, el de espiral y el de órbita, para el tema claro u oscuro. */
export function drawTrails(spiral, orbit, style, dark) {
  const theme = dark ? THEMES.dark : THEMES.light;
  SPIRAL[style](prepare(spiral, SPIRAL_HALF), theme);
  ORBIT[style](prepare(orbit, ORBIT_HALF), theme);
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
