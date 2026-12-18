import { cx } from '../lib/dom.js';
import Scramble from './Scramble.jsx';

const N = 13;
const HOLO = ['#ff5fb0', '#ffe66b', '#5dffc1', '#5cc8ff', '#a77bff'];
const FINDERS = [
  [0, 0],
  [N - 5, 0],
  [0, N - 5],
];
// módulos de un QR decorativo; las esquinas vacías son de FINDERS
const PATTERN = [
  '......#......',
  '.............',
  '......#......',
  '......#......',
  '.............',
  '......#......',
  '#.##.#..#.#.#',
  '......#.##..#',
  '.......#..#..',
  '......##.#.##',
  '........##.#.',
  '......#.#..##',
  '......##.#.#.',
];

const MODULES = [];
for (let r = 0; r < N; r++) {
  for (let c = 0; c < N; c++) {
    if (PATTERN[r][c] !== '#') continue;
    MODULES.push({
      '--c': c,
      '--r': r,
      '--i': c + r,
      '--h': HOLO[(c + r * 2) % HOLO.length],
      // al terminar, cada módulo sale volando desde el centro
      '--dx': c - (N - 1) / 2,
      '--dy': r - (N - 1) / 2,
    });
  }
}

/**
 * Pantalla de carga: un QR que se arma módulo a módulo mientras lo recorre la línea del lector.
 * Al terminar se dispersa, a la vez que las cartas de la galería salen del centro.
 * Las tres esquinas están también en index.html, para que se vean antes de cargar el JavaScript.
 */
export default function Loader({ done }) {
  return (
    <div className={cx('loader', done && 'is-done')} aria-hidden="true">
      <div className="loader__qr">
        {FINDERS.map(([c, r]) => (
          <b key={`${c}-${r}`} style={{ '--c': c, '--r': r, '--dx': c ? 6 : -6, '--dy': r ? 6 : -6 }} />
        ))}
        {MODULES.map((style, i) => (
          <i key={i} style={style} />
        ))}
        <span className="loader__scan" />
      </div>
      <p className="mono">
        <Scramble text="Cargando" auto />
      </p>
    </div>
  );
}
