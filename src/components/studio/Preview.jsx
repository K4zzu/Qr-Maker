import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { clamp, cx, REDUCE } from '../../lib/dom.js';
import { renderQR } from '../../lib/qr/core.js';

/**
 * Vista previa en vivo. Arrastra la imagen para moverla, rueda para el zoom
 * y arrastra el contorno para mover la zona del sujeto.
 */
export default function Preview({ qr, layout, buildOpts, settings, hasImage, background, flipRef, visible, onPatch, onZoom }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const drag = useRef(null);
  const prevN = useRef(0);
  const [cssWidth, setCssWidth] = useState(0);

  // el tamaño del canvas sigue al de su caja
  useLayoutEffect(() => {
    const cv = canvasRef.current;
    const ro = new ResizeObserver(([entry]) => setCssWidth(Math.round(entry.contentRect.width)));
    ro.observe(cv);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!visible || !qr) return;
    const cv = canvasRef.current;
    const css = cv.clientWidth || 560;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const unit = Math.max(3, Math.round((css * dpr) / layout.w));
    if (cv.width !== unit * layout.w || cv.height !== unit * layout.h) {
      cv.width = unit * layout.w;
      cv.height = unit * layout.h;
    }
    renderQR(cv.getContext('2d'), buildOpts(unit));
  }, [visible, qr, layout, buildOpts, cssWidth]);

  // si el QR cambia de tamaño (más datos), la pieza da un pequeño rebote
  useEffect(() => {
    const n = qr?.n ?? 0;
    if (prevN.current && n && prevN.current !== n && !REDUCE && flipRef.current?.animate) {
      flipRef.current.animate([{ transform: 'scale(.93)' }, { transform: 'scale(1)' }], {
        duration: 480,
        easing: 'cubic-bezier(.3,1.5,.45,1)',
      });
    }
    prevN.current = n;
  }, [qr, flipRef]);

  // zoom con la rueda (necesita un listener no pasivo para evitar el scroll)
  const zoomRef = useRef(onZoom);
  const hasImageRef = useRef(hasImage);
  useEffect(() => {
    zoomRef.current = onZoom;
    hasImageRef.current = hasImage;
  }, [onZoom, hasImage]);
  useEffect(() => {
    const el = wrapRef.current;
    const onWheel = (e) => {
      if (!hasImageRef.current) return;
      e.preventDefault();
      zoomRef.current(e.deltaY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // ancho en píxeles de pantalla del área del QR (sin márgenes de la figura)
  const qrArea = () => (canvasRef.current.clientWidth * qr.n) / layout.w;

  const startDrag = (kind, e) => {
    if (kind === 'image' && !hasImage) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current =
      kind === 'image'
        ? { kind, x: e.clientX, y: e.clientY, a: settings.px, b: settings.py }
        : { kind, x: e.clientX, y: e.clientY, a: settings.sx, b: settings.sy };
    e.stopPropagation();
  };
  const moveDrag = (e) => {
    const d = drag.current;
    if (!d || !qr) return;
    const area = qrArea();
    const dx = ((e.clientX - d.x) / area) * 100;
    const dy = ((e.clientY - d.y) / area) * 100;
    if (d.kind === 'image') {
      onPatch({ px: clamp(Math.round(d.a + dx), -100, 100), py: clamp(Math.round(d.b + dy), -100, 100) });
    } else {
      onPatch({ sx: clamp(Math.round(d.a + dx), -50, 50), sy: clamp(Math.round(d.b + dy), -50, 50) });
    }
  };
  const endDrag = () => {
    drag.current = null;
  };

  const showOutline = qr && settings.outline && settings.shape !== 'off';
  const L = layout;
  const wrapStyle = L ? { aspectRatio: `${L.w}/${L.h}`, width: `min(100%, ${Math.round(560 * Math.min(1, L.w / L.h))}px)` } : undefined;
  const outlineStyle = showOutline
    ? {
        left: `${((L.M + qr.n * (0.5 + settings.sx / 100 - settings.sw / 200)) / L.w) * 100}%`,
        top: `${((L.top + qr.n * (0.5 + settings.sy / 100 - settings.sh / 200)) / L.h) * 100}%`,
        width: `${((qr.n * settings.sw) / 100 / L.w) * 100}%`,
        height: `${((qr.n * settings.sh) / 100 / L.h) * 100}%`,
        borderRadius: settings.shape === 'ellipse' ? '50%' : '6px',
      }
    : undefined;

  return (
    <div className="preview" data-bg={background} ref={wrapRef} style={wrapStyle}>
      <div className="tilt preview__tilt" data-k="6">
        <div className="preview__flip" ref={flipRef}>
          <canvas
            ref={canvasRef}
            className={cx('preview__canvas', hasImage && 'is-grabbable')}
            role="img"
            aria-label="Vista previa del código QR"
            onPointerDown={(e) => startDrag('image', e)}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          />
          {showOutline && (
            <div
              className="outline"
              style={outlineStyle}
              title="Arrastra para mover la zona del sujeto"
              onPointerDown={(e) => startDrag('subject', e)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            />
          )}
        </div>
      </div>
    </div>
  );
}
