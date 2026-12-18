import { clamp, REDUCE } from './dom.js';

const HOLO = ['#ff5fb0', '#ffe66b', '#5dffc1', '#5cc8ff', '#a77bff'];
const COVER_COLOR = '#120a22';

/**
 * Telón de módulos: tapa (`dir` 1) o destapa (`dir` -1) lo que hay debajo del canvas, cuadrito a
 * cuadrito y con un destello de color en el borde que avanza.
 *
 * - `origin`: de dónde sale, en fracciones del canvas (0..1).
 * - `outward`: al destapar, empieza por el origen en vez de recogerse hacia él.
 *
 * Devuelve una función para cancelar.
 */
export function runCover(canvas, { dir, origin = { x: 0.5, y: 0.5 }, outward = false, cell, ms = 600, delay = 0, onDone }) {
  const w = (canvas.width = canvas.offsetWidth);
  const h = (canvas.height = canvas.offsetHeight);
  const c = canvas.getContext('2d');
  const size = cell ?? Math.max(26, Math.round(w / 26));
  const cols = Math.ceil(w / size);
  const rows = Math.ceil(h / size);
  const ox = origin.x * cols;
  const oy = origin.y * rows;
  const far = Math.hypot(Math.max(ox, cols - ox), Math.max(oy, rows - oy)) || 1;
  const thresholds = Array.from({ length: cols * rows }, (_, i) => {
    const d = Math.hypot((i % cols) + 0.5 - ox, Math.floor(i / cols) + 0.5 - oy) / far;
    return (outward && dir < 0 ? 1 - d : d) * 0.74 + Math.random() * 0.26;
  });

  const draw = (a) => {
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < thresholds.length; i++) {
      const v = (a * 1.22 - thresholds[i]) / 0.22;
      if (v <= 0) continue;
      const row = Math.floor(i / cols);
      // crece desde su centro hasta llenar la celda
      const s = Math.min(1, v * 1.8) * size;
      const x = (i % cols) * size + (size - s) / 2;
      const y = row * size + (size - s) / 2;
      c.globalAlpha = 1;
      c.fillStyle = COVER_COLOR;
      c.fillRect(x, y, s + 0.5, s + 0.5);
      if (v < 1) {
        c.globalAlpha = 1 - v;
        c.fillStyle = HOLO[(i + row) % HOLO.length];
        c.fillRect(x, y, s, s);
      }
    }
  };

  const end = dir > 0 ? 1 : 0;
  const still = REDUCE || ms === 0;
  let a = still ? end : 1 - end;
  let wait = delay;
  let last = performance.now();
  let raf = 0;
  const step = (t) => {
    // con tope: un fotograma lento no hace saltar la transición
    const dt = clamp(t - last, 0, 40);
    last = t;
    if (wait > 0) wait -= dt;
    else a = clamp(a + (still ? 0 : (dir * dt) / ms), 0, 1);
    draw(a);
    if (a === end) onDone?.();
    else raf = requestAnimationFrame(step);
  };
  draw(a);
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
