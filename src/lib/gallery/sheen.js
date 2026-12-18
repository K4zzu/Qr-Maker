const STOPS = [
  [0.18, '#ff5fb000'],
  [0.3, '#ff5fb0'],
  [0.39, '#ffe66b'],
  [0.48, '#5dffc1'],
  [0.57, '#5cc8ff'],
  [0.66, '#a77bff'],
  [0.8, '#a77bff00'],
];
const SIDE = 160;

/**
 * Pinta la lámina holográfica en el canvas pequeño de una carta. En móvil se desplaza con
 * transform: mover el degradado CSS obligaría a repintar cada carta en cada fotograma. Tiene que
 * ser un canvas: es una textura que la GPU estira, mientras que un <img> del mismo tamaño en
 * pantalla crea una capa a resolución completa por carta (inclinando el móvil bajaba a 25 fps).
 */
export function paintSheen(canvas) {
  if (!canvas || canvas.width === SIDE) return;
  canvas.width = canvas.height = SIDE;
  const g = canvas.getContext('2d');
  const grad = g.createLinearGradient(0, SIDE * 0.27, SIDE, SIDE * 0.73);
  STOPS.forEach(([at, color]) => grad.addColorStop(at, color));
  g.fillStyle = grad;
  g.fillRect(0, 0, SIDE, SIDE);
}

/** Posición de la lámina de una carta según la inclinación (-1..1); `phase` la desfasa de las demás. */
export function sheenTransform(mx, my, phase) {
  // la lámina mide 260 % de la carta: puede correrse hasta 160/260 = 61,5 % de su tamaño
  const x = (0.5 + 0.5 * Math.sin(mx * 2.2 + phase)) * -61.5;
  const y = (0.5 + 0.5 * my) * -61.5;
  return `translate3d(${x.toFixed(1)}%,${y.toFixed(1)}%,0)`;
}
