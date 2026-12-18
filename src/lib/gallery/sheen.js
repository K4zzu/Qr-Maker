const STOPS = [
  [0.18, '#ff5fb000'],
  [0.3, '#ff5fb0'],
  [0.39, '#ffe66b'],
  [0.48, '#5dffc1'],
  [0.57, '#5cc8ff'],
  [0.66, '#a77bff'],
  [0.8, '#a77bff00'],
];
const SPAN = 2.6; // la lámina es más grande que la carta y se desliza por debajo de ella

/**
 * Degradado holográfico de una carta (x, y, w, h) según la inclinación `mx`, `my` (-1..1).
 * `phase` lo desfasa del de las demás.
 */
export function sheenGradient(c, x, y, w, h, { mx, my, phase }) {
  const gx = x - (0.5 + 0.5 * Math.sin(mx * 2.2 + phase)) * w * (SPAN - 1);
  const gy = y - (0.5 + 0.5 * my) * h * (SPAN - 1);
  const g = c.createLinearGradient(gx, gy + h * SPAN * 0.27, gx + w * SPAN, gy + h * SPAN * 0.73);
  STOPS.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
}
