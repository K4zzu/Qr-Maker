import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { REDUCE } from '../../lib/dom.js';
import { SAMPLE_SIZE } from '../../lib/gallery/samples.js';
import Scramble from '../Scramble.jsx';

const BIG = SAMPLE_SIZE * 2;
const REST = 'translate(0,0) scale(1) rotate(0deg)';

/**
 * Carta ampliada: vuela desde su sitio en la galería hasta el centro y vuelve al cerrar.
 * `getOrigin()` devuelve el elemento de la carta, su escala actual y su giro.
 */
export default function Lightbox({ source, getOrigin, onClosed }) {
  const overlayRef = useRef(null);
  const cardRef = useRef(null);
  const holoRef = useRef(null);
  const canvasRef = useRef(null);
  const closeBtnRef = useRef(null);
  const restRect = useRef(null);
  const closing = useRef(false);
  const timer = useRef(0);

  const fromTransform = useCallback(() => {
    const { el, scale, rotate } = getOrigin();
    const r = el.getBoundingClientRect();
    const t = restRect.current;
    return `translate(${r.left + r.width / 2 - (t.left + t.width / 2)}px,${r.top + r.height / 2 - (t.top + t.height / 2)}px) scale(${(SAMPLE_SIZE * scale) / t.width}) rotate(${rotate}deg)`;
  }, [getOrigin]);

  // apertura
  useLayoutEffect(() => {
    const previousFocus = document.activeElement;
    canvasRef.current.getContext('2d').drawImage(source, 0, 0, BIG, BIG);
    const overlay = overlayRef.current;
    const card = cardRef.current;
    void overlay.offsetWidth;
    overlay.classList.add('is-on');
    restRect.current = card.getBoundingClientRect();
    const originEl = getOrigin().el;
    originEl.style.visibility = 'hidden';
    if (!REDUCE && card.animate) {
      card.animate([{ transform: fromTransform() }, { transform: REST }], {
        duration: 760,
        easing: 'cubic-bezier(.2,.9,.25,1.06)',
      });
      holoRef.current.animate([{ '--ho': 0.55 }, { '--ho': 0.15 }], { duration: 900 });
    }
    closeBtnRef.current.focus({ preventScroll: true });
    return () => {
      clearTimeout(timer.current);
      originEl.style.visibility = '';
      previousFocus?.focus?.({ preventScroll: true });
    };
    // solo al montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    overlayRef.current.classList.remove('is-on');
    const card = cardRef.current;
    const originEl = getOrigin().el;
    if (REDUCE || !card.animate) {
      originEl.style.visibility = '';
      onClosed();
      return;
    }
    card.animate([{ transform: REST }, { transform: fromTransform() }], {
      duration: 460,
      easing: 'cubic-bezier(.5,0,.2,1)',
      fill: 'forwards',
    }).onfinish = () => {
      originEl.style.visibility = '';
    };
    timer.current = setTimeout(onClosed, 490);
  }, [fromTransform, getOrigin, onClosed]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const onClick = (e) => {
    if (e.target === overlayRef.current || e.target.closest('[data-close]')) close();
  };

  return (
    <div
      className="lightbox"
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Muestra ampliada"
      onClick={onClick}
    >
      <div className="lightbox__inner">
        <div className="lightbox__card" ref={cardRef}>
          <div className="tilt holo" data-k="16" ref={holoRef}>
            <canvas ref={canvasRef} width={BIG} height={BIG} />
          </div>
        </div>
        <div className="lightbox__actions mono">
          <a className="pill mono" href="#studio" data-close>
            <Scramble text="Crea el tuyo" />
          </a>
          <button className="mono lnk" data-close ref={closeBtnRef}>
            <Scramble text="Cerrar" />
          </button>
        </div>
      </div>
    </div>
  );
}
