import { useEffect } from 'react';
import { clamp, REDUCE } from '../lib/dom.js';
import { pointer } from '../lib/pointer.js';
import { scrambleEl } from '../lib/scramble.js';

/**
 * Efectos que abarcan toda la página:
 * - parallax: el mouse se publica en variables CSS (--mx, --my, --gx, --gy) y en `pointer`;
 * - inclinación 3D de cualquier elemento .tilt bajo el puntero;
 * - mezcla del texto al pasar el mouse y mezcla aleatoria de los textos [data-auto].
 */
export function useGlobalEffects() {
  useEffect(() => {
    const root = document.documentElement.style;
    let hot = null;

    const unhot = () => {
      if (!hot) return;
      hot.classList.remove('hot');
      ['--px', '--py', '--rx', '--ry'].forEach((p) => hot.style.removeProperty(p));
      hot = null;
    };

    const tilt = (e) => {
      const el = e.target.closest?.('.tilt') ?? null;
      if (hot && hot !== el) unhot();
      if (!el || REDUCE) return;
      hot = el;
      const r = el.getBoundingClientRect();
      const x = clamp((e.clientX - r.left) / r.width, 0, 1);
      const y = clamp((e.clientY - r.top) / r.height, 0, 1);
      const k = Number(el.dataset.k || 16);
      el.classList.add('hot');
      el.style.setProperty('--px', `${(x * 100).toFixed(1)}%`);
      el.style.setProperty('--py', `${(y * 100).toFixed(1)}%`);
      el.style.setProperty('--rx', ((x - 0.5) * k).toFixed(2));
      el.style.setProperty('--ry', ((0.5 - y) * k).toFixed(2));
    };

    const onMove = (e) => {
      if (!REDUCE && e.pointerType === 'mouse') {
        pointer.mx = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.my = (e.clientY / window.innerHeight) * 2 - 1;
        root.setProperty('--mx', pointer.mx.toFixed(3));
        root.setProperty('--my', pointer.my.toFixed(3));
        root.setProperty('--gx', `${((pointer.mx + 1) * 50).toFixed(1)}%`);
        root.setProperty('--gy', `${((pointer.my + 1) * 50).toFixed(1)}%`);
      }
      // con el dedo no: al deslizar, las cartas pasan bajo el dedo y cada una se encendía
      // y apagaba con el brillo holográfico, lo que en móvil se veía como un parpadeo continuo
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') tilt(e);
      else unhot();
    };

    const onUp = (e) => {
      if (e.pointerType === 'touch') unhot();
    };

    const onOver = (e) => {
      if (e.pointerType !== 'mouse' || !e.target.closest) return;
      const t = e.target.closest('a, button, summary, .scr');
      if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
      const targets = t.matches('.scr') ? [t] : [...t.querySelectorAll('.scr')];
      targets.filter((s) => !s.classList.contains('flow')).forEach((s) => scrambleEl(s));
    };

    const autoTimer = setInterval(() => {
      const visible = [...document.querySelectorAll('.scr[data-auto]')].filter((el) => el.offsetParent && !el._scr);
      if (visible.length) scrambleEl(visible[(Math.random() * visible.length) | 0]);
    }, 1900);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    document.addEventListener('pointerleave', unhot);
    document.addEventListener('pointerover', onOver);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointerleave', unhot);
      document.removeEventListener('pointerover', onOver);
      clearInterval(autoTimer);
    };
  }, []);
}
