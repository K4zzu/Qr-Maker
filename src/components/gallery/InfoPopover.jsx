import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clamp, cx, makeCanvas, REDUCE } from '../../lib/dom.js';
import { decodeIn } from '../../lib/scramble.js';
import Scramble from '../Scramble.jsx';

const AUTHOR = { t: 'K4zzu ↗', h: 'https://github.com/K4zzu' };

const CONTENT = {
  about: {
    title: 'Acerca',
    paragraphs: [
      ['Un QR visual es un código normal: cada módulo se dibuja como un punto pequeño sobre tu imagen y el lector solo mira el centro.'],
      ['Todo se genera en tu navegador. El enlace queda dentro del código y la imagen nunca se sube.'],
      ['Hecho por ', AUTHOR],
    ],
  },
  credits: {
    title: 'Créditos',
    paragraphs: [
      ['Proyecto base inspirado en ', { t: 'Visual QR Codes ↗', h: 'https://visualcodes.aleksandra.design/' }, ', de Aleksandra.'],
      ['Las muestras de la galería son arte generativo creado para esta página.'],
      ['Diseño y desarrollo: ', AUTHOR],
    ],
  },
};

const HOLO = ['#ff5fb0', '#ffe66b', '#5dffc1', '#5cc8ff', '#a77bff'];
const CELL = 14;

/**
 * Panel de Acerca / Créditos. Se arma módulo a módulo, como un QR, desde la esquina de
 * su botón (una máscara de canvas animada) y al cerrar se desarma.
 */
export default function InfoPopover({ which, onClose }) {
  // el contenido se queda mientras el panel se desarma
  const [shown, setShown] = useState(which);
  if (which && which !== shown) setShown(which);

  const popRef = useRef(null);
  const fxRef = useRef(null);
  const bodyRef = useRef(null);
  const anim = useRef({ a: 0, raf: 0, cells: null });

  useLayoutEffect(() => {
    const pop = popRef.current;
    const st = anim.current;
    const clearMask = () => {
      pop.style.maskImage = '';
      pop.style.webkitMaskImage = '';
    };

    const run = (dir) => {
      cancelAnimationFrame(st.raf);
      if (REDUCE) {
        st.a = dir > 0 ? 1 : 0;
        clearMask();
        if (dir < 0) pop.classList.remove('is-on');
        return;
      }
      const w = pop.offsetWidth;
      const h = pop.offsetHeight;
      const cols = Math.ceil(w / CELL);
      const rows = Math.ceil(h / CELL);
      const left = pop.classList.contains('is-left');
      if (!st.cells || st.cells.cols !== cols || st.cells.rows !== rows || st.cells.left !== left) {
        const th = [];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            th.push((Math.hypot((left ? c : cols - 1 - c) / cols, (rows - 1 - r) / rows) / 1.4143) * 0.68 + Math.random() * 0.32);
          }
        }
        st.cells = { cols, rows, left, th };
      }
      // canvas de la máscara reutilizado entre aperturas (memoria de canvas limitada en iOS)
      if (!st.mask) st.mask = makeCanvas(w, h);
      const maskCanvas = st.mask;
      maskCanvas.width = w;
      maskCanvas.height = h;
      const m = maskCanvas.getContext('2d');
      const fx = fxRef.current;
      fx.width = w;
      fx.height = h;
      const f = fx.getContext('2d');
      const dur = dir > 0 ? 800 : 380;
      let last = performance.now();
      const step = (t) => {
        st.a = clamp(st.a + (dir * (t - last)) / dur, 0, 1);
        last = t;
        m.clearRect(0, 0, w, h);
        f.clearRect(0, 0, w, h);
        for (let r = 0, i = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++, i++) {
            const v = (st.a * 1.25 - st.cells.th[i]) / 0.25;
            if (v <= 0) continue;
            m.fillRect(c * CELL, r * CELL, CELL + 0.5, CELL + 0.5);
            if (v < 1) {
              f.globalAlpha = 1 - v;
              f.fillStyle = HOLO[(r + c) % 5];
              f.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
            }
          }
        }
        // terminado: al abrir cuando se completa, al cerrar cuando se vacía
        // (la comprobación depende del sentido: al cerrar se parte de a = 1)
        if (dir > 0 && st.a >= 1) {
          clearMask();
          f.clearRect(0, 0, w, h);
          return;
        }
        if (dir < 0 && st.a <= 0) {
          pop.classList.remove('is-on');
          clearMask();
          f.clearRect(0, 0, w, h);
          return;
        }
        const url = `url(${maskCanvas.toDataURL()})`;
        pop.style.maskImage = url;
        pop.style.webkitMaskImage = url;
        st.raf = requestAnimationFrame(step);
      };
      step(last);
    };

    if (which) {
      st.a = 0;
      const body = bodyRef.current;
      body.style.minHeight = '';
      body.style.minHeight = `${body.offsetHeight}px`;
      pop.classList.add('is-on');
      run(1);
      // el título y el texto se escriben descifrándose
      decodeIn(pop.querySelector('.info-pop__title'), 420);
      let delay = 640;
      body.querySelectorAll('.scr').forEach((el) => {
        const n = el.dataset.w?.length ?? el.textContent.length;
        decodeIn(el, delay, 4);
        delay += (n / 4) * 45;
      });
    } else if (pop.classList.contains('is-on')) {
      run(-1);
    }
  }, [which]);

  useEffect(() => () => cancelAnimationFrame(anim.current.raf), []);

  // Escape o un clic fuera lo cierran
  useEffect(() => {
    if (!which) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const onDown = (e) => {
      if (!e.target.closest?.('.info-pop, [data-open]')) onClose();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [which, onClose]);

  const data = shown ? CONTENT[shown] : null;

  return (
    <div
      ref={popRef}
      className={cx('info-pop mono', shown === 'credits' && 'is-left')}
      role="dialog"
      aria-label={data?.title}
      aria-hidden={!which}
    >
      <div className="info-pop__head">
        <Scramble key={`t-${shown}`} className="info-pop__title" text={data?.title ?? ''} />
        <button className="mono lnk" onClick={onClose}>
          <Scramble text="Cerrar ×" />
        </button>
      </div>
      <div ref={bodyRef} key={shown}>
        {data?.paragraphs.map((segments, i) => (
          <p key={i}>
            {segments.map((seg, j) =>
              typeof seg === 'string' ? (
                <Scramble key={j} flow text={seg} />
              ) : (
                <Scramble key={j} flow as="a" text={seg.t} href={seg.h} target="_blank" rel="noopener noreferrer" />
              ),
            )}
          </p>
        ))}
      </div>
      <canvas ref={fxRef} className="info-pop__fx" />
    </div>
  );
}
