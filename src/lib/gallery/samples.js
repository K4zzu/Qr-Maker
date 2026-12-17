/** Muestras de la galería: arte generativo con un QR visual encima. */
import { makeCanvas } from '../dom.js';
import { renderQR } from '../qr/core.js';
import { makeQR } from '../qr/generate.js';

export const SAMPLE_SIZE = 296;
const ART_SIZE = 400;

/** Generador pseudoaleatorio con semilla (mulberry32): las muestras salen siempre iguales. */
export function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;

const ARTS = [
  // atardecer con colinas
  (c, s) => {
    const g = c.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#ffb347');
    g.addColorStop(0.55, '#ff5e7e');
    g.addColorStop(1, '#5b2a86');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
    c.fillStyle = '#fff3c4';
    c.beginPath();
    c.arc(s * 0.5, s * 0.5, s * 0.2, 0, TAU);
    c.fill();
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ['#3a1c63', '#4b2380', '#2a1450'][i % 3];
      c.beginPath();
      c.moveTo(0, s);
      for (let x = 0; x <= s; x += s / 24) {
        c.lineTo(x, s * (0.66 + i * 0.07) + Math.sin((x / s) * 9 + i * 2) * s * 0.03);
      }
      c.lineTo(s, s);
      c.fill();
    }
  },
  // mancha azul con ondas
  (c, s) => {
    c.fillStyle = '#fdfdfb';
    c.fillRect(0, 0, s, s);
    c.fillStyle = '#1b2bd6';
    c.beginPath();
    for (let a = 0; a <= 6.3; a += 0.05) {
      const r = s * (0.34 + 0.06 * Math.sin(a * 5) + 0.04 * Math.cos(a * 3));
      c.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
    }
    c.fill();
    c.strokeStyle = '#fdfdfb';
    c.lineWidth = s * 0.035;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      for (let x = s * 0.15; x <= s * 0.85; x += 4) {
        c.lineTo(x, s * (0.3 + i * 0.13) + Math.sin((x / s) * 14 + i) * s * 0.035);
      }
      c.stroke();
    }
  },
  // flores
  (c, s, R) => {
    c.fillStyle = '#ffd84d';
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 7; i++) {
      const x = R() * s;
      const y = R() * s;
      const r = s * (0.09 + R() * 0.08);
      c.fillStyle = ['#e63946', '#2a6fdb', '#ff7b00', '#2a9d8f'][i % 4];
      for (let p = 0; p < 6; p++) {
        c.beginPath();
        c.arc(x + Math.cos(p * 1.047) * r, y + Math.sin(p * 1.047) * r, r * 0.62, 0, TAU);
        c.fill();
      }
      c.fillStyle = '#fff7d6';
      c.beginPath();
      c.arc(x, y, r * 0.5, 0, TAU);
      c.fill();
    }
  },
  // luna sobre el mar
  (c, s, R) => {
    c.fillStyle = '#0b1d3a';
    c.fillRect(0, 0, s, s);
    c.fillStyle = '#f4f1de';
    c.beginPath();
    c.arc(s * 0.5, s * 0.36, s * 0.2, 0, TAU);
    c.fill();
    for (let i = 0; i < 9; i++) {
      c.fillStyle = `rgba(244,241,222,${0.75 - i * 0.07})`;
      const w = s * (0.4 - i * 0.03);
      c.fillRect(s / 2 - w / 2, s * (0.64 + i * 0.04), w, s * 0.016);
    }
    c.fillStyle = '#fff';
    for (let i = 0; i < 40; i++) c.fillRect(R() * s, R() * s * 0.55, s * 0.006, s * 0.006);
  },
  // arcoíris
  (c, s) => {
    c.fillStyle = '#f6e7d8';
    c.fillRect(0, 0, s, s);
    ['#e4572e', '#f3a712', '#a8c686', '#669bbc', '#29335c'].forEach((col, i) => {
      c.strokeStyle = col;
      c.lineWidth = s * 0.075;
      c.beginPath();
      c.arc(s * 0.5, s * 0.92, s * (0.78 - i * 0.085), Math.PI, 0);
      c.stroke();
    });
  },
  // montañas de noche
  (c, s) => {
    c.fillStyle = '#10231c';
    c.fillRect(0, 0, s, s);
    c.fillStyle = '#ffe9a8';
    c.beginPath();
    c.arc(s * 0.72, s * 0.26, s * 0.1, 0, TAU);
    c.fill();
    ['#1f4d3a', '#2f6f4f', '#58a36c', '#9bd18b'].forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, s);
      for (let x = 0; x <= s; x += s / 30) {
        c.lineTo(x, s * (0.48 + i * 0.12) - Math.abs(Math.sin((x / s) * (3 + i) + i * 1.7)) * s * 0.14);
      }
      c.lineTo(s, s);
      c.fill();
    });
  },
  // diana de colores
  (c, s) => {
    const cols = ['#ff4fa3', '#7b2ff7', '#ffd23f', '#1fd1c1', '#ff7a59'];
    for (let i = 9; i > 0; i--) {
      c.fillStyle = cols[i % 5];
      c.beginPath();
      c.arc(s * 0.5, s * 0.5, s * 0.085 * i, 0, TAU);
      c.fill();
    }
  },
  // mosaico de cuartos de círculo
  (c, s, R) => {
    const k = 5;
    const t = s / k;
    const cols = ['#f25c54', '#f7b267', '#3d5a80', '#98c1d9', '#293241', '#eef4ed'];
    for (let y = 0; y < k; y++) {
      for (let x = 0; x < k; x++) {
        c.fillStyle = cols[Math.floor(R() * 6)];
        c.fillRect(x * t, y * t, t + 1, t + 1);
        c.fillStyle = cols[Math.floor(R() * 6)];
        const q = Math.floor(R() * 4);
        const qx = x * t + (q % 2) * t;
        const qy = y * t + (q >> 1) * t;
        const a0 = [0, Math.PI / 2, -Math.PI / 2, Math.PI][q];
        c.beginPath();
        c.moveTo(qx, qy);
        c.arc(qx, qy, t, a0, a0 + Math.PI / 2);
        c.fill();
      }
    }
  },
  // degradado pastel
  (c, s) => {
    c.fillStyle = '#f3ecff';
    c.fillRect(0, 0, s, s);
    [
      ['#ff8fab', 0.3, 0.3],
      ['#8ecae6', 0.72, 0.36],
      ['#ffd166', 0.4, 0.74],
      ['#b388eb', 0.74, 0.76],
    ].forEach(([col, x, y]) => {
      const g = c.createRadialGradient(s * x, s * y, 0, s * x, s * y, s * 0.42);
      g.addColorStop(0, col);
      g.addColorStop(1, `${col}00`);
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });
  },
  // ojo
  (c, s) => {
    c.fillStyle = '#111';
    c.fillRect(0, 0, s, s);
    c.fillStyle = '#ff5da2';
    c.beginPath();
    c.ellipse(s / 2, s / 2, s * 0.4, s * 0.3, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(s / 2, s / 2, s * 0.3, s * 0.2, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#2d6cdf';
    c.beginPath();
    c.arc(s / 2, s / 2, s * 0.15, 0, TAU);
    c.fill();
    c.fillStyle = '#111';
    c.beginPath();
    c.arc(s / 2, s / 2, s * 0.07, 0, TAU);
    c.fill();
  },
];

let cache = null;

/** Canvases de muestra (se generan una sola vez). */
export function getSamples() {
  if (cache) return cache;
  cache = ARTS.map((paint, i) => {
    const art = makeCanvas(ART_SIZE, ART_SIZE);
    paint(art.getContext('2d'), ART_SIZE, rng(i * 977 + 11));
    const qr = makeQR(`https://example.com/?m=${i + 1}`);
    const cv = makeCanvas(SAMPLE_SIZE, SAMPLE_SIZE);
    renderQR(cv.getContext('2d'), {
      qr,
      unit: SAMPLE_SIZE / (qr.n + 4),
      format: 'card',
      art,
      artW: ART_SIZE,
      artH: ART_SIZE,
      zoom: 1,
      px: 0,
      py: 0,
      opacity: 1,
      shape: 'ellipse',
      sx: 0,
      sy: 0,
      sw: 0.7,
      sh: 0.7,
      soft: 0.4,
      subA: 0.55,
      bgA: 1,
      prot: 0.5,
    });
    return cv;
  });
  return cache;
}
