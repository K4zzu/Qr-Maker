/**
 * Cartas dibujadas en un solo canvas, para pantallas táctiles. Con una capa del navegador por
 * carta, la memoria gráfica de un móvil se llena y las capas se borran y redibujan (parpadeo).
 * En un canvas cada fotograma sale completo.
 */
import { makeCanvas } from '../dom.js';
import { pieceGeometry, renderSample } from './samples.js';
import { sheenGradient } from './sheen.js';
import { CELLS, moduleVisibility } from './shuffle.js';

// varias resoluciones: reducir mucho una imagen grande hace titilar los puntos del QR
export const SPRITE_LEVELS = [160, 320, 640];
const HOLO = ['#ff5fb0', '#ffe66b', '#5dffc1', '#5cc8ff', '#a77bff'];
const PAD = 0.12; // margen para la sombra, en lados de carta

function buildLevel(sample, side) {
  const piece = renderSample(sample, side);
  const real = piece.width / pieceGeometry(sample).w; // el módulo entero ajusta un poco el lado
  const pad = Math.round(real * PAD);
  const canvas = makeCanvas(piece.width + pad * 2, piece.height + pad * 2);
  const c = canvas.getContext('2d');
  c.shadowColor = 'rgba(60, 30, 120, 0.26)';
  c.shadowBlur = real * 0.06;
  c.shadowOffsetY = real * 0.026;
  c.drawImage(piece, pad, pad);
  piece.width = piece.height = 0;
  const level = { side, image: canvas, w: canvas.width / real, h: canvas.height / real };
  // como ImageBitmap la GPU la conserva y no hay que volver a subirla
  level.ready = window.createImageBitmap
    ? createImageBitmap(canvas).then(
        (bitmap) => {
          level.image = bitmap;
          canvas.width = canvas.height = 0;
        },
        () => {},
      )
    : Promise.resolve();
  return level;
}

/**
 * Imágenes de una muestra. Con `sides` vacío se van añadiendo con `add(lado)`, de menor a mayor.
 * `ready` se cumple cuando las que hay están listas para dibujarse.
 */
export function buildSprite(sample, sides = SPRITE_LEVELS) {
  const sprite = {
    geometry: pieceGeometry(sample),
    levels: [],
    ready: Promise.resolve(),
    add(side) {
      const level = buildLevel(sample, side);
      sprite.levels.push(level);
      sprite.ready = Promise.all([sprite.ready, level.ready]);
    },
  };
  sides.forEach(sprite.add);
  return sprite;
}

/** Libera la memoria de las imágenes. */
export function closeSprite(sprite) {
  sprite.ready.then(() => sprite.levels.forEach((l) => l.image.close?.()));
}

/**
 * Dibuja imágenes casi invisibles, para que suban a la GPU antes de usarse (si no, la primera vez
 * que hacen falta se traba la animación).
 */
export function warmLevels(c, levels) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 0.01;
  levels.forEach((l) => c.drawImage(l.image, 0, 0, 64, 64));
}

/**
 * Dibuja una carta a medio deshacer: los módulos que siguen en pie y, en el borde de la ola, un
 * destello de color sobre cada uno.
 */
function drawModules(c, level, geometry, { whole, cells, alpha }) {
  const sw = level.image.width / CELLS;
  const sh = level.image.height / CELLS;
  const w = level.w / CELLS;
  const h = level.h / CELLS;
  const at = (x, y) => moduleVisibility(whole, cells[y * CELLS + x]);
  for (let y = 0; y < CELLS; y++) {
    // los módulos seguidos de una fila se dibujan de una vez
    let from = -1;
    for (let x = 0; x <= CELLS; x++) {
      const on = x < CELLS && at(x, y) > 0;
      if (on && from < 0) from = x;
      if (on || from < 0) continue;
      const n = x - from;
      // se solapan un poco para que no queden rayas entre filas
      c.drawImage(level.image, from * sw, y * sh, n * sw, sh, from * w - level.w / 2, y * h - level.h / 2, n * w, h * 1.03);
      from = -1;
    }
  }
  for (let y = 0; y < CELLS; y++) {
    for (let x = 0; x < CELLS; x++) {
      const v = at(x, y);
      const px = (x + 0.5) * w - level.w / 2;
      const py = (y + 0.5) * h - level.h / 2;
      // solo sobre la carta, no en el margen de la sombra
      if (v <= 0 || v >= 1 || Math.abs(px) > geometry.w / 2 || Math.abs(py) > geometry.h / 2) continue;
      c.globalAlpha = alpha * (1 - v);
      c.fillStyle = HOLO[(x + y) % HOLO.length];
      c.fillRect(px - w * 0.44, py - h * 0.44, w * 0.88, h * 0.88);
    }
  }
}

function roundedPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

/**
 * Dibuja una carta. `pose`: centro (x, y), lado en píxeles (side), giro en grados (rot) y opacidad
 * (alpha); `whole` y `cells`, si se está deshaciendo en módulos; `shine`, cuánto brilla. `sheen`: { mx, my, phase, alpha } del brillo holográfico.
 */
export function drawSprite(c, dpr, sprite, pose, sheen) {
  const px = pose.side * dpr;
  const level = sprite.levels.find((l) => l.side >= px * 0.85) ?? sprite.levels.at(-1);
  const a = (pose.rot * Math.PI) / 180;
  const cos = Math.cos(a) * px;
  const sin = Math.sin(a) * px;
  // a partir de aquí, 1 = lado de la carta
  c.setTransform(cos, sin, -sin, cos, pose.x * dpr, pose.y * dpr);
  c.globalAlpha = pose.alpha;
  if (pose.whole < 1) {
    drawModules(c, level, sprite.geometry, pose);
    return;
  }
  c.drawImage(level.image, -level.w / 2, -level.h / 2, level.w, level.h);

  const { w, h, foil } = sprite.geometry;
  c.globalAlpha = pose.alpha * sheen.alpha * pose.shine;
  c.fillStyle = sheenGradient(c, foil.x - w / 2, foil.y - h / 2, foil.w, foil.h, sheen);
  roundedPath(c, foil.x - w / 2, foil.y - h / 2, foil.w, foil.h, foil.r);
  c.fill();
}

/** true si el punto (px, py) cae dentro de la carta. */
export function hitSprite(sprite, pose, px, py) {
  const a = (-pose.rot * Math.PI) / 180;
  const dx = (px - pose.x) / pose.side;
  const dy = (py - pose.y) / pose.side;
  const x = dx * Math.cos(a) - dy * Math.sin(a);
  const y = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(x) <= sprite.geometry.w / 2 && Math.abs(y) <= sprite.geometry.h / 2;
}
