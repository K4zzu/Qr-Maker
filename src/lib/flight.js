import { clamp, easeOutCubic } from './dom.js';
import { modulesClip } from './modules.js';

const CELLS = 14;
const BACK = 0.8; // escala al alejarse, antes de viajar
const T_BACK = 240;
const T_FLY = 760;
const T_LAND = 460;

const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeInOutSine = (p) => 0.5 - 0.5 * Math.cos(Math.PI * p);

/**
 * Lleva la carta ampliada hasta la vista previa del estudio: se aleja un poco mientras cambia
 * la vista, viaja hasta su sitio y ahí se deshace módulo a módulo, dejando ver tu QR debajo.
 * El destino se mide en cada fotograma porque el estudio todavía está entrando (y en móvil se
 * puede desplazar). Llama a `onDone` al terminar y devuelve una función para cancelar.
 */
export function flyToPreview(card, onDone) {
  const root = document.documentElement;
  const piece = card.querySelector('.holo');
  const canvas = document.querySelector('.preview__canvas');
  const flip = document.querySelector('.preview__flip');
  const studioVisible = () => document.querySelector('.app').dataset.view === 'studio' && canvas.clientWidth > 0;
  const thresholds = Array.from({ length: CELLS * CELLS }, () => Math.random());
  let raf = 0;
  let last = performance.now();
  let back = 0;
  let fly = 0;
  let land = 0;
  let waited = 0;

  const cleanup = () => {
    cancelAnimationFrame(raf);
    root.classList.remove('is-flying');
    flip.style.opacity = '';
  };
  const finish = () => {
    cleanup();
    onDone();
  };

  const step = (t) => {
    // con tope: un fotograma lento (el estudio se está montando) no hace saltar el viaje
    const dt = clamp(t - last, 0, 34);
    last = t;
    const ready = studioVisible();
    back = Math.min(1, back + dt / T_BACK);
    if (ready && back >= 1) fly = Math.min(1, fly + dt / T_FLY);
    else waited += dt;
    if (fly >= 1) land = Math.min(1, land + dt / T_LAND);
    // destino perdido (se volvió a la galería) o que no llega: no se queda flotando
    if (land >= 1 || (fly > 0 && !ready) || waited > 2500) {
      finish();
      return;
    }

    let x = 0;
    let y = 0;
    let scale = 1 - (1 - BACK) * easeOutCubic(back);
    if (fly > 0) {
      const p = easeInOut(fly);
      const to = canvas.getBoundingClientRect();
      const from = card.parentElement.getBoundingClientRect(); // sin transform: su sitio en reposo
      const size = card.offsetWidth;
      x = (to.left + to.width / 2 - (from.left + size / 2)) * p;
      y = (to.top + to.height / 2 - (from.top + size / 2)) * p;
      scale += (Math.min(to.width / piece.offsetWidth, to.height / piece.offsetHeight) - scale) * p;
    }
    const lift = Math.sin(Math.PI * easeInOutSine(fly));
    card.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) perspective(1000px) rotateX(${(lift * 14).toFixed(2)}deg) rotateY(${(lift * -22).toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    // tu QR aparece cuando la carta ya lo está tapando
    flip.style.opacity = clamp((fly - 0.85) / 0.15, 0, 1);
    if (land > 0) {
      const cell = piece.offsetWidth / CELLS;
      const rows = Math.ceil(piece.offsetHeight / cell);
      piece.style.clipPath = modulesClip(CELLS, rows, cell, (c, r) => thresholds[(r * CELLS + c) % thresholds.length] >= land);
    }
    raf = requestAnimationFrame(step);
  };

  root.classList.add('is-flying');
  flip.style.opacity = 0;
  raf = requestAnimationFrame(step);
  return cleanup;
}
