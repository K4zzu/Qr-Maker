import { TOUCH } from './dom.js';

/**
 * Posición normalizada (-1..1) del mouse o de la inclinación del móvil, compartida por el
 * fondo, la galería y el estudio.
 */
export const pointer = { mx: 0, my: 0 };

// Solo los elementos que usan las variables, y solo si se ven. En :root obligaría a recalcular el estilo de toda la
// página en cada fotograma (en móvil, al inclinarlo, bajaba a 25 fps). Las cartas de la galería
// las necesitan solo con mouse: en táctil su brillo lo mueve el bucle de la galería.
const TARGETS = [
  '.backdrop',
  ".app[data-view='gallery'] .hero h1",
  ".app[data-view='studio'] .shell",
  '.info-pop.is-on',
  '.lightbox',
  '.booth',
  ...(TOUCH ? [] : ['.gallery__stage']),
].join();

/** Publica la posición en `pointer` y en las variables CSS --mx, --my, --gx y --gy. */
export function setPointer(mx, my) {
  pointer.mx = mx;
  pointer.my = my;
  const vars = [
    ['--mx', mx.toFixed(3)],
    ['--my', my.toFixed(3)],
    ['--gx', `${((mx + 1) * 50).toFixed(1)}%`],
    ['--gy', `${((my + 1) * 50).toFixed(1)}%`],
  ];
  document.querySelectorAll(TARGETS).forEach((el) => {
    vars.forEach(([name, value]) => el.style.setProperty(name, value));
  });
}
