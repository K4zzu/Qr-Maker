/**
 * Cartas dibujadas en un solo canvas, para pantallas táctiles. Con una capa del navegador por
 * carta, la memoria gráfica de un móvil se llena y las capas se borran y redibujan (parpadeo).
 * En un canvas cada fotograma sale completo.
 */
import { makeCanvas } from '../dom.js';
import { pieceGeometry, renderSample } from './samples.js';
import { sheenGradient } from './sheen.js';

// varias resoluciones: reducir mucho una imagen grande hace titilar los puntos del QR
const LEVELS = [160, 320, 640];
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

let cache = null;

/** Imágenes de todas las muestras, una vez. */
export function getSprites(samples) {
  cache ??= samples.map((sample) => ({
    geometry: pieceGeometry(sample),
    levels: LEVELS.map((side) => buildLevel(sample, side)),
  }));
  return cache;
}

/** Se cumple cuando las imágenes ya están listas para dibujarse (o si no se usan). */
export const spritesReady = () => Promise.all((cache ?? []).flatMap((s) => s.levels.map((l) => l.ready)));

/**
 * Dibuja todas las imágenes casi invisibles, para que suban a la GPU durante la pantalla de
 * carga y no al usarse por primera vez (el primer cambio a órbita se trababa).
 */
export function warmSprites(c, sprites) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 0.01;
  sprites.forEach((sprite) => sprite.levels.forEach((l) => c.drawImage(l.image, 0, 0, 64, 64)));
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
 * (alpha). `sheen`: { mx, my, phase, alpha } del brillo holográfico.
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
  c.drawImage(level.image, -level.w / 2, -level.h / 2, level.w, level.h);

  const { w, h, foil } = sprite.geometry;
  c.globalAlpha = pose.alpha * sheen.alpha;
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
