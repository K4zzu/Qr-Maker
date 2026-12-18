/**
 * Fondo vivo de la galería: líneas finas, como un mapa astronómico, que siguen la misma curva que
 * las cartas (espiral u órbita). Se dibuja en cada fotograma para poder reaccionar: las líneas se
 * abren alrededor del mouse o del dedo, los planetas cercanos se unen a él y cada toque lanza
 * una onda.
 */
import { clamp } from '../dom.js';

const TAU = Math.PI * 2;
const GROW = 0.118;
const TURN = 0.72;

/** Espiral logarítmica de las cartas: radio y ángulo de la posición `p` (0 = centro). */
export const spiralRadius = (p) => 64 * Math.exp(GROW * p);
export const spiralAngle = (p) => p * TURN + 1.2;

const THEMES = {
  dark: { line: '196,181,253', accent: '240,171,252' },
  light: { line: '91,33,182', accent: '192,38,211' },
};

const REACH = 110; // radio de influencia del puntero, en píxeles
const LINK = 190; // distancia a la que un planeta se une al puntero
const WAVE_SPEED = 0.46; // píxeles por milisegundo
const WAVE_LIFE = 1900;
const MAX_WAVES = 4;

/** Estado de la interacción: puntero suavizado, su inercia y las ondas activas. */
export function createField() {
  return { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, power: 0, on: false, waves: [] };
}

export function pointField(f, x, y) {
  // al aparecer en otro sitio no viaja desde el anterior
  if (!f.on && f.power < 0.05) {
    f.x = x;
    f.y = y;
  }
  f.tx = x;
  f.ty = y;
  f.on = true;
}

export function waveField(f, x, y) {
  f.waves.push({ x, y, age: 0 });
  if (f.waves.length > MAX_WAVES) f.waves.shift();
}

export function stepField(f, dt) {
  const k = Math.min(1, dt * 0.012);
  const dx = (f.tx - f.x) * k;
  const dy = (f.ty - f.y) * k;
  f.x += dx;
  f.y += dy;
  // inercia: las líneas se dejan arrastrar un poco por el movimiento
  const inertia = Math.min(1, dt * 0.008);
  f.vx += (clamp((dx / dt) * 26, -34, 34) - f.vx) * inertia;
  f.vy += (clamp((dy / dt) * 26, -34, 34) - f.vy) * inertia;
  f.power += ((f.on ? 1 : 0) - f.power) * Math.min(1, dt * 0.006);
  f.waves.forEach((w) => {
    w.age += dt;
  });
  f.waves = f.waves.filter((w) => w.age < WAVE_LIFE);
}

/** Desplaza un punto según el puntero y las ondas. Escribe en `out` para no crear objetos. */
export function warp(f, x, y, out) {
  let ox = x;
  let oy = y;
  let near = 0;
  if (f.power > 0.01) {
    const dx = x - f.x;
    const dy = y - f.y;
    near = Math.exp(-(dx * dx + dy * dy) / (2 * REACH * REACH)) * f.power;
    ox += (dx * 0.5 + f.vx) * near;
    oy += (dy * 0.5 + f.vy) * near;
  }
  for (const w of f.waves) {
    const dx = x - w.x;
    const dy = y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    const e = (d - w.age * WAVE_SPEED) / 46;
    if (e > 3 || e < -3) continue;
    const push = (Math.exp(-e * e) * 24 * (1 - w.age / WAVE_LIFE)) / d;
    ox += dx * push;
    oy += dy * push;
  }
  out.x = ox;
  out.y = oy;
  out.near = near;
  return out;
}

const P = { x: 0, y: 0, near: 0 };

/** Color de línea con un brillo alrededor del puntero. */
function ink(c, f, theme, alpha) {
  if (f.power < 0.02) return `rgba(${theme.line},${alpha})`;
  const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, REACH * 2.4);
  g.addColorStop(0, `rgba(${theme.accent},${Math.min(1, alpha + 0.65 * f.power)})`);
  g.addColorStop(1, `rgba(${theme.line},${alpha})`);
  return g;
}

/** Une los puntos con una línea, saltando los tramos que caen fuera de la pantalla. */
function createPen(c, f, W, H) {
  let down = false;
  return (x, y) => {
    if (x < -80 || y < -80 || x > W + 80 || y > H + 80) {
      down = false;
      return;
    }
    warp(f, x, y, P);
    if (down) c.lineTo(P.x, P.y);
    else c.moveTo(P.x, P.y);
    down = true;
  };
}

function planet(c, f, theme, x, y, size, alpha) {
  warp(f, x, y, P);
  const s = size * (1 + P.near * 1.1);
  const d = Math.hypot(P.x - f.x, P.y - f.y);
  if (f.power > 0.05 && d < LINK) {
    c.strokeStyle = `rgba(${theme.accent},${(1 - d / LINK) * 0.7 * f.power * alpha})`;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(f.x, f.y);
    c.lineTo(P.x, P.y);
    c.stroke();
  }
  c.fillStyle = `rgba(${theme.accent},${alpha})`;
  c.beginPath();
  c.arc(P.x, P.y, s, 0, TAU);
  c.fill();
  c.strokeStyle = `rgba(${theme.line},${0.6 * alpha})`;
  c.lineWidth = 1;
  c.beginPath();
  c.arc(P.x, P.y, s * 2.5, 0, TAU);
  c.stroke();
}

function drawSpiral(c, v, f, theme, alpha) {
  const { W, H, cx, cy, k, pos } = v;
  const arms = 6;
  const far = Math.hypot(W, H) / 2 + 40;
  const end = Math.log(far / (64 * k)) / GROW;
  const spin = pos * 0.16;
  for (let arm = 0; arm < arms; arm++) {
    const main = arm % 3 === 0;
    const turn = (arm / arms) * TAU + Math.PI / 6 - spin;
    const pen = createPen(c, f, W, H);
    c.strokeStyle = ink(c, f, theme, (main ? 0.6 : 0.26) * alpha);
    c.lineWidth = main ? 1.5 : 1;
    c.beginPath();
    // pasos de unos 16 px de largo, así se curva suave cerca del puntero
    for (let p = -6; p < end; ) {
      const r = spiralRadius(p) * k;
      const a = spiralAngle(p) + turn;
      pen(cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r);
      p += Math.min(0.5, 16 / (r * 0.73));
    }
    c.stroke();
    if (!main) continue;
    // los planetas avanzan por su brazo al ritmo de las cartas
    for (let p = -4 - (pos - Math.floor(pos)); p < end; p++) {
      const r = spiralRadius(p) * k;
      const a = spiralAngle(p) + turn;
      planet(c, f, theme, cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r, clamp(r * 0.009, 0.8, 5), alpha);
    }
  }
}

const RINGS = [0.6, 0.8, 1, 1.28, 1.62, 2];

function drawOrbit(c, v, f, theme, alpha) {
  const { W, H, cx, rx, ry, turn } = v;
  const cy = v.cy + H * 0.03;
  RINGS.forEach((ring, n) => {
    const main = n % 2 === 0;
    const pen = createPen(c, f, W, H);
    const steps = Math.ceil((TAU * rx * ring) / 16);
    c.strokeStyle = ink(c, f, theme, (main ? 0.55 : 0.26) * alpha);
    c.lineWidth = main ? 1.5 : 1;
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * TAU;
      pen(cx + Math.cos(a) * rx * ring, cy + Math.sin(a) * ry * ring);
    }
    c.stroke();
    // los anillos interiores giran más rápido, como los planetas; el 1 va con las cartas
    const speed = ring ** -1.5;
    for (let j = 0; j < n + 2; j++) {
      const a = (j / (n + 2)) * TAU + n * 1.1 - turn * TAU * speed;
      const depth = 0.75 + 0.35 * Math.sin(a);
      planet(c, f, theme, cx + Math.cos(a) * rx * ring, cy + Math.sin(a) * ry * ring, 3.4 * depth, alpha);
    }
  });
}

/**
 * Dibuja el fondo en un canvas del tamaño de la pantalla.
 * `view`: W, H, dpr, centro (cx, cy), escala k, avance pos, vueltas turn, radios de la órbita
 * (rx, ry), opacidad de cada forma (spiral, orbit) y tema (dark).
 */
export function drawTrails(canvas, view, field) {
  const { W, H, dpr } = view;
  const w = Math.round(W * dpr);
  const h = Math.round(H * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
  const theme = view.dark ? THEMES.dark : THEMES.light;
  if (view.spiral > 0.005) drawSpiral(c, view, field, theme, view.spiral);
  if (view.orbit > 0.005) drawOrbit(c, view, field, theme, view.orbit);
}
