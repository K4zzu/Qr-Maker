import { cx } from '../../lib/dom.js';

/** Deslizador de barra completa. Doble clic o ↺ lo devuelven a su valor por defecto. */
export default function Slider({ def, value, defaultValue, onChange, onReset }) {
  const { key, label, min, max, step, fmt } = def;
  const modified = Math.abs(value - defaultValue) > 1e-6;
  return (
    <label
      className={cx('sl', modified && 'is-modified')}
      style={{ '--f': `${((value - min) / (max - min)) * 100}%` }}
      onDoubleClick={onReset}
    >
      <input
        type="range"
        id={`s-${key}`}
        name={key}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span>{label}</span>
      <span>{fmt(value)}</span>
      <button
        type="button"
        className="sl__reset"
        title="Restablecer"
        aria-label={`Restablecer ${label}`}
        onClick={(e) => {
          e.preventDefault();
          onReset();
        }}
      >
        ↺
      </button>
    </label>
  );
}

export function SliderGroup({ defs, settings, defaults, onChange, onReset }) {
  return (
    <div className="sliders">
      {defs.map((def) => (
        <Slider
          key={def.key}
          def={def}
          value={settings[def.key]}
          defaultValue={defaults[def.key]}
          onChange={(v) => onChange(def.key, v)}
          onReset={() => onReset(def.key)}
        />
      ))}
    </div>
  );
}
