import { useCallback, useEffect, useRef, useState } from 'react';
import { HAS_CAMERA } from '../../lib/camera.js';
import { clamp, REDUCE, TOUCH } from '../../lib/dom.js';
import { dropDeck, firstDeck, prepareDeck, sampleIndexOf } from '../../lib/gallery/deck.js';
import { pieceBox, pieceGeometry, SAMPLE_SIZE, sampleUrl } from '../../lib/gallery/samples.js';
import { CELLS, flightAt, planFlights, SHUFFLE_MS } from '../../lib/gallery/shuffle.js';
import { drawSprite, hitSprite, warmLevels } from '../../lib/gallery/sprites.js';
import { drawTrails, orbitScale, parallax, spiralAngle, spiralRadius, spiralScale } from '../../lib/gallery/trails.js';
import { useShake } from '../../hooks/useShake.js';
import { modulesClip } from '../../lib/modules.js';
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
  sampleIndex: sampleIndexOf(i),
}));
// antes de la entrada las cartas se colocan unos fotogramas casi transparentes: el navegador
// prepara sus capas ahí (bajo la pantalla de carga) y no todas de golpe al aparecer
const WARM_FRAMES = 12;
const WARM_MS = 120;
const FAINT = 0.01;
// resolución del canvas: en escritorio solo lleva líneas; en táctil, también las cartas
const CANVAS_DPR = TOUCH ? 2 : 1.5;
const DARK = window.matchMedia('(prefers-color-scheme: dark)');
const INTRO_MS = 2400;
const TIP_KEY = 'qr-maker:shake-tip';
const TIP_MS = 7000;
const wrap = (v) => ((v % N) + N) % N;

/** Lo que la carta ampliada necesita de su carta de origen, cuando está dibujada en el canvas. */
const canvasOrigin = (pose) => ({
  style: {
    set visibility(value) {
      pose.hidden = value === 'hidden';
    },
  },
  getBoundingClientRect: () => ({
    left: pose.x - pose.side / 2,
    top: pose.y - pose.side / 2,
    width: pose.side,
    height: pose.side,
  }),
});

/** Deshace o rearma una carta HTML por módulos (`whole`: 1 entera, 0 deshecha). */
function clipCard(holo, sample, whole, cells) {
  if (whole >= 1) {
    holo.style.clipPath = '';
    return;
  }
  const { w, h } = pieceGeometry(sample);
  const rows = Math.ceil((h / w) * CELLS);
  holo.style.clipPath = modulesClip(
    CELLS,
    rows,
    (SAMPLE_SIZE * w) / CELLS,
    (x, y) => cells[(y * CELLS + x) % cells.length] < whole,
  );
}

/** Pone otra muestra en una carta HTML. Al terminar la mezcla, React escribe lo mismo. */
function dressCard(holo, sample) {
  Object.entries(pieceBox(sample)).forEach(([name, value]) => holo.style.setProperty(name, value));
  holo.querySelector('img').src = sampleUrl(sample);
}

/**
 * Galería animada: 30 cartas holográficas en espiral logarítmica u órbita inclinada.
 * La posición de cada carta se calcula en un bucle requestAnimationFrame, sin renders de React.
 * Con mouse las cartas son elementos HTML, que se inclinan y brillan al pasar por encima; en
 * táctil se dibujan en el mismo canvas que el fondo (ver lib/gallery/sprites.js).
 * Sacudir el móvil o pulsar «Mezclar artes» cambia las muestras por otras nuevas (lib/gallery/deck.js).
 * `onPhoto` recibe la foto que se acepta en la cámara.
 * `onAskMotion` pide permiso para usar la inclinación del móvil (null si no hace falta);
 * `motionOn` indica que ya se puede usar.
 */
export default function Gallery({ active, loaded, onAskMotion, motionOn, onPhoto }) {
  const [deck, setDeck] = useState(firstDeck);
  const [tip, setTip] = useState(false);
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
  const poses = useRef(CARDS.map(() => ({ x: 0, y: 0, side: 0, rot: 0, alpha: 0, depth: 0, off: true, hidden: false, whole: 1, swapped: false })));
  const trailsRef = useRef(null);
  const deckRef = useRef(deck); // el que dibuja el bucle
  const nextDeck = useRef(null); // el siguiente, ya preparado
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
    drawT: 0,
    shuffle: null, // { t0, deck, flights } mientras se mezcla
    wantsShuffle: false,
    toWarm: [],
  });

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    sim.current.paused = lightbox !== null || booth !== null;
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

  /** Cambia al mazo nuevo y libera el anterior cuando ya nadie lo dibuja. */
  const commitDeck = useCallback((next) => {
    const old = deckRef.current;
    deckRef.current = next;
    setDeck(next);
    setTimeout(() => dropDeck(old), 1500);
  }, []);

  const startShuffle = useCallback(() => {
    const s = sim.current;
    if (s.paused || s.shuffle || performance.now() < s.introT0 + INTRO_MS) return;
    setTip(false);
    const next = nextDeck.current;
    if (!next) {
      s.wantsShuffle = true; // se está preparando: empezará en cuanto esté
      return;
    }
    s.wantsShuffle = false;
    nextDeck.current = null;
    if (REDUCE) {
      commitDeck(next);
      return;
    }
    navigator.vibrate?.([25, 45, 35]);
    s.target += Math.random() < 0.5 ? -2.5 : 2.5; // el fondo acelera con la sacudida
    s.shuffle = { t0: performance.now(), deck: next, flights: planFlights(N) };
  }, [commitDeck]);

  // el siguiente mazo se prepara en segundo plano, cuando la galería ya está tranquila
  useEffect(() => {
    if (!active || !loaded || nextDeck.current) return undefined;
    const s = sim.current;
    let stopped = false;
    const timer = setTimeout(
      () => {
        prepareDeck((Math.random() * 1e9) | 0, () => stopped).then((next) => {
          if (!next) return;
          if (stopped) {
            dropDeck(next);
            return;
          }
          nextDeck.current = next;
          s.toWarm = next.sprites?.flatMap((sprite) => sprite.levels) ?? [];
          if (s.wantsShuffle) startShuffle();
        });
      },
      deck === firstDeck() ? INTRO_MS + 300 : 500,
    );
    return () => {
      stopped = true;
      s.wantsShuffle = false;
      clearTimeout(timer);
    };
  }, [active, loaded, deck, startShuffle]);

  // sacudir para mezclar; la primera vez que el sensor responde, un aviso lo cuenta
  const onShakeReady = useCallback(() => {
    try {
      if (localStorage.getItem(TIP_KEY)) return;
      localStorage.setItem(TIP_KEY, '1');
    } catch {
      // sin almacenamiento, el aviso sale en cada visita
    }
    setTip(true);
  }, []);
  useShake(active && loaded && motionOn, startShuffle, onShakeReady);
  useEffect(() => {
    if (!tip) return undefined;
    const timer = setTimeout(() => setTip(false), TIP_MS);
    return () => clearTimeout(timer);
  }, [tip]);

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
    // leer el tamaño de la ventana en cada fotograma fuerza un recálculo de estilos
    const size = { W: window.innerWidth, H: window.innerHeight };
    const onResize = () => {
      size.W = window.innerWidth;
      size.H = window.innerHeight;
    };
    window.addEventListener('resize', onResize);
    const order = CARDS.map((_, i) => i);
    const holoOf = (i) => cardEls.current[i]?.firstElementChild;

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
      const { W, H } = size;
      const k = Math.min(W, H) / 900;
      const mix = s.mix;
      const R = Math.min(W * 0.46, 620);

      let shuffle = s.shuffle;
      if (shuffle && t - shuffle.t0 >= SHUFFLE_MS) {
        poses.current.forEach((pose, i) => {
          const holo = holoOf(i);
          if (holo && !pose.swapped) dressCard(holo, shuffle.deck.samples[CARDS[i].sampleIndex]);
          if (holo) holo.style.clipPath = '';
          pose.whole = 1;
          pose.swapped = false;
        });
        s.shuffle = null;
        commitDeck(shuffle.deck);
        shuffle = null;
      }

      for (let i = 0; i < N; i++) {
        const pose = poses.current[i];
        const p = wrap(i - s.pos);
        // espiral logarítmica: del centro hacia afuera
        const r = spiralRadius(p) * k;
        const a = spiralAngle(p);
        const sx = W / 2 + Math.cos(a) * r * 1.12;
        const sy = H / 2 + Math.sin(a) * r;
        const ss = spiralScale(r);
        const so = Math.min(1, p / 1.4) * Math.min(1, (N - p) / 1.2);
        // órbita: anillo inclinado
        const b = ((i - s.pos) / N) * Math.PI * 2;
        const z = Math.cos(b);
        const ox = W / 2 + Math.sin(b) * R;
        const oy = H / 2 - z * H * 0.2 + H * 0.03;
        const os = orbitScale(z, k);
        const sc = ss + (os - ss) * mix;
        const o = so + (1 - so) * mix;
        const par = parallax(sc); // las cartas cercanas se desplazan más con el mouse
        const x = sx + (ox - sx) * mix - s.pmx * par;
        const y = sy + (oy - sy) * mix - s.pmy * par;
        scales.current[i] = sc;

        let xx = x;
        let yy = y;
        let ssc = sc;
        let oo = o;
        let rot = CARDS[i].tilt * (1 - mix);
        if (warming) {
          oo = FAINT;
        } else if (it < INTRO_MS / 1000) {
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
        if (shuffle) {
          const flight = shuffle.flights[i];
          const f = flightAt(flight, t - shuffle.t0);
          const mid = 0.4 * Math.max(0.75, k); // en el aire todas se ven de un tamaño parecido
          xx += (flight.x * W - xx) * f.away;
          yy += (flight.y * H - yy) * f.away;
          ssc += (mid - ssc) * f.away * 0.8;
          oo += (1 - oo) * f.away;
          rot += f.rot;
          const holo = holoOf(i);
          if (holo) {
            const sample = (f.swapped ? shuffle.deck : deckRef.current).samples[CARDS[i].sampleIndex];
            if (f.swapped && !pose.swapped) dressCard(holo, sample);
            if (f.whole < 1 || pose.whole < 1) clipCard(holo, sample, f.whole, flight.cells);
          }
          pose.whole = f.whole;
          pose.swapped = f.swapped;
          pose.cells = flight.cells;
        }
        // las que quedan fuera de pantalla no se dibujan ni ocupan memoria gráfica. En la entrada
        // se mira su sitio final: las que acaban fuera no salen
        const [fx, fy, fs] = shuffle ? [xx, yy, ssc] : [x, y, sc];
        const half = (SAMPLE_SIZE / 2) * fs * 1.45;
        const off = (shuffle ? oo : o) < 0.01 || fx + half < 0 || fx - half > W || fy + half < 0 || fy - half > H;
        pose.x = xx;
        pose.y = yy;
        pose.side = SAMPLE_SIZE * ssc;
        pose.rot = rot;
        pose.alpha = oo;
        pose.off = off;
        // cuál va encima (0..1). Pasa poco a poco de un modo al otro: si todas cambiaran de orden
        // en el mismo fotograma se vería como un parpadeo
        pose.depth = p / N + ((z + 1) / 2 - p / N) * mix;

        const el = cardEls.current[i];
        if (!el) continue;
        el.style.transform = `translate3d(${xx.toFixed(1)}px,${yy.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${ssc.toFixed(4)})`;
        // opacidad y orden solo cuando cambian: reescribirlos en cada fotograma obliga a
        // recomponer las capas. El último valor se guarda en el elemento (_o, _z, _off) porque
        // leerlo del DOM 30 veces por fotograma también cuesta
        const opacity = oo.toFixed(2);
        if (el._o !== opacity) el.style.opacity = el._o = opacity;
        const zIndex = String(el === s.hotCard ? 499 : Math.round(pose.depth * 400));
        if (el._z !== zIndex) el.style.zIndex = el._z = zIndex;
        if (el._off !== off) el.toggleAttribute('data-off', (el._off = off));
      }

      // el fondo comparte espacio con las cartas: mismo avance y misma profundidad. En pantallas
      // de muchos hercios no hace falta redibujarlo en cada fotograma
      if (t - s.drawT > 7) {
        s.drawT = t;
        const shown = clamp(it / 1.4, 0, 1);
        const dpr = Math.min(CANVAS_DPR, window.devicePixelRatio || 1);
        const c = drawTrails(trailsRef.current, {
          W,
          H,
          k,
          dpr,
          pos: s.pos,
          turn: s.pos / N,
          count: N,
          mx: s.pmx,
          my: s.pmy,
          trail: clamp((s.target - s.pos) * 0.9, -2.2, 2.2),
          rx: R,
          ry: H * 0.2,
          spiral: shown * clamp(1 - mix * 1.6, 0, 1),
          orbit: shown * clamp(mix * 1.6 - 0.6, 0, 1),
          dark: DARK.matches,
        });
        if (TOUCH) {
          if (warming) deckRef.current.sprites.forEach((sprite) => warmLevels(c, sprite.levels));
          else if (s.toWarm.length) warmLevels(c, s.toWarm.splice(0, 1)); // el siguiente, de una en una
          const moving = document.documentElement.classList.contains('has-motion');
          const sheen = { mx: s.pmx, my: s.pmy, phase: 0, alpha: moving ? 0.32 : 0.07 };
          order.sort((i, j) => poses.current[i].depth - poses.current[j].depth);
          for (const i of order) {
            const pose = poses.current[i];
            if (pose.off || pose.hidden) continue;
            sheen.phase = i * 2.3;
            const { sprites } = pose.swapped ? shuffle.deck : deckRef.current;
            drawSprite(c, dpr, sprites[CARDS[i].sampleIndex], pose, sheen);
          }
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [active, commitDeck]);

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
    };
    const onMove = (e) => {
      const cardEl = e.target.closest?.('.g-card') ?? null;
      const on = !!cardEl && e.pointerType === 'mouse';
      s.hotCard = on ? cardEl : null;
      s.hover = on;
      const vc = cursorRef.current;
      vc.style.opacity = on ? 1 : 0;
      vc.style.transform = `translate(${e.clientX + 14}px,${e.clientY + 14}px)`;
      if (!s.drag) return;
      const d = s.drag.y - e.clientY + (s.drag.x - e.clientX);
      s.moved += Math.abs(d);
      s.target += d * 0.008;
      s.drag = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      s.drag = null;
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
    window.addEventListener('keydown', onKey);
    return () => {
      root.removeEventListener('wheel', onWheel);
      root.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('keydown', onKey);
      s.hover = false;
      s.drag = null;
    };
  }, [active]);

  const openCard = (i) => {
    if (sim.current.moved <= 6 && !sim.current.shuffle) setLightbox(i);
  };

  // en táctil: la carta de más arriba que hay bajo el dedo
  const openCardAt = (e) => {
    let top = -1;
    poses.current.forEach((pose, i) => {
      const sprite = deckRef.current.sprites[CARDS[i].sampleIndex];
      if (pose.off || pose.alpha < 0.3 || !hitSprite(sprite, pose, e.clientX, e.clientY)) return;
      if (top < 0 || pose.depth > poses.current[top].depth) top = i;
    });
    if (top >= 0) openCard(top);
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
        {TOUCH ? (
          <div
            className="gallery__stage"
            role="img"
            aria-label="Galería de códigos QR visuales de muestra"
            onClick={openCardAt}
          />
        ) : (
          <div className="gallery__stage" aria-label="Galería de códigos QR visuales de muestra">
            {CARDS.map((card, i) => {
              const sample = deck.samples[card.sampleIndex];
              return (
                <div
                  key={i}
                  className="g-card"
                  ref={(el) => {
                    cardEls.current[i] = el;
                  }}
                  onClick={() => openCard(i)}
                >
                  <HoloPiece sample={sample} style={{ '--o': card.holoOffset }}>
                    <img src={sampleUrl(sample)} alt="" draggable={false} decoding="async" />
                  </HoloPiece>
                </div>
              );
            })}
          </div>
        )}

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

        <button type="button" className="sample-tag mono lnk" onClick={startShuffle}>
          <Scramble text="Mezclar artes" auto />
        </button>

        {tip && (
          <p className="shake-tip mono" role="status">
            Sacude para mezclar
          </p>
        )}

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
            sample={deck.samples[CARDS[lightbox].sampleIndex]}
            getOrigin={() => ({
              el: TOUCH ? canvasOrigin(poses.current[lightbox]) : cardEls.current[lightbox],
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
