import { useLayoutEffect, useRef } from 'react';
import { cx } from '../lib/dom.js';
import { setScrambleText, stopScramble } from '../lib/scramble.js';

/**
 * Texto que se mezcla al pasar el mouse, al entrar en una vista o al cambiar.
 * El contenido lo controla lib/scramble.js directamente en el DOM, por eso React no
 * renderiza hijos aquí. `auto` lo suma a la mezcla aleatoria periódica.
 */
export default function Scramble({ text, as: Tag = 'span', auto = false, flow = false, className, ...rest }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el.dataset.w == null) {
      el.dataset.w = text;
      el.textContent = text;
    } else {
      setScrambleText(el, text);
    }
  }, [text]);

  useLayoutEffect(() => {
    const el = ref.current;
    return () => stopScramble(el);
  }, []);

  return <Tag ref={ref} className={cx('scr', flow && 'flow', className)} data-auto={auto ? '' : undefined} {...rest} />;
}
