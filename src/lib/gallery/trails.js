/**
 * Fondo vivo de la galería: líneas finas, como un mapa astronómico, en el mismo espacio que las
 * cartas. Comparten curva, escala y profundidad: al mover el mouse o inclinar el móvil, lo lejano
 * apenas se mueve y lo cercano mucho. Al arrastrar, los planetas dejan una estela.
 */
import { clamp } from '../dom.js';

const TAU = Math.PI * 2;
const GROW = 0.118;
const TURN = 0.72;

// ---------- El espacio, común a las cartas y a las líneas ----------

/** Espiral logarítmica: radio y ángulo de la posición `p` (0 = centro, lo más lejano). */
export const spiralRadius = (p) => 64 * Math.exp(GROW * p);
export const spiralAngle = (p) => p * TURN + 1.2;
/** Tamaño de las cosas a `r` píxeles del centro de la espiral (1 = carta a tamaño natural). */
export const spiralScale = (r) => (44 + r * 0.46) / 296;
/** Tamaño en la órbita según la profundidad `z` (-1 lejos, 1 cerca). */
export const orbitScale = (z, k) => (0.26 + (0.34 * (z + 1)) / 2) * Math.max(0.6, k);
/** Cuántos píxeles se desplaza algo de ese tamaño al llevar el puntero al borde. */
export const parallax = (scale) => 10 + scale * 90;

// ---------- Dibujo ----------

const THEMES = {
  dark: { line: '196,181,253', accent: '240,171,252' },
  light: { line: '91,33,182', accent: '192,38,211' },
};

/** Une puntos con una línea, saltando los tramos que caen fuera de la pantalla. */
function createPen(c, W, H) {
  let down = false;
  return (x, y) => {
    if (x < -60 || y < -60 || x > W + 60 || y > H + 60) {
      down = false;
      return;
    }
    if (down) c.lineTo(x, y);
    else c.moveTo(x, y);
    down = true;
  };
}

/** Planeta con su estela. `at(t)` da [x, y, tamaño] a `t` de distancia por detrás de él. */
function planet(c, theme, at, trail, alpha) {
  const [x, y, size] = at(0);
  if (Math.abs(trail) > 0.02) {
    const STEPS = 10;
    let [px, py] = [x, y];
    for (let i = 1; i <= STEPS; i++) {
      const [qx, qy, s] = at((trail * i) / STEPS);
      const fade = 1 - i / (STEPS + 1);
      c.strokeStyle = `rgba(${theme.accent},${0.75 * fade * alpha})`;
      c.lineWidth = Math.max(0.6, s * 1.5 * fade);
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(qx, qy);
      c.stroke();
      px = qx;
      py = qy;
    }
  }
  c.fillStyle = `rgba(${theme.accent},${alpha})`;
  c.beginPath();
  c.arc(x, y, size, 0, TAU);
  c.fill();
  c.strokeStyle = `rgba(${theme.line},${0.6 * alpha})`;
  c.lineWidth = clamp(size * 0.3, 0.5, 1.6);
  c.beginPath();
  c.arc(x, y, size * 2.5, 0, TAU);
  c.stroke();
}

function drawSpiral(c, v, theme, alpha) {
  const { W, H, k, pos, mx, my, trail } = v;
  const arms = 6;
  const far = Math.hypot(W, H) / 2 + 160; // margen para el desplazamiento
  const end = Math.log(far / (64 * k)) / GROW;
  const spin = pos * 0.16;

  // es un embudo: el centro está al fondo
  const place = (p, turn) => {
    const r = spiralRadius(p) * k;
    const a = spiralAngle(p) + turn;
    const shift = parallax(spiralScale(r));
    return [W / 2 + Math.cos(a) * r * 1.12 - mx * shift, H / 2 + Math.sin(a) * r - my * shift, r];
  };

  // lo lejano se apaga, como con niebla
  const fog = (near) => {
    const cx = W / 2 - mx * parallax(spiralScale(0));
    const cy = H / 2 - my * parallax(spiralScale(0));
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, far);
    g.addColorStop(0, `rgba(${theme.line},0)`);
    g.addColorStop(0.35, `rgba(${theme.line},${near * 0.45})`);
    g.addColorStop(1, `rgba(${theme.line},${near})`);
    return g;
  };
  const inks = [fog(0.8 * alpha), fog(0.36 * alpha)];

  for (let arm = 0; arm < arms; arm++) {
    const main = arm % 3 === 0;
    const turn = (arm / arms) * TAU + Math.PI / 6 - spin;
    c.strokeStyle = inks[main ? 0 : 1];
    // por tramos: el trazo engorda al acercarse
    const BANDS = 5;
    for (let band = 0; band < BANDS; band++) {
      const to = -6 + ((end + 6) * (band + 1)) / BANDS;
      const pen = createPen(c, W, H);
      c.lineWidth = (main ? 0.6 : 0.4) + (band / (BANDS - 1)) ** 2 * (main ? 1.9 : 1);
      c.beginPath();
      for (let p = -6 + ((end + 6) * band) / BANDS; ; ) {
        const [x, y, r] = place(p, turn);
        pen(x, y);
        if (p >= to) break;
        p = Math.min(to, p + Math.min(0.5, 18 / (r * 0.73)));
      }
      c.stroke();
    }
    if (!main) continue;
    // los planetas avanzan por su brazo al ritmo de las cartas
    for (let p = -4 - (pos - Math.floor(pos)); p < end; p++) {
      const near = clamp((spiralRadius(p) * k) / far, 0, 1);
      planet(
        c,
        theme,
        (back) => {
          const [x, y, r] = place(p + back, turn);
          return [x, y, clamp(r * 0.0105, 0.6, 7)];
        },
        trail,
        (0.35 + 0.65 * Math.sqrt(near)) * alpha,
      );
    }
  }
}

const RINGS = [0.6, 0.8, 1, 1.28, 1.62, 2];

function drawOrbit(c, v, theme, alpha) {
  const { W, H, k, rx, ry, turn, mx, my, trail, count } = v;
  const cy = H / 2 + H * 0.03;

  // el disco está inclinado: la parte de arriba es la cercana, igual que en las cartas
  const place = (a, ring) => {
    const z = -Math.sin(a) * ring;
    const scale = Math.max(0.12, orbitScale(z, k));
    const shift = parallax(scale);
    return [W / 2 + Math.cos(a) * rx * ring - mx * shift, cy + Math.sin(a) * ry * ring - my * shift, scale];
  };

  RINGS.forEach((ring, n) => {
    const main = n % 2 === 0;
    const near = (main ? 0.85 : 0.42) * alpha;
    const ink = c.createLinearGradient(0, cy - ry * ring, 0, cy + ry * ring);
    ink.addColorStop(0, `rgba(${theme.line},${near})`);
    ink.addColorStop(1, `rgba(${theme.line},${near * 0.28})`);
    c.strokeStyle = ink;
    const steps = Math.ceil((Math.PI * rx * ring) / 18);
    // media vuelta cercana, más gruesa, y media lejana
    [Math.PI, 0].forEach((from, half) => {
      const pen = createPen(c, W, H);
      c.lineWidth = (main ? 1.5 : 0.9) * (half === 0 ? 1.25 : 0.7);
      c.beginPath();
      for (let i = 0; i <= steps; i++) {
        const [x, y] = place(from + (i / steps) * Math.PI, ring);
        pen(x, y);
      }
      c.stroke();
    });
    // los anillos interiores giran más rápido, como los planetas; el 1 va con las cartas
    const speed = ring ** -1.5;
    for (let j = 0; j < n + 2; j++) {
      const a = (j / (n + 2)) * TAU + n * 1.1 - turn * TAU * speed;
      planet(
        c,
        theme,
        (back) => {
          const [x, y, scale] = place(a + (back / count) * TAU * speed * 1.6, ring);
          return [x, y, 1 + scale * 7.5];
        },
        trail,
        clamp(0.62 - Math.sin(a) * 0.38, 0.2, 1) * alpha,
      );
    }
  });
}

/**
 * Dibuja el fondo en un canvas del tamaño de la pantalla y devuelve su contexto.
 * `view`: W, H, dpr, escala k, avance pos, vueltas turn, cartas por vuelta count, radios de la
 * órbita (rx, ry), puntero suavizado (mx, my), estela trail (pasos de retraso), opacidad de cada
 * forma (spiral, orbit) y tema (dark).
 */
export function drawTrails(canvas, view) {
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
  c.globalAlpha = 1; // las cartas la dejan cambiada
  c.lineCap = 'butt'; // redondeadas, los tramos de la estela se solaparían en puntos
  const theme = view.dark ? THEMES.dark : THEMES.light;
  if (view.spiral > 0.005) drawSpiral(c, view, theme, view.spiral);
  if (view.orbit > 0.005) drawOrbit(c, view, theme, view.orbit);
  return c;
}
