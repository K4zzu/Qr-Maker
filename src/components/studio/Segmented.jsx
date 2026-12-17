import { useLayoutEffect, useRef } from 'react';
import Scramble from '../Scramble.jsx';

/** Control segmentado con una píldora que se desliza hasta la opción elegida. */
export default function Segmented({ options, value, onChange, label, visible = true }) {
  const boxRef = useRef(null);

  useLayoutEffect(() => {
    if (!visible) return;
    const box = boxRef.current;
    const place = () => {
      const b = box.querySelector('[aria-pressed="true"]');
      if (!b || !b.offsetWidth) return;
      box.style.setProperty('--l', `${b.offsetLeft}px`);
      box.style.setProperty('--w', `${b.offsetWidth}px`);
      box.style.setProperty('--t', `${b.offsetTop}px`);
      box.style.setProperty('--h', `${b.offsetHeight}px`);
    };
    place();
    let alive = true;
    document.fonts.ready.then(() => alive && place());
    window.addEventListener('resize', place);
    return () => {
      alive = false;
      window.removeEventListener('resize', place);
    };
  }, [value, visible]);

  return (
    <div className="seg mono" role="group" aria-label={label} ref={boxRef}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="mono"
          aria-pressed={o.value === value}
          onClick={() => o.value !== value && onChange(o.value)}
        >
          <Scramble text={o.label} />
        </button>
      ))}
    </div>
  );
}
