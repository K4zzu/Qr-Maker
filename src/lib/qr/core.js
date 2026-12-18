/**
 * Motor de render de QR visuales. Funciones puras sobre un contexto 2D de canvas:
 * no dependen de React ni del DOM de la página.
 */
import { makeCanvas } from '../dom.js';

// Canvas auxiliar reutilizado para leer la luminancia de la imagen por módulo.
// Crear uno por render agota la memoria de canvas de iOS Safari (los canvas salen en blanco).
let lumScratch = null;
function lumCanvas(n) {
  if (!lumScratch) lumScratch = makeCanvas(n, n);
  if (lumScratch.width !== n || lumScratch.height !== n) {
    lumScratch.width = n;
    lumScratch.height = n;
  }
  return lumScratch;
}

/** Posiciones de los patrones de alineación para una versión de QR. */
export function alignPos(ver) {
  if (ver === 1) return [];
  const n = Math.floor(ver / 7) + 2;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
  const res = [6];
  for (let pos = ver * 4 + 10; res.length < n; pos -= step) res.splice(1, 0, pos);
  return res;
}

/** Tipo de módulo: 'finder', 'align', 'timing' o 'data'. Solo los de datos se dibujan como puntos. */
export function moduleKind(n, r, c, ap) {
  if ((r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8)) return 'finder';
  for (const ar of ap) {
    for (const ac of ap) {
      if ((ar < 9 && ac < 9) || (ar < 9 && ac > n - 10) || (ar > n - 10 && ac < 9)) continue;
      if (Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2) return 'align';
    }
  }
  if (r === 6 || c === 6) return 'timing';
  return 'data';
}

/** 1 = dentro del sujeto, 0 = fondo. x, y en 0..1 sobre el área del QR. */
export function maskAt(o, x, y) {
  if (o.shape === 'off') return 0;
  const u = (x - (0.5 + o.sx)) / (o.sw / 2);
  const v = (y - (0.5 + o.sy)) / (o.sh / 2);
  const d = o.shape === 'rect' ? Math.max(Math.abs(u), Math.abs(v)) : Math.sqrt(u * u + v * v);
  if (o.soft <= 0) return d <= 1 ? 1 : 0;
  return Math.max(0, Math.min(1, (1 - d) / o.soft));
}

function drawArt(c, o, x, y, s) {
  const k = Math.max(s / o.artW, s / o.artH) * o.zoom;
  const w = o.artW * k;
  const h = o.artH * k;
  c.save();
  c.beginPath();
  c.rect(x, y, s, s);
  c.clip();
  c.globalAlpha = o.opacity;
  c.drawImage(o.art, x + (s - w) / 2 + o.px * s, y + (s - h) / 2 + o.py * s, w, h);
  c.restore();
}

/** Medidas de cada figura en módulos: margen lateral M, margen superior top, ancho w y alto h. */
export function layoutOf(format, n, caption) {
  const extra = caption ? 2 : 0;
  switch (format) {
    case 'stamp':
      return { M: 3, top: 3, w: n + 6, h: n + 6 + extra };
    case 'ticket':
      return { M: 4, top: 4, w: n + 8, h: n + 8 + extra };
    case 'bubble':
      return { M: 3, top: 3, w: n + 6, h: n + 9 };
    case 'polaroid':
      return { M: 2, top: 2, w: n + 4, h: n + 9 };
    default:
      return { M: 2, top: 2, w: n + 4, h: n + 4 };
  }
}

function roundRect(p, x, y, w, h, r) {
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
}

/** Silueta de la pieza: tarjeta, sello perforado, burbuja, ticket o polaroid. */
function shapePath(f, W, H, u) {
  const p = new Path2D();
  const CCW = true;
  const PI = Math.PI;
  if (f === 'stamp') {
    const cx = Math.max(8, Math.round(W / (u * 2.1)));
    const cy = Math.max(8, Math.round(H / (u * 2.1)));
    const sx = W / cx;
    const sy = H / cy;
    const r = Math.min(sx, sy) * 0.27;
    p.moveTo(0, 0);
    for (let i = 0; i < cx; i++) {
      const q = sx * (i + 0.5);
      p.lineTo(q - r, 0);
      p.arc(q, 0, r, PI, 0, CCW);
    }
    p.lineTo(W, 0);
    for (let i = 0; i < cy; i++) {
      const q = sy * (i + 0.5);
      p.lineTo(W, q - r);
      p.arc(W, q, r, -PI / 2, PI / 2, CCW);
    }
    p.lineTo(W, H);
    for (let i = cx - 1; i >= 0; i--) {
      const q = sx * (i + 0.5);
      p.lineTo(q + r, H);
      p.arc(q, H, r, 0, PI, CCW);
    }
    p.lineTo(0, H);
    for (let i = cy - 1; i >= 0; i--) {
      const q = sy * (i + 0.5);
      p.lineTo(0, q + r);
      p.arc(0, q, r, PI / 2, -PI / 2, CCW);
    }
    p.closePath();
  } else if (f === 'ticket') {
    const r = u * 2;
    const nr = u * 1.2;
    const c = H / 2;
    p.moveTo(r, 0);
    p.lineTo(W - r, 0);
    p.arc(W, 0, r, PI, PI / 2, CCW);
    p.lineTo(W, c - nr);
    p.arc(W, c, nr, -PI / 2, PI / 2, CCW);
    p.lineTo(W, H - r);
    p.arc(W, H, r, -PI / 2, PI, CCW);
    p.lineTo(r, H);
    p.arc(0, H, r, 0, -PI / 2, CCW);
    p.lineTo(0, c + nr);
    p.arc(0, c, nr, PI / 2, -PI / 2, CCW);
    p.lineTo(0, r);
    p.arc(0, 0, r, PI / 2, 0, CCW);
    p.closePath();
  } else if (f === 'bubble') {
    // cuerpo redondeado con la cola abajo a la izquierda
    const B = H - u * 3;
    const r = u * 2.4;
    const t0 = W * 0.2;
    const t1 = t0 + u * 3.6;
    p.moveTo(r, 0);
    p.arcTo(W, 0, W, B, r);
    p.arcTo(W, B, 0, B, r);
    p.lineTo(t1, B);
    p.lineTo(t0 - u * 0.6, H);
    p.lineTo(t0, B);
    p.arcTo(0, B, 0, 0, r);
    p.arcTo(0, 0, W, 0, r);
    p.closePath();
  } else {
    roundRect(p, 0, 0, W, H, u * (f === 'polaroid' ? 0.7 : 1.4));
  }
  return p;
}

/** Partes propias de cada figura: línea punteada del ticket y leyendas. */
function decor(ctx, o, W, H, u, n) {
  const f = o.format;
  const cap = o.caption ? String(o.caption).toUpperCase() : '';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = (t, y, size, color) => {
    ctx.fillStyle = color;
    ctx.font = `600 ${u * size}px "JetBrains Mono", ui-monospace, monospace`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${u * size * 0.16}px`;
    ctx.fillText(t, W / 2, y, W - u * 3);
  };
  if (f === 'ticket') {
    ctx.strokeStyle = 'rgba(26,16,38,.8)';
    ctx.lineWidth = u * 0.1;
    ctx.setLineDash([u * 0.55, u * 0.4]);
    ctx.strokeRect(u * 1.8, u * 1.8, W - u * 3.6, H - u * 3.6);
    ctx.setLineDash([]);
  }
  if (f === 'polaroid') {
    if (cap) text(cap, (n + 2) * u + (H - (n + 2) * u) / 2, 1.5, 'rgba(26,16,38,.86)');
  } else if ((f === 'stamp' || f === 'ticket') && cap) {
    text(cap, H - u * (f === 'ticket' ? 3.6 : 2.45), 1.05, 'rgba(26,16,38,.86)');
  }
  ctx.restore();
}

/**
 * Dibuja el QR visual completo en ctx y devuelve [ancho, alto] en píxeles.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} o opciones: qr {n, m}, unit, format, art, artW, artH, zoom, px, py, opacity,
 *   shape, sx, sy, sw, sh, soft, subA, bgA, prot, relief, caption.
 */
export function renderQR(ctx, o) {
  const { n, m } = o.qr;
  const u = o.unit;
  const L = layoutOf(o.format, n, o.caption);
  const W = L.w * u;
  const H = L.h * u;
  const q0 = L.M * u;
  const q1 = L.top * u;
  const qs = n * u;

  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const sp = shapePath(o.format, W, H, u);
  const rel = o.relief || 0;
  ctx.fillStyle = '#fff';
  ctx.fill(sp);

  if (rel > 0) {
    // relieve: sombra interior en el borde, como papel grueso troquelado
    ctx.save();
    ctx.clip(sp);
    const inv = new Path2D();
    const S = Math.max(W, H);
    inv.rect(-S, -S, 3 * S, 3 * S);
    inv.addPath(sp);
    ctx.fillStyle = '#000';
    ctx.shadowColor = `rgba(45,25,80,${0.5 * rel})`;
    ctx.shadowBlur = u * 1.1;
    ctx.shadowOffsetX = -u * 0.32;
    ctx.shadowOffsetY = -u * 0.32;
    ctx.fill(inv, 'evenodd');
    ctx.shadowColor = `rgba(45,25,80,${0.16 * rel})`;
    ctx.shadowBlur = u * 0.45;
    ctx.shadowOffsetX = u * 0.12;
    ctx.shadowOffsetY = u * 0.12;
    ctx.fill(inv, 'evenodd');
    ctx.restore();
  }
  decor(ctx, o, W, H, u, n);

  // luminancia de la imagen por módulo: decide cuánto hay que reforzar cada punto
  let lum = null;
  if (o.art) {
    drawArt(ctx, o, q0, q1, qs);
    const t = lumCanvas(n);
    const tc = t.getContext('2d', { willReadFrequently: true });
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.globalAlpha = 1;
    tc.fillStyle = '#fff';
    tc.fillRect(0, 0, n, n);
    tc.imageSmoothingQuality = 'high';
    drawArt(tc, o, 0, 0, n);
    const d = tc.getImageData(0, 0, n, n).data;
    lum = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) {
      lum[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
    }
  }

  const ap = alignPos((n - 17) / 4);
  const dot = u * (0.3 + 0.2 * o.prot);
  const off = (u - dot) / 2;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      const dark = m[i];
      const kind = moduleKind(n, r, c, ap);
      const x = q0 + c * u;
      const y = q1 + r * u;
      if (kind !== 'data') {
        if (!dark && !lum) continue;
        ctx.globalAlpha = 1;
        ctx.fillStyle = dark ? '#000' : '#fff';
        const bleed = dark ? 0.4 : 0;
        ctx.fillRect(x, y, u + bleed, u + bleed);
        continue;
      }
      if (!dark && !lum) continue;
      const lv = lum ? lum[i] : 1;
      const conflict = dark ? lv : 1 - lv;
      let a = o.bgA + (o.subA - o.bgA) * maskAt(o, (c + 0.5) / n, (r + 0.5) / n);
      a = Math.max(a, Math.min(1, o.prot * 1.25 * conflict));
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = dark ? '#000' : '#fff';
      ctx.fillRect(x + off, y + off, dot, dot);
    }
  }
  ctx.restore();
  return [W, H];
}
