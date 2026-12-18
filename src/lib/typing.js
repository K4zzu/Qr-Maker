import { clamp, REDUCE } from './dom.js';

// sin barras ni guiones: permitirían partir la línea y el texto saltaría mientras se escribe
const GLYPHS = '01#*+=<>QRX';
const HEAD = 5; // letras cifradas que van por delante de la escritura

/**
 * Reparte `count` letras escritas entre textos consecutivos: cuántas lleva cada uno.
 * @param {number[]} lengths
 */
export function splitTyped(lengths, count) {
  let left = count;
  return lengths.map((n) => {
    const typed = clamp(left, 0, n);
    left -= n;
    return typed;
  });
}

function cipher(text) {
  return [...text].map((ch) => (ch === ' ' ? ' ' : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join('');
}

/**
 * Escribe varios textos seguidos, con unas letras cifradas por delante. Lo que falta por escribir
 * se ve tenue desde el principio: ocupa su sitio y el texto nunca parece vacío, aunque la
 * animación vaya lenta. Los elementos deben contener solo texto.
 *
 * Devuelve una función que cancela y deja los textos completos.
 */
export function typeTexts(els, { ms, delay = 0 }) {
  if (REDUCE) return () => {};
  const texts = els.map((el) => el.textContent);
  const lengths = texts.map((t) => t.length);
  const total = lengths.reduce((a, b) => a + b, 0) + HEAD;
  const shown = els.map(() => -1);
  let raf = 0;

  const restore = () => {
    cancelAnimationFrame(raf);
    els.forEach((el, i) => {
      el.textContent = texts[i];
    });
  };

  const draw = (count) => {
    const heads = splitTyped(lengths, count);
    const typed = splitTyped(lengths, Math.max(0, count - HEAD));
    els.forEach((el, i) => {
      const done = typed[i] === lengths[i];
      // los ya escritos o sin empezar no se vuelven a tocar
      if (shown[i] === heads[i] && (done || heads[i] === 0)) {
        if (!done || el.childElementCount === 0) return;
      }
      shown[i] = heads[i];
      if (done) {
        el.textContent = texts[i];
        return;
      }
      const rest = document.createElement('span');
      rest.className = 'typing-rest';
      rest.textContent = texts[i].slice(heads[i]);
      el.replaceChildren(texts[i].slice(0, typed[i]) + cipher(texts[i].slice(typed[i], heads[i])), rest);
    });
  };

  const t0 = performance.now() + delay;
  const step = (t) => {
    const p = clamp((t - t0) / ms, 0, 1);
    if (p >= 1) {
      restore();
      return;
    }
    draw(Math.round(p * total));
    raf = requestAnimationFrame(step);
  };
  draw(0);
  raf = requestAnimationFrame(step);
  return restore;
}
