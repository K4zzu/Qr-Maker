import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { REDUCE } from '../../lib/dom.js';
import { flyToPreview } from '../../lib/flight.js';
import { renderSample, SAMPLE_SIZE } from '../../lib/gallery/samples.js';
import Scramble from '../Scramble.jsx';
import HoloPiece from './HoloPiece.jsx';

const REST = 'translate(0,0) scale(1) rotate(0deg)';

/**
 * Carta ampliada: vuela desde su sitio en la galería hasta el centro y vuelve al cerrar.
 * Con «Crea el tuyo» no vuelve: viaja hasta la vista previa del estudio (lib/flight.js).
 * `getOrigin()` devuelve el elemento de la carta, su escala actual y su giro.
 * Se monta en <body> con un portal: dentro de la galería (position: fixed) quedaría
 * atrapada en su capa, por debajo del titular.
 */
export default function Lightbox({ sample, getOrigin, onClosed }) {
  const overlayRef = useRef(null);
  const cardRef = useRef(null);
  const holoRef = useRef(null);
  const canvasRef = useRef(null);
  const closeBtnRef = useRef(null);
  const restRect = useRef(null);
  const closing = useRef(false);
  const timer = useRef(0);
  const cancelFlight = useRef(null);

  const fromTransform = useCallback(() => {
    const { el, scale, rotate } = getOrigin();
    const r = el.getBoundingClientRect();
    const t = restRect.current;
    return `translate(${r.left + r.width / 2 - (t.left + t.width / 2)}px,${r.top + r.height / 2 - (t.top + t.height / 2)}px) scale(${(SAMPLE_SIZE * scale) / t.width}) rotate(${rotate}deg)`;
  }, [getOrigin]);

  // apertura
  useLayoutEffect(() => {
    const previousFocus = document.activeElement;
    const overlay = overlayRef.current;
    const card = cardRef.current;
    const canvas = canvasRef.current;
    // se dibuja de nuevo a la resolución real de la pantalla: nítida en móviles de alta densidad
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    // offsetWidth no incluye transformaciones (la carta puede estar animándose)
    renderSample(sample, card.offsetWidth * dpr, canvas);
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
      cancelFlight.current?.();
      card.getAnimations?.().forEach((a) => a.cancel());
      originEl.style.visibility = '';
      // libera la memoria del canvas (en iOS es limitada)
      canvas.width = canvas.height = 0;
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

  const goToStudio = (e) => {
    // con Ctrl/Cmd/Shift el enlace se abre en otra pestaña: aquí no cambia nada
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (closing.current) return;
    if (REDUCE) {
      close();
      return;
    }
    closing.current = true;
    overlayRef.current.classList.remove('is-on');
    overlayRef.current.classList.add('is-leaving');
    cardRef.current.getAnimations?.().forEach((a) => a.cancel());
    // el cambio de vista lo hace el propio enlace (#studio)
    cancelFlight.current = flyToPreview(cardRef.current, onClosed);
  };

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

  return createPortal(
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
          <HoloPiece sample={sample} data-k="16" ref={holoRef}>
            <canvas ref={canvasRef} />
          </HoloPiece>
        </div>
        <div className="lightbox__actions mono">
          <a className="pill mono" href="#studio" onClick={goToStudio}>
            <Scramble text="Crea el tuyo" />
          </a>
          <button className="mono lnk" data-close ref={closeBtnRef}>
            <Scramble text="Cerrar" />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
