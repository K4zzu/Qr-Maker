import { useLayoutEffect, useRef } from 'react';
import { REDUCE } from '../lib/dom.js';

/**
 * <details> con apertura y cierre animados en altura.
 * El estado abierto vive en el propio elemento (no en React) para que la animación
 * pueda cerrar el <details> solo cuando termina.
 */
export default function Disclosure({ summary, summaryClassName, className, defaultOpen = false, children }) {
  const detailsRef = useRef(null);
  const bodyRef = useRef(null);
  const animRef = useRef(null);

  useLayoutEffect(() => {
    if (defaultOpen) detailsRef.current.open = true;
    // solo el valor inicial: después manda el usuario
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (e) => {
    e.preventDefault();
    const d = detailsRef.current;
    const body = bodyRef.current;
    if (animRef.current) return;
    const wasOpen = d.open;
    if (REDUCE || !body.animate) {
      d.open = !wasOpen;
      return;
    }
    if (!wasOpen) d.open = true;
    else d.classList.add('is-shutting');
    const h = body.scrollHeight;
    body.style.overflow = 'hidden';
    const anim = body.animate(
      [
        { height: `${wasOpen ? h : 0}px`, opacity: wasOpen ? 1 : 0 },
        { height: `${wasOpen ? 0 : h}px`, opacity: wasOpen ? 0 : 1 },
      ],
      { duration: 360, easing: 'cubic-bezier(.3,.7,.2,1)' },
    );
    animRef.current = anim;
    anim.onfinish = () => {
      if (wasOpen) {
        d.open = false;
        d.classList.remove('is-shutting');
      }
      body.style.overflow = '';
      animRef.current = null;
    };
  };

  return (
    <details ref={detailsRef} className={className}>
      <summary className={summaryClassName} onClick={toggle}>
        {summary}
      </summary>
      <div ref={bodyRef}>{children}</div>
    </details>
  );
}
