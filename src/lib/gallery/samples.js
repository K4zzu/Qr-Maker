/** Muestras de la galería: arte generativo con un QR visual encima. */
import { makeCanvas } from '../dom.js';
import { layoutOf, renderQR } from '../qr/core.js';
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

/** Traza una mancha orgánica cerrada y suave (sin rellenar) de radio aproximado r. */
function blob(c, x, y, r, R, n = 9) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const q = r * (0.62 + R() * 0.62);
    pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q]);
  }
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const p0 = pts[i % n];
    const p1 = pts[(i + 1) % n];
    const mx = (p0[0] + p1[0]) / 2;
    const my = (p0[1] + p1[1]) / 2;
    if (i) c.quadraticCurveTo(p0[0], p0[1], mx, my);
    else c.moveTo(mx, my);
  }
  c.closePath();
}

/** Rellena un polígono dado en coordenadas 0..1. */
function poly(c, s, color, pts) {
  c.fillStyle = color;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s)));
  c.fill();
}

/*
 * Obras: (contexto, lado, azar, j, pick).
 * `j(v, d)` mueve el valor `v` hasta ±d y `pick(v, opciones)` lo cambia por otro. En el mazo
 * inicial los dos devuelven `v`, así que las primeras obras son siempre las originales.
 */
const ARTS = [
  // recortes: manchas negras y garabatos sobre blanco
  (c, s, R, j, pick) => {
    c.fillStyle = pick('#fff', ['#ffe9a8', '#ffd9e4', '#d8f3ff', '#e2ffe0']);
    c.fillRect(0, 0, s, s);
    c.fillStyle = c.strokeStyle = pick('#0b0b0d', ['#1b1464', '#7a0c2e', '#0b3d2e']);
    c.lineCap = 'round';
    for (let i = 0; i < 13; i++) {
      const x = ((i % 4) + 0.5) * (s / 4) + (R() - 0.5) * s * 0.12;
      const y = (Math.floor(i / 4) + 0.5) * (s / 3.4) + (R() - 0.5) * s * 0.1;
      blob(c, x, y, s * (0.075 + R() * 0.075), R, 7 + (i % 4));
      c.fill();
    }
    for (let i = 0; i < 9; i++) {
      const x = R() * s;
      const y = R() * s;
      const k = s * 0.022;
      c.lineWidth = s * 0.014;
      c.beginPath();
      if (i % 3 === 0) {
        c.moveTo(x - k, y - k);
        c.lineTo(x + k, y + k);
        c.moveTo(x + k, y - k);
        c.lineTo(x - k, y + k);
      } else if (i % 3 === 1) {
        for (let q = -2; q <= 2; q += 0.2) c.lineTo(x + q * k, y + Math.sin(q * 3) * k * 0.6);
      } else {
        c.arc(x, y, k * 0.7, 0, TAU);
      }
      c.stroke();
    }
  },
  // geometría de escuela: círculos, cápsulas y líneas finas
  (c, s, R, j) => {
    c.fillStyle = '#f2ecdf';
    c.fillRect(0, 0, s, s);
    const capX = j(0.6, 0.14);
    const capY = j(0.56, 0.14);
    const cols = ['#7c3aed', '#f2a900', '#e4572e', '#14213d'];
    c.fillStyle = cols[1];
    c.beginPath();
    c.arc(s * j(0.66, 0.18), s * j(0.24, 0.06), s * j(0.15, 0.05), 0, TAU);
    c.fill();
    c.fillStyle = cols[2];
    c.beginPath();
    c.arc(s * j(0.36, 0.12), s * j(0.5, 0.1), s * j(0.17, 0.06), 0, TAU);
    c.fill();
    c.fillStyle = cols[3];
    c.beginPath();
    c.arc(s * capX, s * capY, s * 0.13, Math.PI, 0);
    c.lineTo(s * (capX + 0.13), s * 0.74);
    c.arc(s * capX, s * 0.74, s * 0.13, 0, Math.PI);
    c.closePath();
    c.fill();
    c.fillStyle = cols[0];
    c.beginPath();
    c.arc(s * j(0.3, 0.12), s * j(0.78, 0.06), s * j(0.12, 0.05), j(-Math.PI / 2, 1.5), j(Math.PI / 2, 0.2));
    c.fill();
    c.strokeStyle = '#2b2a28';
    c.lineWidth = s * 0.012;
    c.lineCap = 'round';
    c.beginPath();
    const [h1, h2, v1, v2] = [j(0.5, 0.12), j(0.66, 0.1), j(0.3, 0.12), j(0.82, 0.08)];
    c.moveTo(s * 0.08, s * h1);
    c.lineTo(s * 0.92, s * h1);
    c.moveTo(s * v1, s * 0.08);
    c.lineTo(s * v1, s * 0.92);
    c.moveTo(s * 0.2, s * h2);
    c.lineTo(s * 0.86, s * h2);
    c.moveTo(s * v2, s * 0.2);
    c.lineTo(s * v2, s * h2);
    c.stroke();
  },
  // líneas de nivel gruesas a dos tintas
  (c, s, R) => {
    const id = c.createImageData(s, s);
    const d = id.data;
    const A = [52, 31, 151];
    const B = [183, 240, 214];
    const o1 = R() * 6;
    const o2 = R() * 6;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const u = x / s;
        const v = y / s;
        const f =
          Math.sin(u * 5 + o1) +
          Math.sin(v * 4.3 + o2) +
          Math.sin((u + v) * 3.4) +
          0.8 * Math.sin(Math.hypot(u - 0.6, v - 0.4) * 9);
        const t = f * 1.7 - Math.floor(f * 1.7);
        const col = t < 0.42 ? A : B;
        const k = (y * s + x) * 4;
        d[k] = col[0];
        d[k + 1] = col[1];
        d[k + 2] = col[2];
        d[k + 3] = 255;
      }
    }
    c.putImageData(id, 0, 0);
  },
  // collage: recortes con textura y borde de papel
  (c, s, R) => {
    c.fillStyle = '#1463ff';
    c.fillRect(0, 0, s, s);
    const pal = [
      ['#ff5a36', '#111'],
      ['#ffd60a', '#111'],
      ['#17b26a', '#ff9ecd'],
      ['#ff9ecd', '#17b26a'],
      ['#111', '#f4f1ea'],
      ['#ff8a00', '#1463ff'],
      ['#f4f1ea', '#ff5a36'],
    ];
    for (let i = 0; i < 11; i++) {
      const x = ((i % 4) + 0.3 + R() * 0.4) * (s / 3.6) - s * 0.05;
      const y = (Math.floor(i / 4) + 0.3 + R() * 0.4) * (s / 2.6);
      const r = s * (0.15 + R() * 0.07);
      const [fill, ink] = pal[i % 7];
      blob(c, x, y, r, R, 8);
      c.strokeStyle = '#f6f3ee';
      c.lineWidth = s * 0.03;
      c.lineJoin = 'round';
      c.stroke();
      c.fillStyle = fill;
      c.fill();
      // textura recortada dentro de la mancha: lunares, rayas, cuadrícula u ondas
      c.save();
      c.clip();
      c.fillStyle = c.strokeStyle = ink;
      c.lineWidth = s * 0.012;
      const texture = i % 4;
      for (let q = 0; q < 14; q++) {
        const o = (q / 14 - 0.5) * r * 2.6;
        if (texture === 0) {
          for (let w = 0; w < 8; w++) {
            c.beginPath();
            c.arc(x + o + (w & 1 ? r * 0.09 : 0), y + (w / 8 - 0.5) * r * 2.6, r * 0.055, 0, TAU);
            c.fill();
          }
        } else if (texture === 1) {
          c.beginPath();
          c.moveTo(x - r * 1.4, y + o);
          c.lineTo(x + r * 1.4, y + o + r * 0.3);
          c.stroke();
        } else if (texture === 2) {
          c.beginPath();
          c.moveTo(x + o, y - r * 1.4);
          c.lineTo(x + o, y + r * 1.4);
          c.moveTo(x - r * 1.4, y + o);
          c.lineTo(x + r * 1.4, y + o);
          c.stroke();
        } else {
          c.beginPath();
          for (let w = -1.4; w <= 1.4; w += 0.1) c.lineTo(x + w * r, y + o + Math.sin(w * 9 + q) * r * 0.07);
          c.stroke();
        }
      }
      c.restore();
    }
  },
  // capas onduladas: del vino al amarillo, con negro delante
  (c, s, R, j) => {
    c.fillStyle = '#ece3d0';
    c.fillRect(0, 0, s, s);
    const wave = (col, y0, amp, f, ph) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, s);
      for (let x = 0; x <= s; x += s / 50) {
        c.lineTo(x, s * y0 + Math.sin((x / s) * f + ph) * s * amp + Math.sin((x / s) * f * 2.3 + ph * 2) * s * amp * 0.4);
      }
      c.lineTo(s, s);
      c.fill();
    };
    wave('#5b0f3c', j(0.36, 0.05), j(0.09, 0.03), 5, j(0.4, 3));
    wave('#b5179e', j(0.46, 0.03), j(0.08, 0.03), 6, j(1.6, 3));
    wave('#f72585', j(0.57, 0.03), j(0.07, 0.02), 5.5, j(2.9, 3));
    wave('#ff8500', j(0.68, 0.03), j(0.05, 0.02), 7, j(0.8, 3));
    wave('#ffd166', j(0.78, 0.03), j(0.04, 0.02), 6, j(2.2, 3));
    c.fillStyle = '#0c0c0e';
    blob(c, s * 0.14, s * 0.78, s * 0.27, R, 7);
    c.fill();
    blob(c, s * 0.86, s * 0.62, s * 0.21, R, 7);
    c.fill();
    c.fillStyle = '#ece3d0';
    blob(c, s * 0.22, s * 0.92, s * 0.11, R, 6);
    c.fill();
  },
  // cubos isométricos con caras rayadas
  (c, s, R) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, s, s);
    const a = s * 0.2;
    const h = a * 0.866;
    const ink = '#12205c';
    const face = (p0, e1, e2) => {
      const n = [3, 5, 8, 12][Math.floor(R() * 4)];
      c.fillStyle = '#fff';
      c.beginPath();
      c.moveTo(p0[0], p0[1]);
      c.lineTo(p0[0] + e1[0], p0[1] + e1[1]);
      c.lineTo(p0[0] + e1[0] + e2[0], p0[1] + e1[1] + e2[1]);
      c.lineTo(p0[0] + e2[0], p0[1] + e2[1]);
      c.closePath();
      c.fill();
      c.fillStyle = ink;
      for (let i = 0; i < n; i++) {
        const t0 = i / n;
        const t1 = t0 + 0.5 / n;
        c.beginPath();
        c.moveTo(p0[0] + e2[0] * t0, p0[1] + e2[1] * t0);
        c.lineTo(p0[0] + e1[0] + e2[0] * t0, p0[1] + e1[1] + e2[1] * t0);
        c.lineTo(p0[0] + e1[0] + e2[0] * t1, p0[1] + e1[1] + e2[1] * t1);
        c.lineTo(p0[0] + e2[0] * t1, p0[1] + e2[1] * t1);
        c.fill();
      }
    };
    for (let r = -1; r < 5; r++) {
      for (let q = -1; q < 4; q++) {
        const x = q * 2 * h + (r & 1 ? h : 0);
        const y = r * 1.5 * a;
        face([x, y - a], [h, a / 2], [-h, a / 2]);
        face([x - h, y - a / 2], [h, a / 2], [0, a]);
        face([x, y], [h, -a / 2], [0, a]);
      }
    }
  },
  // cordillera plana al atardecer
  (c, s, R, j) => {
    c.fillStyle = '#e9d5ff';
    c.fillRect(0, 0, s, s);
    poly(c, s, '#d4b3ff', [
      [0, 0.3],
      [1, 0.16],
      [1, 1],
      [0, 1],
    ]);
    c.fillStyle = '#ff5d73';
    c.beginPath();
    c.arc(s * j(0.34, 0.26), s * j(0.26, 0.06), s * j(0.1, 0.03), 0, TAU);
    c.fill();
    poly(c, s, '#7fb7be', [
      [0.4, 0.62],
      [j(0.8, 0.14), j(0.3, 0.08)],
      [1.1, 0.56],
      [1.1, 1],
      [0.4, 1],
    ]);
    poly(c, s, '#5a7d9a', [
      [-0.1, 0.58],
      [j(0.22, 0.16), j(0.38, 0.09)],
      [1.1, j(0.78, 0.12)],
      [1.1, 1],
      [-0.1, 1],
    ]);
    poly(c, s, '#2f4b6e', [
      [-0.1, 0.74],
      [j(0.24, 0.14), j(0.56, 0.06)],
      [j(0.58, 0.05), 0.7],
      [j(0.7, 0.06), j(0.62, 0.06)],
      [1.1, 0.74],
      [1.1, 1],
      [-0.1, 1],
    ]);
    poly(c, s, '#161a33', [
      [0, 0.93],
      [1, 0.95],
      [1, 1],
      [0, 1],
    ]);
  },
  // eclipse: haz de líneas finas en remolino alrededor de un disco
  (c, s, R, j, pick) => {
    const night = pick('#0d0d12', ['#1a0b2e', '#071a2c', '#2b0a14']);
    const rays = pick('rgba(238,232,196,.8)', ['rgba(255,170,190,.85)', 'rgba(160,230,255,.85)', 'rgba(190,255,200,.8)']);
    const [ex, ey, swirl] = [s * j(0.5, 0.14), s * j(0.5, 0.12), j(0.55, 0.9)];
    c.fillStyle = night;
    c.fillRect(0, 0, s, s);
    c.strokeStyle = rays;
    c.lineWidth = s * 0.0035;
    const r = s * j(0.13, 0.04);
    for (let i = 0; i < 150; i++) {
      const a = (i / 150) * TAU;
      const x = ex + Math.cos(a) * r;
      const y = ey + Math.sin(a) * r;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a + swirl) * s * 1.4, y + Math.sin(a + swirl) * s * 1.4);
      c.stroke();
    }
    c.fillStyle = night;
    c.beginPath();
    c.arc(ex, ey, r, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(238,232,196,.7)';
    for (let i = 0; i < 40; i++) c.fillRect(R() * s, R() * s, s * 0.004, s * 0.004);
  },
  // pico con el sol detrás y un sendero
  (c, s, R, j) => {
    const stretch = j(1, 0.16);
    c.fillStyle = '#fff1dc';
    c.fillRect(0, 0, s, s);
    c.fillStyle = '#ff7aa8';
    c.beginPath();
    c.arc(s * j(0.5, 0.2), s * j(0.36, 0.08), s * j(0.17, 0.05), 0, TAU);
    c.fill();
    // la montaña se desplaza y se estira desde su base
    c.translate(s * j(0, 0.12), s * (1 - stretch));
    c.scale(1, stretch);
    c.fillStyle = '#143b36';
    c.beginPath();
    c.moveTo(-s * 0.2, s * 1.1);
    c.lineTo(-s * 0.05, s);
    c.quadraticCurveTo(s * 0.3, s * 0.62, s * 0.47, s * 0.36);
    c.quadraticCurveTo(s * 0.5, s * 0.31, s * 0.53, s * 0.36);
    c.quadraticCurveTo(s * 0.7, s * 0.62, s * 1.05, s);
    c.lineTo(s * 1.2, s * 1.1);
    c.fill();
    c.fillStyle = '#4f9d8f';
    [
      [0.4, 0.52, 0.2, 0.8],
      [0.33, 0.66, 0.08, 0.92],
      [0.62, 0.52, 0.84, 0.84],
      [0.6, 0.7, 0.74, 0.96],
    ].forEach(([x0, y0, x1, y1]) => {
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      c.beginPath();
      c.moveTo(x0 * s, y0 * s);
      c.quadraticCurveTo(mx * s + s * 0.03, my * s - s * 0.03, x1 * s, y1 * s);
      c.quadraticCurveTo(mx * s - s * 0.02, my * s + s * 0.05, x0 * s, y0 * s);
      c.fill();
    });
    c.strokeStyle = '#fff1dc';
    c.lineWidth = s * 0.03;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(s * 0.5, s * 0.6);
    c.bezierCurveTo(s * 0.42, s * 0.72, s * 0.6, s * 0.8, s * 0.5, s * 0.9);
    c.bezierCurveTo(s * 0.46, s * 0.95, s * 0.52, s * 0.98, s * 0.56, s * 1.02);
    c.stroke();
  },
];

// figura de cada obra, en el orden de ARTS. Elegidas para que en la espiral (que las recorre de
// 7 en 7) no queden dos iguales seguidas
const ART_FORMATS = ['bubble', 'bubble', 'ticket', 'stamp', 'card', 'card', 'stamp', 'ticket', 'polaroid'];

// zona de la lámina holográfica dentro de cada figura, en módulos: margen por los cuatro lados,
// margen extra abajo y radio de las esquinas
const FOIL = {
  card: { inset: 0, bottom: 0, radius: 1.4 },
  polaroid: { inset: 0, bottom: 0, radius: 0.7 },
  stamp: { inset: 0.7, bottom: 0, radius: 0.3 }, // por dentro de las perforaciones
  ticket: { inset: 1.8, bottom: 0, radius: 0.1 }, // hasta la línea punteada
  bubble: { inset: 0, bottom: 3, radius: 2.4 }, // sin la cola
};

const SAMPLE_OPTS = {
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
};

/** Lado del cuadrado con la misma área que la pieza, en módulos: así todas se ven de tamaño parecido. */
const sideOf = (L) => Math.sqrt(L.w * L.h);

/**
 * Medidas de una pieza en lados de carta (la carta es un cuadrado de lado 1): ancho, alto y zona
 * de la lámina holográfica.
 */
export function pieceGeometry({ format, qr, caption = '' }) {
  const L = layoutOf(format, qr.n, caption);
  const f = FOIL[format];
  const side = sideOf(L);
  return {
    w: L.w / side,
    h: L.h / side,
    foil: {
      x: f.inset / side,
      y: f.inset / side,
      w: (L.w - f.inset * 2) / side,
      h: (L.h - f.inset * 2 - f.bottom) / side,
      r: f.radius / side,
    },
  };
}

/** Las mismas medidas como variables CSS (ver .holo en base.css). */
export function pieceBox(sample) {
  const { w, h, foil } = pieceGeometry(sample);
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  return {
    '--pw': pct(w),
    '--ph': pct(h),
    '--foil': `${pct(foil.y / h)} ${pct(foil.x / w)} ${pct(1 - (foil.y + foil.h) / h)}`,
    '--fr': `${pct(foil.r / foil.w)} / ${pct(foil.r / foil.h)}`,
  };
}

/**
 * Dibuja una muestra, con su figura, para una carta de unos `px` píxeles de lado.
 * El tamaño de módulo es entero: así no aparecen rayas finas entre módulos al escalar.
 */
export function renderSample(sample, px, canvas = makeCanvas(1, 1)) {
  const L = layoutOf(sample.format, sample.qr.n, '');
  const unit = Math.max(1, Math.round(px / sideOf(L)));
  canvas.width = unit * L.w;
  canvas.height = unit * L.h;
  renderQR(canvas.getContext('2d'), { ...SAMPLE_OPTS, format: sample.format, qr: sample.qr, art: sample.art, unit });
  return canvas;
}

/** Gira el tono de los colores sin tocar blancos, grises ni negros, y opcionalmente refleja. */
function recolor(canvas, hue, mirror) {
  const c = canvas.getContext('2d');
  const data = c.getImageData(0, 0, ART_SIZE, ART_SIZE);
  const d = data.data;
  const cos = Math.cos(hue * TAU);
  const sin = Math.sin(hue * TAU);
  // rotación de tono que conserva la luminancia (la misma de hue-rotate en CSS; Safari no
  // tiene ctx.filter)
  const m = [
    0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928,
    0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283,
    0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072,
  ];
  for (let i = 0; i < d.length; i += 4) {
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    d[i] = m[0] * r + m[1] * g + m[2] * b;
    d[i + 1] = m[3] * r + m[4] * g + m[5] * b;
    d[i + 2] = m[6] * r + m[7] * g + m[8] * b;
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.putImageData(data, 0, 0);
  if (mirror) {
    const copy = makeCanvas(ART_SIZE, ART_SIZE);
    copy.getContext('2d').drawImage(canvas, 0, 0);
    c.setTransform(-1, 0, 0, 1, ART_SIZE, 0);
    c.drawImage(copy, 0, 0);
    c.setTransform(1, 0, 0, 1, 0, 0);
    copy.width = copy.height = 0;
  }
}

export const SAMPLE_COUNT = ARTS.length;

/**
 * Crea una muestra: `art` es el número de obra, `format` su figura y `seed` la semilla. Con
 * `original`, la obra sale sin variaciones.
 */
export function createSample({ art, format, seed, original = false }) {
  const canvas = makeCanvas(ART_SIZE, ART_SIZE);
  const random = rng(seed ^ 0x5f3759df);
  const j = original ? (v) => v : (v, d) => v + (random() * 2 - 1) * d;
  const pick = original ? (v) => v : (v, options) => [v, ...options][Math.floor(random() * (options.length + 1))];
  ARTS[art](canvas.getContext('2d'), ART_SIZE, rng(seed), j, pick);
  if (!original) recolor(canvas, random(), random() < 0.5);
  return { art: canvas, format, qr: makeQR(`https://example.com/?m=${art + 1}`) };
}

/** Las muestras del principio, siempre las mismas. */
export const firstSamples = () =>
  ARTS.map((_, i) => createSample({ art: i, format: ART_FORMATS[i], seed: i * 977 + 11, original: true }));

/**
 * Imagen PNG de una muestra, para que las cartas hechas con HTML la compartan en vez de tener un
 * canvas cada una. A doble resolución: nítida en pantallas de alta densidad.
 */
export function sampleUrl(sample) {
  if (!sample.url) {
    const canvas = renderSample(sample, SAMPLE_SIZE * 2);
    sample.url = canvas.toDataURL('image/png');
    canvas.width = canvas.height = 0;
  }
  return sample.url;
}
