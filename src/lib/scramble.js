/**
 * Texto que se "mezcla": las letras pasan por glifos aleatorios antes de asentarse.
 * Trabaja directamente sobre elementos del DOM (los <Scramble> de React) para no
 * provocar renders en cada fotograma. El texto real vive en el atributo data-w.
 */
import { REDUCE } from './dom.js';

const GLYPHS = '01<>#/\\$%&*+=QRX';
const glyph = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];

function stop(el) {
  clearTimeout(el._scrT);
  clearInterval(el._scr);
  el._scr = null;
  el._scrT = null;
}

/** Mezcla el texto actual del elemento y lo vuelve a asentar. */
export function scrambleEl(el, dynamic = false) {
  if (el._scr || el._scrT) return;
  if (el.dataset.w == null) el.dataset.w = el.textContent;
  if (REDUCE) {
    el.textContent = el.dataset.w;
    return;
  }
  if (!dynamic) el.style.minWidth = `${el.offsetWidth}px`;
  let f = 0;
  el._scr = setInterval(() => {
    const w = el.dataset.w;
    f++;
    el.textContent = [...w].map((ch, i) => (ch === ' ' ? ' ' : i < f - 5 ? ch : glyph())).join('');
    if (f >= w.length + 5) {
      stop(el);
      el.textContent = w;
    }
  }, 40);
}

/** El texto aparece desde vacío, descifrándose de izquierda a derecha. */
export function decodeIn(el, delay = 0, step = 1) {
  decodeAll([el], () => delay, step);
}

/**
 * Lo mismo para varios elementos. Primero se escriben todos y luego se miden todos: alternar
 * escritura y medida obligaría al navegador a recalcular la página una vez por texto.
 */
export function decodeAll(els, delayOf, step = 1) {
  if (REDUCE) return;
  els.forEach((el) => {
    if (el.dataset.w == null) el.dataset.w = el.textContent;
    stop(el);
    el.textContent = el.dataset.w;
    el.style.minWidth = '';
  });
  const widths = els.map((el) => el.offsetWidth);
  els.forEach((el, i) => {
    el.style.minWidth = `${widths[i]}px`;
    el.textContent = '';
    startDecode(el, delayOf(i), step);
  });
}

function startDecode(el, delay, step) {
  el._scrT = setTimeout(() => {
    el._scrT = null;
    let f = 0;
    el._scr = setInterval(() => {
      const w = el.dataset.w;
      const k = Math.max(0, ++f * step - 4);
      el.textContent =
        w.slice(0, k) + [...w.slice(k, k + 4)].map((ch) => (ch === ' ' ? ' ' : glyph())).join('');
      if (k >= w.length) {
        stop(el);
        el.textContent = w;
      }
    }, 45);
  }, delay);
}

/** Cambia el texto de un elemento pasando por la mezcla. */
export function setScrambleText(el, text) {
  if (el.dataset.w === text) return;
  el.dataset.w = text;
  if (!el.offsetParent) {
    stop(el);
    el.textContent = text;
    return;
  }
  scrambleEl(el, true);
}

export function stopScramble(el) {
  stop(el);
}
