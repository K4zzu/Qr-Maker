import { useEffect, useRef, useState } from 'react';
import { REDUCE } from '../lib/dom.js';

const readView = () => (window.location.hash === '#studio' ? 'studio' : 'gallery');

/**
 * Ruta por hash (#studio / #gallery): funciona en GitHub Pages sin configuración extra.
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
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('hashchange', onHash);
      clearTimeout(timer);
    };
  }, []);

  return { view, leaving };
}
