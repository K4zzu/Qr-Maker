import { useEffect, useRef, useState } from 'react';
import { REDUCE } from '../lib/dom.js';

const readView = () => (window.location.hash === '#studio' ? 'studio' : 'gallery');
const homeUrl = () => window.location.pathname + window.location.search;

/**
 * Ruta por hash (#studio): funciona en GitHub Pages sin configuración extra. La galería es el
 * inicio y su dirección queda limpia: los enlaces a #gallery se abren sin añadir el hash.
 * Al cambiar de vista marca `leaving` 230 ms para la transición de salida.
 */
export function useHashView() {
  const [view, setView] = useState(readView);
  const [leaving, setLeaving] = useState(false);
  const viewRef = useRef(view);

  useEffect(() => {
    let timer = 0;
    const onHash = () => {
      const next = readView();
      if (next === viewRef.current) return;
      viewRef.current = next;
      clearTimeout(timer);
      if (REDUCE) {
        setView(next);
        window.scrollTo(0, 0);
        return;
      }
      setLeaving(true);
      timer = setTimeout(() => {
        setLeaving(false);
        setView(next);
        window.scrollTo(0, 0);
      }, 230);
    };
    const onClick = (e) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!e.target.closest?.('a[href="#gallery"]')) return;
      e.preventDefault();
      // pushState conserva el botón Atrás, pero no dispara hashchange
      if (window.location.hash) window.history.pushState(null, '', homeUrl());
      onHash();
    };
    // enlaces antiguos o pestañas nuevas que llegan con #gallery
    if (window.location.hash === '#gallery') window.history.replaceState(null, '', homeUrl());
    window.addEventListener('hashchange', onHash);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('hashchange', onHash);
      clearTimeout(timer);
    };
  }, []);

  return { view, leaving };
}
