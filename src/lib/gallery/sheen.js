import { makeCanvas } from '../dom.js';

const STOPS = [
  [0.18, '#ff5fb000'],
  [0.3, '#ff5fb0'],
  [0.39, '#ffe66b'],
  [0.48, '#5dffc1'],
  [0.57, '#5cc8ff'],
  [0.66, '#a77bff'],
  [0.8, '#a77bff00'],
];
let url = '';

/**
 * Lámina holográfica como imagen pequeña compartida por todas las cartas. En móvil se desplaza
 * con transform: mover el degradado CSS obligaría a repintar cada carta en cada fotograma.
 */
export function getSheen() {
  if (url) return url;
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 68, 256, 188);
  STOPS.forEach(([at, color]) => grad.addColorStop(at, color));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  url = c.toDataURL('image/png');
  c.width = c.height = 0;
  return url;
}

/** Posición de la lámina de una carta según la inclinación (-1..1); `phase` la desfasa de las demás. */
export function sheenTransform(mx, my, phase) {
  // la lámina mide 260 % de la carta: puede correrse hasta 160/260 = 61,5 % de su tamaño
  const x = (0.5 + 0.5 * Math.sin(mx * 2.2 + phase)) * -61.5;
  const y = (0.5 + 0.5 * my) * -61.5;
  return `translate3d(${x.toFixed(1)}%,${y.toFixed(1)}%,0)`;
}
