import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  cameraError,
  canvasToFile,
  grabPhoto,
  hasSeveralCameras,
  isMirrored,
  openCamera,
  stopStream,
} from '../../lib/camera.js';
import { runCover } from '../../lib/cover.js';
import { cx, REDUCE } from '../../lib/dom.js';
import { flyToPreview } from '../../lib/flight.js';
import { processImage } from '../../lib/image.js';
import { composeOpts } from '../../lib/qr/compose.js';
import { layoutOf, renderQR } from '../../lib/qr/core.js';
import { makeQR } from '../../lib/qr/generate.js';
import { isReadable } from '../../lib/qr/scan.js';
import { DEFAULTS, loadSettings, PHOTO_SETTINGS } from '../../lib/settings.js';
import HoloPiece from '../gallery/HoloPiece.jsx';
import Scramble from '../Scramble.jsx';
import './CameraBooth.css';

const TITLES = {
  starting: 'Abriendo la cámara',
  live: 'Encuadra y dispara',
  review: '¿Te gusta cómo quedó?',
  error: 'Sin cámara',
};

function noteFor(phase, readable) {
  if (phase === 'starting') return 'Si el navegador te lo pide, acepta el permiso.';
  if (phase !== 'review') return 'La foto no sale de tu dispositivo.';
  if (readable === null) return 'Comprobando lectura…';
  return readable ? '✓ Se lee correctamente' : 'Cuesta leerlo: puedes ajustarlo en el estudio.';
}

/** Arma el QR de la foto con los ajustes que tiene el estudio en este momento. */
function composeShot(photo) {
  const settings = { ...loadSettings(), ...PHOTO_SETTINGS };
  let text = settings.text.trim();
  let qr = makeQR(text);
  if (!qr) {
    text = DEFAULTS.text;
    qr = makeQR(text);
  }
  const art = processImage(photo, settings);
  const caption = settings.caption.trim();
  return {
    text,
    layout: layoutOf(settings.format, qr.n, caption),
    sample: { format: settings.format, qr, caption },
    opts: (unit) => composeOpts({ settings, qr, art, unit }),
    file: canvasToFile(photo, 'foto.jpg'),
  };
}

/**
 * Cabina de fotos: pide la cámara, toma la foto, enseña cómo queda como QR y, si gusta, la lleva
 * volando al estudio. Todas las transiciones son telones de módulos (lib/cover.js).
 *
 * `origin`: punto de la pantalla (0..1) del que sale. `onCovered(bool)`: la galería queda tapada
 * o vuelve a verse. `onUse(file)`: foto aceptada. `onClosed`: terminó de irse.
 */
export default function CameraBooth({ origin, onCovered, onUse, onClosed }) {
  const [phase, setPhase] = useState('starting'); // starting → live → review, o error
  const [mirror, setMirror] = useState(true);
  const [canFlip, setCanFlip] = useState(false);
  const [error, setError] = useState('');
  const [shot, setShot] = useState(null);
  const [readable, setReadable] = useState(null);

  const rootRef = useRef(null);
  const fxRef = useRef(null);
  const cardRef = useRef(null);
  const coverRef = useRef(null);
  const flashRef = useRef(null);
  const videoRef = useRef(null);
  const pieceRef = useRef(null);
  const shutterRef = useRef(null);

  const stream = useRef(null);
  const request = useRef(0); // descarta respuestas de cámaras pedidas antes
  const facing = useRef('user');
  const busy = useRef(false);
  const leaving = useRef(false);
  const cancelFx = useRef(null);
  const cancelCover = useRef(null);
  const cancelFlight = useRef(null);

  /** Telón del visor. La promesa se cumple cuando termina. */
  const cover = useCallback((options) => {
    cancelCover.current?.();
    return new Promise((resolve) => {
      const canvas = coverRef.current;
      cancelCover.current = runCover(canvas, { cell: canvas.offsetWidth / 16, ...options, onDone: resolve });
    });
  }, []);

  const stop = useCallback(() => {
    request.current++;
    stopStream(stream.current);
    stream.current = null;
  }, []);

  /** Pide la cámara y, cuando ya hay imagen, abre el telón del visor. */
  const start = useCallback(() => {
    stop();
    const id = request.current;
    openCamera(facing.current)
      .then((media) => {
        if (id !== request.current) {
          stopStream(media);
          return undefined;
        }
        stream.current = media;
        const video = videoRef.current;
        video.srcObject = media;
        return video.play().then(() => {
          if (id !== request.current) return;
          setMirror(isMirrored(media));
          setPhase('live');
          hasSeveralCameras().then(setCanFlip, () => {});
          cover({ dir: -1, outward: true, ms: 720 });
        });
      })
      .catch((err) => {
        if (id !== request.current) return;
        stop();
        setError(cameraError(err));
        setPhase('error');
      });
  }, [cover, stop]);

  // apertura: el telón sale del botón y tapa la galería
  useLayoutEffect(() => {
    const root = rootRef.current;
    const app = document.querySelector('.app');
    const previousFocus = document.activeElement;
    leaving.current = false;
    app.inert = true;
    root.focus({ preventScroll: true });
    cover({ dir: 1, ms: 0 });
    cancelFx.current = runCover(fxRef.current, {
      dir: 1,
      origin,
      ms: 620,
      onDone: () => {
        root.classList.add('is-open');
        onCovered(true);
      },
    });
    start();
    return () => {
      stop();
      cancelFx.current?.();
      cancelCover.current?.();
      cancelFlight.current?.();
      app.inert = false;
      onCovered(false);
      previousFocus?.focus?.({ preventScroll: true });
    };
    // solo al montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // el telón es un canvas del tamaño de la pantalla: si cambia (girar el móvil), se rehace
  useEffect(() => {
    const onResize = () => {
      if (leaving.current || !rootRef.current.classList.contains('is-open')) return;
      cancelFx.current = runCover(fxRef.current, { dir: 1, ms: 0 });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // la cámara se apaga si se cambia de aplicación y vuelve al regresar
  useEffect(() => {
    if (phase !== 'live') return undefined;
    const onVisibility = () => {
      if (document.hidden) stop();
      else if (!stream.current && !leaving.current) start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase, start, stop]);

  useEffect(() => {
    if (phase === 'live') shutterRef.current?.focus({ preventScroll: true });
  }, [phase]);

  const close = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    stop();
    rootRef.current.classList.remove('is-open');
    onCovered(false);
    cancelFx.current?.();
    cancelFx.current = runCover(fxRef.current, { dir: -1, origin, ms: 520, onDone: onClosed });
  }, [onClosed, onCovered, origin, stop]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  const shoot = () => {
    const video = videoRef.current;
    if (phase !== 'live' || busy.current || !stream.current || !video.videoWidth) return;
    busy.current = true;
    const photo = grabPhoto(video, mirror);
    video.pause();
    navigator.vibrate?.(15);
    if (!REDUCE) flashRef.current.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
    const next = composeShot(photo);
    cover({ dir: 1, ms: 380, delay: 140 }).then(() => {
      if (leaving.current) return;
      setReadable(null);
      setShot(next);
      setPhase('review');
    });
  };

  // la foto ya es un QR: se dibuja detrás del telón y se descubre
  useLayoutEffect(() => {
    if (!shot) return undefined;
    const { layout, opts, text } = shot;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const unit = Math.max(3, Math.round((cardRef.current.offsetWidth * dpr) / Math.sqrt(layout.w * layout.h)));
    const canvas = pieceRef.current;
    canvas.width = unit * layout.w;
    canvas.height = unit * layout.h;
    renderQR(canvas.getContext('2d'), opts(unit));
    cover({ dir: -1, outward: true, ms: 900 }).then(() => {
      busy.current = false;
    });
    const timer = setTimeout(() => setReadable(isReadable(opts, layout, text, true)), 1050);
    return () => {
      clearTimeout(timer);
      // libera la memoria del canvas (en iOS es limitada)
      canvas.width = canvas.height = 0;
    };
  }, [shot, cover]);

  const retake = () => {
    if (busy.current || leaving.current) return;
    busy.current = true;
    cover({ dir: 1, ms: 380 }).then(() => {
      if (leaving.current) return;
      busy.current = false;
      setShot(null);
      if (!stream.current) {
        setPhase('starting');
        start();
        return;
      }
      setPhase('live');
      videoRef.current.play().catch(() => {});
      cover({ dir: -1, outward: true, ms: 620 });
    });
  };

  const flip = () => {
    if (busy.current) return;
    busy.current = true;
    facing.current = facing.current === 'user' ? 'environment' : 'user';
    cover({ dir: 1, ms: 320 }).then(() => {
      busy.current = false;
      if (!leaving.current) start();
    });
  };

  const retry = () => {
    setPhase('starting');
    start();
  };

  const accept = () => {
    if (busy.current || leaving.current) return;
    leaving.current = true;
    stop();
    shot.file.then(
      (file) => {
        const root = rootRef.current;
        if (!root) return;
        document.querySelector('.app').inert = false;
        onCovered(false);
        if (REDUCE) {
          onUse(file);
          onClosed();
          return;
        }
        root.classList.add('is-leaving');
        // el estudio aparece por detrás, desde el centro, mientras la carta viaja a su sitio
        cancelFx.current?.();
        cancelFx.current = runCover(fxRef.current, { dir: -1, outward: true, ms: 760, delay: 260 });
        cancelFlight.current = flyToPreview(cardRef.current, onClosed);
        onUse(file);
      },
      () => {
        leaving.current = false;
        setError('No se pudo guardar la foto. Inténtalo otra vez.');
        setShot(null);
        setPhase('error');
      },
    );
  };

  const review = phase === 'review';

  return createPortal(
    <div className="booth" ref={rootRef} role="dialog" aria-modal="true" aria-label="Cámara" tabIndex={-1} data-phase={phase}>
      <canvas className="booth__fx" ref={fxRef} aria-hidden="true" />
      <button type="button" className="booth__close mono lnk" onClick={close}>
        <Scramble text="Cerrar ×" />
      </button>
      <div className="booth__body">
        <h2 className="booth__title">
          <Scramble text={TITLES[phase]} />
        </h2>
        <div className="booth__stage">
          <div className="booth__card" ref={cardRef}>
            <div className={cx('booth__view', review && 'is-hidden')}>
              <video ref={videoRef} className={cx(mirror && 'is-mirrored')} muted playsInline aria-label="Imagen de la cámara" />
              <b />
              <b />
              <b />
              <span className="booth__scan" />
            </div>
            {shot && (
              <HoloPiece sample={shot.sample} data-k="14">
                <canvas ref={pieceRef} role="img" aria-label="Así queda tu foto como código QR" />
              </HoloPiece>
            )}
            <canvas className="booth__cover" ref={coverRef} aria-hidden="true" />
            {phase === 'starting' && <span className="booth__wait" aria-hidden="true" />}
            {phase === 'error' && (
              <p className="booth__error" role="alert">
                {error}
              </p>
            )}
            <span className="booth__flash" ref={flashRef} aria-hidden="true" />
          </div>
        </div>
        <p className="booth__note mono" aria-live="polite">
          {noteFor(phase, readable)}
        </p>
        <div className="booth__actions mono">
          {review && (
            <>
              <button type="button" className="booth__ghost mono" onClick={retake}>
                <Scramble text="Repetir" />
              </button>
              <button type="button" className="pill mono" onClick={accept}>
                <Scramble text="Me gusta, usarla" />
              </button>
            </>
          )}
          {phase === 'error' && (
            <>
              <button type="button" className="booth__ghost mono" onClick={close}>
                <Scramble text="Volver" />
              </button>
              <button type="button" className="pill mono" onClick={retry}>
                <Scramble text="Reintentar" />
              </button>
            </>
          )}
          {(phase === 'live' || phase === 'starting') && (
            <>
              <span className="booth__side" />
              <button
                type="button"
                className="booth__shutter"
                ref={shutterRef}
                onClick={shoot}
                disabled={phase !== 'live'}
                aria-label="Tomar foto"
              >
                <i />
              </button>
              <span className="booth__side">
                {canFlip && (
                  <button type="button" className="mono lnk" onClick={flip}>
                    <Scramble text="Girar" />
                  </button>
                )}
              </span>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
