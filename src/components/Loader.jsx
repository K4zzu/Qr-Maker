import { cx } from '../lib/dom.js';
import Scramble from './Scramble.jsx';

export default function Loader({ done }) {
  return (
    <div className={cx('loader', done && 'is-done')} aria-hidden="true">
      <div className="loader__mark">
        <i />
      </div>
      <p className="mono">
        <Scramble text="Cargando" auto />
      </p>
    </div>
  );
}
