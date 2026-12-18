import { useEffect, useState } from 'react';
import { REDUCE } from '../lib/dom.js';
import { firstDeckReady } from '../lib/gallery/deck.js';

/** La pantalla de carga se retira cuando las fuentes y las cartas están listas (mínimo 1,2 s, máximo 2,5 s). */
export function useLoaded() {
  const [loaded, setLoaded] = useState(REDUCE);

  useEffect(() => {
    if (REDUCE) return;
    const t0 = performance.now();
    let done = false;
    let minTimer = 0;
    const finish = () => {
      if (done) return;
      done = true;
      setLoaded(true);
    };
    // las cartas comparten 9 imágenes: se decodifican aquí para que no frenen su entrada
    const unique = new Map([...document.querySelectorAll('.g-card img')].map((img) => [img.src, img]));
    const images = [...unique.values()].map((img) => img.decode().catch(() => {}));
    Promise.all([document.fonts.ready, firstDeckReady(), ...images]).then(() => {
      if (done) return;
      minTimer = setTimeout(finish, Math.max(0, 1200 - (performance.now() - t0)));
    });
    const maxTimer = setTimeout(finish, 2500);
    return () => {
      done = true;
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    };
  }, []);

  return loaded;
}
