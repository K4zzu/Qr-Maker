import { useCallback, useEffect, useRef, useState } from 'react';
import { HAS_CAMERA } from '../../lib/camera.js';
import { clamp, REDUCE, TOUCH } from '../../lib/dom.js';
import { getSamples, SAMPLE_SIZE } from '../../lib/gallery/samples.js';
import { getSheen, sheenTransform } from '../../lib/gallery/sheen.js';
import {
  createField,
  drawTrails,
  pointField,
  spiralAngle,
  spiralRadius,
  stepField,
  waveField,
} from '../../lib/gallery/trails.js';
import { pointer } from '../../lib/pointer.js';
import { scrambleEl } from '../../lib/scramble.js';
import CameraBooth from '../camera/CameraBooth.jsx';
import Scramble from '../Scramble.jsx';
import HoloPiece from './HoloPiece.jsx';
import InfoPopover from './InfoPopover.jsx';
import Lightbox from './Lightbox.jsx';
import './Gallery.css';

const N = 30;
const CARDS = Array.from({ length: N }, (_, i) => ({
  tilt: Math.sin(i * 12.9898) * 5,
  holoOffset: `${(i * 37) % 100}%`,
  sampleIndex: i * 7,
}));
// antes de la entrada las cartas se colocan unos fotogramas casi transparentes: el navegador
// prepara sus capas ahí (bajo la pantalla de carga) y no todas de golpe al aparecer
const WARM_FRAMES = 12;
const WARM_MS = 120;
const FAINT = 0.01;
const TRAIL_DPR = 1.5; // resolución del fondo: más no se nota y cuesta
const DARK = window.matchMedia('(prefers-color-scheme: dark)');
const wrap = (v) => ((v % N) + N) % N;

/**
 * Galería animada: 30 cartas holográficas en espiral logarítmica u órbita inclinada.
 * La posición de cada carta se calcula en un bucle requestAnimationFrame que escribe
 * directamente el transform en el DOM (sin renders de React por fotograma).
 * `onPhoto` recibe la foto que se acepta en la cámara.
 * `onAskMotion` pide permiso para usar la inclinación del móvil (null si no hace falta).
 */
export default function Gallery({ active, loaded, onAskMotion, onPhoto }) {
  const [samples] = useState(getSamples);
  const [mode, setMode] = useState('spiral');
  const [pop, setPop] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [booth, setBooth] = useState(null); // punto del que sale la cámara, o null

  // al salir de la galería se cierra el panel de información
  if (!active && pop) setPop(null);

  const rootRef = useRef(null);
  const heroRef = useRef(null);
  const cursorRef = useRef(null);
  const cardEls = useRef([]);
  const sheenEls = useRef([]);
  const trailsRef = useRef(null);
  const field = useRef(createField());
  const scales = useRef(new Float32Array(N).fill(1));
  const modeRef = useRef(mode);
  const sim = useRef({
    pos: 0,
    target: 0,
    mix: 0,
    pmx: 0,
    pmy: 0,
    hover: false,
    paused: false,
    covered: false,
    moved: 0,
    drag: null,
    hotCard: null,
    introT0: Infinity,
    warm: 0,
    trailT: 0,
  });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    sim.current.paused = lightbox !== null || booth !== null;
    if (sim.current.paused) field.current.on = false;
  }, [lightbox, booth]);

  // con la cámara delante la galería no se ve: no se gasta en animarla
  const setCovered = useCallback((covered) => {
    sim.current.covered = covered;
  }, []);
  const closeBooth = useCallback(() => setBooth(null), []);
  const openBooth = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPop(null);
    setBooth({ x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight });
  };

  // entrada: las cartas salen del centro y el título se enfoca
  useEffect(() => {
    if (!active || !loaded) return;
    sim.current.introT0 = REDUCE ? -1e9 : performance.now() + WARM_MS;
    const h = heroRef.current;
    h.style.animation = 'none';
    void h.offsetWidth;
    h.style.animation = `${TOUCH ? 'heroin-touch' : 'heroin'} 1.1s var(--ez) both`;
  }, [active, loaded]);

  // bucle de animación
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let lastT = 0;
    const s = sim.current;
    s.warm = 0;

    const frame = (t) => {
      const dt = Math.min(50, t - lastT || 16);
      lastT = t;
      const it = (t - s.introT0) / 1000;
      const warming = it < 0;
      // ya preparadas y esperando a la pantalla de carga: nada que mover
      if (s.covered || (warming && s.warm++ > WARM_FRAMES)) {
        raf = requestAnimationFrame(frame);
        return;
      }
      if (!REDUCE && !s.hover && !s.paused) s.target += dt * 0.00012;
      s.pos += (s.target - s.pos) * Math.min(1, dt * 0.006);
      s.mix += ((modeRef.current === 'orbit' ? 1 : 0) - s.mix) * Math.min(1, dt * 0.005);
      s.pmx += (pointer.mx - s.pmx) * Math.min(1, dt * 0.005);
      s.pmy += (pointer.my - s.pmy) * Math.min(1, dt * 0.005);
      const W = window.innerWidth;
      const H = window.innerHeight;
      const k = Math.min(W, H) / 900;
      const mix = s.mix;
      const R = Math.min(W * 0.46, 620);

      // el fondo sigue a las cartas (también al arrastrar) y reacciona al puntero. En pantallas
      // de muchos hercios no hace falta redibujarlo en cada fotograma
      if (!warming && t - s.trailT > 7) {
        const since = Math.min(50, t - s.trailT);
        s.trailT = t;
        const shown = clamp(it / 1.4, 0, 1);
        stepField(field.current, since);
        drawTrails(
          trailsRef.current,
          {
            W,
            H,
            k,
            dpr: Math.min(TRAIL_DPR, window.devicePixelRatio || 1),
            cx: W / 2 - s.pmx * 8,
            cy: H / 2 - s.pmy * 8,
            pos: s.pos,
            turn: s.pos / N,
            rx: R,
            ry: H * 0.2,
            spiral: shown * clamp(1 - mix * 1.6, 0, 1),
            orbit: shown * clamp(mix * 1.6 - 0.6, 0, 1),
            dark: DARK.matches,
          },
          field.current,
        );
      }

      for (let i = 0; i < N; i++) {
        const el = cardEls.current[i];
        if (!el) continue;
        const p = wrap(i - s.pos);
        // espiral logarítmica: del centro hacia afuera
        const r = spiralRadius(p) * k;
        const a = spiralAngle(p);
        const sx = W / 2 + Math.cos(a) * r * 1.12;
        const sy = H / 2 + Math.sin(a) * r;
        const ss = (44 + r * 0.46) / SAMPLE_SIZE;
        const so = Math.min(1, p / 1.4) * Math.min(1, (N - p) / 1.2);
        // órbita: anillo inclinado
        const b = ((i - s.pos) / N) * Math.PI * 2;
        const z = Math.cos(b);
        const ox = W / 2 + Math.sin(b) * R;
        const oy = H / 2 - z * H * 0.2 + H * 0.03;
        const os = (0.26 + (0.34 * (z + 1)) / 2) * Math.max(0.6, k);
        const sc = ss + (os - ss) * mix;
        const o = so + (1 - so) * mix;
        const par = 10 + sc * 90; // las cartas cercanas se desplazan más con el mouse
        const x = sx + (ox - sx) * mix - s.pmx * par;
        const y = sy + (oy - sy) * mix - s.pmy * par;
        scales.current[i] = sc;

        let xx = x;
        let yy = y;
        let ssc = sc;
        let oo = o;
        let rot = CARDS[i].tilt * (1 - mix);
        // las cartas fuera de pantalla (en la espiral, las de afuera son las más grandes) se
        // ocultan: así el navegador no guarda sus texturas, que en móvil agotan la memoria
        // de la GPU y hacen que las capas se borren y redibujen (parpadeo)
        const half = (SAMPLE_SIZE / 2) * sc * 1.45;
        const off = o < 0.01 || x + half < 0 || x - half > W || y + half < 0 || y - half > H;
        if (warming) {
          oo = FAINT;
        } else if (it < 2.4) {
          // entrada: del centro hacia su sitio, las del centro primero
          const ai = clamp((it - (p / N) * 0.9) / 0.95, 0, 1);
          const ea = 1 - Math.pow(1 - ai, 3);
          const q = ai - 1;
          const eb = ai <= 0 ? 0 : 1 + 2.70158 * q * q * q + 1.70158 * q * q;
          xx = W / 2 + (x - W / 2) * ea;
          yy = H / 2 + (y - H / 2) * ea;
          // nunca cero del todo: el navegador descartaría la capa ya preparada
          ssc = sc * Math.max(0.02, eb);
          rot -= (1 - ea) * 70;
          oo = Math.max(FAINT, o * Math.min(1, ai * 3));
        }
        el.style.transform = `translate3d(${xx.toFixed(1)}px,${yy.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${ssc.toFixed(4)})`;
        // opacidad y orden solo cuando cambian: reescribirlos en cada fotograma obliga a
        // recomponer las capas y en móvil se nota como parpadeo. El último valor se guarda en el
        // elemento (_o, _z, _off) porque leerlo del DOM 30 veces por fotograma también cuesta
        const opacity = oo.toFixed(2);
        if (el._o !== opacity) el.style.opacity = el._o = opacity;
        const zIndex = String(el === s.hotCard ? 499 : Math.round(mix > 0.5 ? (z + 1) * 100 : p * 10));
        if (el._z !== zIndex) el.style.zIndex = el._z = zIndex;
        if (el._off !== off) el.toggleAttribute('data-off', (el._off = off));
        // brillo holográfico con la inclinación del móvil
        const sheen = sheenEls.current[i];
        if (sheen && !off) {
          const tf = sheenTransform(s.pmx, s.pmy, i * 2.3);
          if (sheen._tf !== tf) sheen.style.transform = sheen._tf = tf;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  // interacción: rueda, arrastre, teclado y el cursor "Ver"
  useEffect(() => {
    if (!active) return;
    const root = rootRef.current;
    const s = sim.current;

    const onWheel = (e) => {
      e.preventDefault();
      s.target += (e.deltaY + e.deltaX) * 0.0035;
    };
    const onDown = (e) => {
      s.drag = { x: e.clientX, y: e.clientY };
      s.moved = 0;
      if (REDUCE) return;
      pointField(field.current, e.clientX, e.clientY);
      waveField(field.current, e.clientX, e.clientY);
    };
    const onMove = (e) => {
      const cardEl = e.target.closest?.('.g-card') ?? null;
      const on = !!cardEl && e.pointerType === 'mouse';
      s.hotCard = cardEl;
      s.hover = on;
      const vc = cursorRef.current;
      vc.style.opacity = on ? 1 : 0;
      vc.style.transform = `translate(${e.clientX + 14}px,${e.clientY + 14}px)`;
      if (!REDUCE && !s.paused && (s.drag || e.pointerType === 'mouse')) pointField(field.current, e.clientX, e.clientY);
      if (!s.drag) return;
      const d = s.drag.y - e.clientY + (s.drag.x - e.clientX);
      s.moved += Math.abs(d);
      s.target += d * 0.008;
      s.drag = { x: e.clientX, y: e.clientY };
    };
    const release = () => {
      field.current.on = false;
    };
    const onUp = (e) => {
      s.drag = null;
      if (e.pointerType !== 'mouse') release();
    };
    const onKey = (e) => {
      if (s.paused) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') s.target += 1;
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') s.target -= 1;
    };

    root.addEventListener('wheel', onWheel, { passive: false });
    root.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    document.documentElement.addEventListener('pointerleave', release);
    window.addEventListener('keydown', onKey);
    return () => {
      root.removeEventListener('wheel', onWheel);
      root.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.documentElement.removeEventListener('pointerleave', release);
      release();
      window.removeEventListener('keydown', onKey);
      s.hover = false;
      s.drag = null;
    };
  }, [active]);

  const openCard = (i) => {
    if (sim.current.moved <= 6) setLightbox(i);
  };

  const togglePop = (key, e) => {
    e.currentTarget.querySelectorAll('.scr').forEach((el) => scrambleEl(el));
    setPop((cur) => (cur === key ? null : key));
  };

  return (
    <>
      {/* fuera de la galería: fijo sobre todo, invierte su color según lo que pasa por detrás */}
      <div id="hero" className="hero">
        <h1 ref={heroRef}>
          Convierte tu <Scramble text="QR" auto />{' '}
          <span className="nowrap">
            <Scramble text="en arte" auto />.
          </span>
        </h1>
      </div>
      <main id="gallery" className="gallery" ref={rootRef}>
        <div className="gallery__trails" aria-hidden="true">
          <canvas ref={trailsRef} />
        </div>
        <div className="gallery__stage" aria-label="Galería de códigos QR visuales de muestra">
          {CARDS.map((card, i) => {
            const sample = samples[card.sampleIndex % samples.length];
            return (
              <div
                key={i}
                className="g-card"
                ref={(el) => {
                  cardEls.current[i] = el;
                }}
                onClick={() => openCard(i)}
              >
                <HoloPiece
                  sample={sample}
                  style={{ '--o': card.holoOffset }}
                  foil={
                    TOUCH && (
                      <img
                        className="g-card__sheen"
                        src={getSheen()}
                        alt=""
                        draggable={false}
                        ref={(el) => {
                          sheenEls.current[i] = el;
                        }}
                      />
                    )
                  }
                >
                  <img src={sample.url} alt="" draggable={false} decoding="async" />
                </HoloPiece>
              </div>
            );
          })}
        </div>

        <nav className="gnav gnav--top mono" aria-label="Principal">
          <Scramble text="QR Maker" auto />
          <div className="modes" role="group" aria-label="Disposición de la galería">
            <button className="mono" aria-pressed={mode === 'spiral'} onClick={() => setMode('spiral')}>
              <Scramble text="Espiral" />
            </button>
            <button className="mono" aria-pressed={mode === 'orbit'} onClick={() => setMode('orbit')}>
              <Scramble text="Órbita" />
            </button>
          </div>
          <a className="pill mono" href="#studio">
            <Scramble text="Crea el tuyo" auto />
          </a>
        </nav>

        <div className="sample-tag mono">
          <Scramble text="Muestras generativas" auto />
        </div>

        {HAS_CAMERA && (
          <button type="button" className="cam-cta pill mono" onClick={openBooth}>
            <Scramble text="Foto a QR" auto />
          </button>
        )}

        <div className="gnav gnav--bottom mono">
          <button
            className="mono lnk"
            data-open="credits"
            aria-expanded={pop === 'credits'}
            onClick={(e) => togglePop('credits', e)}
          >
            <Scramble text="Créditos" />
          </button>
          {onAskMotion ? (
            <button className="mono lnk" onClick={onAskMotion}>
              <Scramble text="Activar movimiento" />
            </button>
          ) : (
            <span className="hint">
              <Scramble text="Desliza para explorar" auto />
            </span>
          )}
          <button
            className="mono lnk"
            data-open="about"
            aria-expanded={pop === 'about'}
            onClick={(e) => togglePop('about', e)}
          >
            <Scramble text="Acerca" />
          </button>
        </div>

        <InfoPopover which={pop} onClose={() => setPop(null)} />

        <div className="view-cursor mono" ref={cursorRef} aria-hidden="true">
          Ver
        </div>

        {booth && <CameraBooth origin={booth} onCovered={setCovered} onUse={onPhoto} onClosed={closeBooth} />}

        {lightbox !== null && (
          <Lightbox
            sample={samples[CARDS[lightbox].sampleIndex % samples.length]}
            getOrigin={() => ({
              el: cardEls.current[lightbox],
              scale: scales.current[lightbox],
              rotate: CARDS[lightbox].tilt * (1 - sim.current.mix),
            })}
            onClosed={() => setLightbox(null)}
          />
        )}
      </main>
    </>
  );
}
