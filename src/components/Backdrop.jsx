import { useEffect, useRef } from 'react';
import { REDUCE, TOUCH } from '../lib/dom.js';
import { pointer } from '../lib/pointer.js';

const BLOBS = [
  { '--c': 'var(--b1)', '--d': '17s', '--tx': '22vw', '--ty': '14vh', left: '-8%', top: '-12%' },
  { '--c': 'var(--b2)', '--d': '23s', '--tx': '-26vw', '--ty': '18vh', right: '-10%', top: '-6%' },
  { '--c': 'var(--b3)', '--d': '19s', '--tx': '18vw', '--ty': '-22vh', left: '6%', bottom: '-18%' },
  { '--c': 'var(--b4)', '--d': '27s', '--tx': '-20vw', '--ty': '-16vh', right: 0, bottom: '-20%' },
];

// las mismas manchas, en fracciones de pantalla: centro respecto a un lado (x, y) y recorrido
const SPOTS = [
  { color: '--b1', secs: 17, left: -0.24, top: -0.29, tx: 0.22, ty: 0.14 },
  { color: '--b2', secs: 23, right: -0.27, top: -0.22, tx: -0.26, ty: 0.18 },
  { color: '--b3', secs: 19, left: -0.06, bottom: -0.37, tx: 0.18, ty: -0.22 },
  { color: '--b4', secs: 27, right: -0.14, bottom: -0.4, tx: -0.2, ty: -0.16 },
];
const WIDTH = 200; // son manchas difusas: basta un canvas pequeño, ampliado
const FRAME_MS = 32;

/**
 * Manchas en un canvas pequeño. En móvil, como cuatro capas CSS más grandes que la pantalla,
 * ocupaban decenas de megas de memoria gráfica.
 */
function BackdropCanvas() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const c = canvas.getContext('2d');
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    let raf = 0;
    let last = 0;
    let theme = null;

    const readTheme = () => {
      const css = getComputedStyle(document.documentElement);
      theme = { alpha: Number(css.getPropertyValue('--bop')), colors: SPOTS.map((s) => css.getPropertyValue(s.color).trim()) };
    };
    const draw = (t) => {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const k = WIDTH / W;
      const h = Math.round(H * k);
      if (canvas.width !== WIDTH || canvas.height !== h) {
        canvas.width = WIDTH;
        canvas.height = h;
      }
      c.setTransform(k, 0, 0, k, -pointer.mx * 34 * k, -pointer.my * 34 * k);
      c.clearRect(-W, -H, W * 3, H * 3);
      c.globalAlpha = theme.alpha;
      const size = Math.max(W, H) * 0.62;
      SPOTS.forEach((s, i) => {
        const p = 0.5 - 0.5 * Math.cos((Math.PI * t) / 1000 / s.secs);
        const x = ('left' in s ? s.left * W + size / 2 : W - s.right * W - size / 2) + s.tx * W * p;
        const y = ('top' in s ? s.top * H + size / 2 : H - s.bottom * H - size / 2) + s.ty * H * p;
        const r = size * 0.467 * (1 + 0.3 * p);
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, theme.colors[i]);
        g.addColorStop(1, `${theme.colors[i]}00`);
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      });
    };
    const loop = (t) => {
      if (t - last >= FRAME_MS) {
        last = t;
        draw(t);
      }
      raf = requestAnimationFrame(loop);
    };
    const onTheme = () => {
      readTheme();
      draw(last);
    };

    onTheme();
    if (!REDUCE) raf = requestAnimationFrame(loop);
    dark.addEventListener('change', onTheme);
    return () => {
      cancelAnimationFrame(raf);
      dark.removeEventListener('change', onTheme);
    };
  }, []);

  return <canvas className="backdrop-canvas" ref={ref} aria-hidden="true" />;
}

/** Fondo de manchas de color que se mueven despacio y siguen al mouse o a la inclinación. */
export default function Backdrop() {
  if (TOUCH) return <BackdropCanvas />;
  return (
    <div className="backdrop" aria-hidden="true">
      {BLOBS.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </div>
  );
}
