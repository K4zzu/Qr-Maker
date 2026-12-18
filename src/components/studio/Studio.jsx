import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { clamp, cx, easeOutCubic, makeCanvas, REDUCE } from '../../lib/dom.js';
import { downloadCanvas, loadImageFile, processImage } from '../../lib/image.js';
import { layoutOf, renderQR } from '../../lib/qr/core.js';
import { makeQR } from '../../lib/qr/generate.js';
import { isReadable } from '../../lib/qr/scan.js';
import {
  CAPTION_FORMATS,
  DEFAULTS,
  FORMATS,
  loadSettings,
  saveSettings,
  SCALES,
  SHAPES,
  SLIDER_KEYS,
  SLIDERS,
} from '../../lib/settings.js';
import Disclosure from '../Disclosure.jsx';
import Scramble from '../Scramble.jsx';
import Faq from './Faq.jsx';
import ImageDrop from './ImageDrop.jsx';
import Preview from './Preview.jsx';
import Segmented from './Segmented.jsx';
import { SliderGroup } from './Slider.jsx';
import './Studio.css';

const BACKGROUNDS = [
  { value: 'light', label: 'Fondo claro' },
  { value: 'dark', label: 'Fondo oscuro' },
  { value: 'grid', label: 'Cuadrícula (transparencia)' },
];
const MAX_EXPORT_PX = 8000;
const DOWNLOAD_LABEL = 'Descargar PNG';

const STATUS_TEXT = {
  tooLong: 'El enlace es demasiado largo para un código QR.',
  checking: 'Comprobando lectura…',
  ok: 'Se lee correctamente',
  bad: 'Cuesta leerlo: sube la protección de escaneo o baja la opacidad de la imagen',
};

function SectionTitle({ index, text }) {
  return (
    <span>
      <i>{index}</i>
      <Scramble text={text} auto />
    </span>
  );
}

/** Estudio: compone el QR visual, comprueba que se lea y lo exporta como PNG. */
export default function Studio({ active }) {
  const [settings, setSettings] = useState(loadSettings);
  const [image, setImage] = useState(null);
  const [imageError, setImageError] = useState('');
  const [fade, setFade] = useState(1);
  const [background, setBackground] = useState('light');
  const [scan, setScan] = useState({ for: null, ok: false });
  const [download, setDownload] = useState({ label: DOWNLOAD_LABEL, msg: '' });

  const tweens = useRef({});
  const fadeRaf = useRef(0);
  const downloadTimer = useRef(0);
  const flipRef = useRef(null);

  const patch = useCallback((p) => setSettings((s) => ({ ...s, ...p })), []);

  /** Lleva un valor a su destino con una animación suave. */
  const tween = useCallback(
    (key, to, ms = 420) => {
      cancelAnimationFrame(tweens.current[key]);
      if (REDUCE) {
        patch({ [key]: to });
        return;
      }
      let from = null;
      const t0 = performance.now();
      const step = (t) => {
        const p = clamp((t - t0) / ms, 0, 1);
        const e = easeOutCubic(p);
        setSettings((s) => {
          if (from === null) from = s[key];
          return { ...s, [key]: p === 1 ? to : from + (to - from) * e };
        });
        if (p < 1) tweens.current[key] = requestAnimationFrame(step);
      };
      tweens.current[key] = requestAnimationFrame(step);
    },
    [patch],
  );

  const setValue = useCallback(
    (key, v) => {
      cancelAnimationFrame(tweens.current[key]);
      patch({ [key]: v });
    },
    [patch],
  );
  const resetValue = useCallback((key) => tween(key, DEFAULTS[key]), [tween]);

  // los ajustes (sin la imagen) se recuerdan entre visitas
  useEffect(() => {
    const t = setTimeout(() => saveSettings(settings), 300);
    return () => clearTimeout(t);
  }, [settings]);

  useEffect(() => {
    const running = tweens.current;
    return () => {
      Object.values(running).forEach(cancelAnimationFrame);
      cancelAnimationFrame(fadeRaf.current);
      clearTimeout(downloadTimer.current);
    };
  }, []);

  // ---------- QR y composición ----------
  const text = settings.text.trim();
  const caption = settings.caption.trim();
  const freshQr = useMemo(() => makeQR(text), [text]);
  // si el enlace no cabe, la vista previa conserva el último QR válido
  const [qr, setQr] = useState(freshQr);
  if (freshQr && freshQr !== qr) setQr(freshQr);

  const layout = useMemo(() => (qr ? layoutOf(settings.format, qr.n, caption) : null), [qr, settings.format, caption]);

  const { bri, con, sat } = settings;
  const art = useMemo(() => processImage(image?.el, { bri, con, sat }), [image, bri, con, sat]);

  const buildOpts = useCallback(
    (unit, final = false) => ({
      qr,
      unit,
      format: settings.format,
      art,
      artW: art ? art.width : 1,
      artH: art ? art.height : 1,
      zoom: settings.zoom,
      px: settings.px / 100,
      py: settings.py / 100,
      opacity: (settings.op / 100) * (final ? 1 : fade),
      shape: settings.shape,
      sx: settings.sx / 100,
      sy: settings.sy / 100,
      sw: settings.sw / 100,
      sh: settings.sh / 100,
      soft: settings.soft / 100,
      subA: settings.subA / 100,
      bgA: settings.bgA / 100,
      prot: settings.prot / 100,
      relief: settings.relief / 100,
      caption,
    }),
    [qr, art, settings, fade, caption],
  );

  // lectura de prueba con jsQR, 240 ms después del último cambio; si una carta de la galería
  // viene volando hacia la vista previa espera a que llegue, para no trabar el viaje
  useEffect(() => {
    if (!active || !freshQr || !layout) return;
    const delay = document.documentElement.classList.contains('is-flying') ? 1500 : 240;
    const t = setTimeout(() => {
      setScan({ for: buildOpts, ok: isReadable((unit) => buildOpts(unit, true), layout, text, !!art) });
    }, delay);
    return () => clearTimeout(t);
  }, [active, freshQr, layout, buildOpts, text, art]);

  let status;
  if (!freshQr) status = { cls: 'is-bad', text: STATUS_TEXT.tooLong };
  else if (scan.for !== buildOpts) status = { cls: 'is-checking', text: STATUS_TEXT.checking };
  else status = scan.ok ? { cls: 'is-ok', text: STATUS_TEXT.ok } : { cls: 'is-bad', text: STATUS_TEXT.bad };

  const exportUnit = layout ? Math.max(1, Math.min(20 * settings.scale, Math.floor(MAX_EXPORT_PX / Math.max(layout.w, layout.h)))) : 1;
  const dims = layout
    ? `${(exportUnit * layout.w).toLocaleString('es')} × ${(exportUnit * layout.h).toLocaleString('es')} px`
    : '';

  // ---------- Imagen ----------
  const handleFile = async (file) => {
    if (!file) return;
    try {
      const loaded = await loadImageFile(file);
      setImageError('');
      setImage((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return loaded;
      });
      cancelAnimationFrame(fadeRaf.current);
      if (REDUCE) {
        setFade(1);
        return;
      }
      const t0 = performance.now();
      setFade(0);
      const step = (t) => {
        const p = clamp((t - t0) / 650, 0, 1);
        setFade(easeOutCubic(p));
        if (p < 1) fadeRaf.current = requestAnimationFrame(step);
      };
      fadeRaf.current = requestAnimationFrame(step);
    } catch {
      setImageError('No se pudo leer esa imagen.');
    }
  };

  const removeImage = () => {
    setImage((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setImageError('');
  };

  const zoomBy = useCallback(
    (deltaY) => setSettings((s) => ({ ...s, zoom: clamp(Math.round(s.zoom * Math.exp(-deltaY * 0.0015) * 100) / 100, 0.5, 3) })),
    [],
  );

  // ---------- Acciones ----------
  const resetAll = () => {
    SLIDER_KEYS.forEach((k) => {
      if (settings[k] !== DEFAULTS[k]) tween(k, DEFAULTS[k], 520);
    });
    patch({ shape: DEFAULTS.shape, outline: DEFAULTS.outline });
  };

  // cambio de figura: la vista previa gira y aparece el otro lado
  const changeFormat = (format) => {
    const flip = flipRef.current;
    if (REDUCE || !flip?.animate) {
      patch({ format });
      return;
    }
    flip.animate([{ transform: 'rotateY(0deg) scale(1)' }, { transform: 'rotateY(90deg) scale(.9)' }], {
      duration: 170,
      easing: 'ease-in',
    }).onfinish = () => {
      patch({ format });
      flip.animate([{ transform: 'rotateY(-90deg) scale(.9)' }, { transform: 'rotateY(0deg) scale(1)' }], {
        duration: 480,
        easing: 'cubic-bezier(.2,.9,.3,1.15)',
      });
    };
  };

  const handleDownload = async () => {
    if (!freshQr || !layout) return;
    clearTimeout(downloadTimer.current);
    const finish = (label, msg = '') => {
      setDownload({ label, msg });
      downloadTimer.current = setTimeout(() => setDownload((d) => ({ ...d, label: DOWNLOAD_LABEL })), 2200);
    };
    setDownload({ label: 'Generando…', msg: '' });
    const w = layout.w * exportUnit;
    const h = layout.h * exportUnit;
    const canvas = makeCanvas(w, h);
    renderQR(canvas.getContext('2d'), buildOpts(exportUnit, true));
    try {
      await downloadCanvas(canvas, `qr-visual-${settings.format}-${w}x${h}px.png`);
      finish('✓ PNG listo');
    } catch {
      finish('Sin archivo', 'No se pudo generar el PNG a este tamaño; prueba uno menor.');
    }
  };

  const captionEnabled = CAPTION_FORMATS.has(settings.format);

  return (
    <div id="studio" className="studio">
      <header className="studio__head mono">
        <a className="lnk" href="#gallery">
          ← <Scramble text="QR Maker" />
        </a>
        <a className="lnk" href="https://github.com/K4zzu" target="_blank" rel="noopener noreferrer">
          By <Scramble text="K4zzu" auto /> ↗
        </a>
      </header>
      <h1 className="sr-only">Crea tu propio código QR visual</h1>

      <div className="shell">
        <aside className="side">
          <Disclosure className="sec" summaryClassName="mono" defaultOpen summary={<SectionTitle index="01" text="Contenido" />}>
            <label className="row" htmlFor="link">
              Enlace <small>{qr ? <Scramble text={`${qr.n}×${qr.n}`} /> : null}</small>
            </label>
            <input
              id="link"
              name="link"
              className="text-field"
              type="url"
              placeholder="https://"
              spellCheck="false"
              autoComplete="off"
              value={settings.text}
              onChange={(e) => patch({ text: e.target.value })}
            />
          </Disclosure>

          <Disclosure className="sec" summaryClassName="mono" defaultOpen summary={<SectionTitle index="02" text="Imagen" />}>
            <ImageDrop image={image} error={imageError} onFile={handleFile} onRemove={removeImage} />
            <SliderGroup defs={SLIDERS.image} settings={settings} defaults={DEFAULTS} onChange={setValue} onReset={resetValue} />
          </Disclosure>

          <Disclosure className="sec" summaryClassName="mono" defaultOpen summary={<SectionTitle index="03" text="Sujeto" />}>
            <p className="help">
              Marca la parte de tu imagen que más importa. Ahí los puntos se aclaran para que se siga viendo.{' '}
              <b>Arrastra el contorno en la vista previa para moverlo.</b>
            </p>
            <div className="row row--center">
              Área
              <Segmented
                label="Forma del área del sujeto"
                options={SHAPES}
                value={settings.shape}
                visible={active}
                onChange={(shape) => patch({ shape })}
              />
            </div>
            <label className="switch">
              <input type="checkbox" name="outline" checked={settings.outline} onChange={(e) => patch({ outline: e.target.checked })} />
              Mostrar contorno (solo en la vista previa)
            </label>
            <div className={cx('geo', settings.shape === 'off' && 'is-off')}>
              <div className="sub">Posición</div>
              <SliderGroup defs={SLIDERS.position} settings={settings} defaults={DEFAULTS} onChange={setValue} onReset={resetValue} />
              <div className="sub">Tamaño</div>
              <SliderGroup defs={SLIDERS.size} settings={settings} defaults={DEFAULTS} onChange={setValue} onReset={resetValue} />
            </div>
            <div className="sub">Puntos</div>
            <SliderGroup defs={SLIDERS.dots} settings={settings} defaults={DEFAULTS} onChange={setValue} onReset={resetValue} />
          </Disclosure>
        </aside>

        <section className="main" aria-label="Vista previa y descarga">
          <div className="main__head">
            <strong className="mono main__title">
              <Scramble text="Vista previa" auto />
            </strong>
            <div className="tools">
              <div className="swatches" role="group" aria-label="Fondo de la vista previa">
                {BACKGROUNDS.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    className={`swatch--${b.value}`}
                    title={b.label}
                    aria-label={b.label}
                    aria-pressed={background === b.value}
                    onClick={() => setBackground(b.value)}
                  />
                ))}
              </div>
              <button type="button" className="mono lnk" onClick={resetAll}>
                ↺ <Scramble text="Restablecer" />
              </button>
            </div>
          </div>

          <Preview
            qr={qr}
            layout={layout}
            buildOpts={buildOpts}
            settings={settings}
            hasImage={!!image}
            background={background}
            flipRef={flipRef}
            visible={active}
            onPatch={patch}
            onZoom={zoomBy}
          />

          <div className="preview-hint">
            {image
              ? 'Arrastra la imagen para moverla · rueda para hacer zoom · doble clic en un control para restablecerlo'
              : 'Sube una imagen para empezar a componer tu código'}
          </div>
          <div className={cx('status', status.cls)} role="status">
            <i />
            <span>{status.text}</span>
          </div>

          <div className="bar">
            <Segmented label="Figura" options={FORMATS} value={settings.format} visible={active} onChange={changeFormat} />
            <Segmented
              label="Tamaño del PNG"
              options={SCALES}
              value={settings.scale}
              visible={active}
              onChange={(scale) => patch({ scale })}
            />
            <span className="mono dims" title="Tamaño del PNG que vas a descargar">
              <Scramble text={dims} />
            </span>
          </div>

          <div className="fmt-opts">
            <SliderGroup defs={SLIDERS.format} settings={settings} defaults={DEFAULTS} onChange={setValue} onReset={resetValue} />
            <label className={cx('caption', !captionEnabled && 'is-off')}>
              <span>Leyenda</span>
              <input
                type="text"
                name="caption"
                maxLength={22}
                placeholder="Opcional"
                autoComplete="off"
                spellCheck="false"
                disabled={!captionEnabled}
                value={settings.caption}
                onChange={(e) => patch({ caption: e.target.value })}
              />
            </label>
          </div>

          <button type="button" className="pill mono" onClick={handleDownload} disabled={!freshQr}>
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M7 2v8M3.5 7 7 10.5 10.5 7M2 12.5h10" />
            </svg>
            <Scramble text={download.label} />
          </button>
          <span className="dl-msg" role="status">
            {download.msg}
          </span>
        </section>
      </div>

      <Faq />
    </div>
  );
}
