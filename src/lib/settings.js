/** Ajustes del estudio: valores por defecto, controles y persistencia local. */

export const DEFAULTS = Object.freeze({
  text: 'https://example.com',
  zoom: 1,
  px: 0,
  py: 0,
  bri: 1,
  con: 1,
  sat: 1,
  op: 100,
  shape: 'ellipse',
  outline: true,
  sx: 0,
  sy: 0,
  sw: 58,
  sh: 80,
  soft: 35,
  subA: 40,
  bgA: 100,
  prot: 50,
  format: 'card',
  scale: 4,
  relief: 60,
  caption: '',
});

/** Ajustes que se reinician con una foto nueva de la cámara: centrada, entera y visible. */
export const PHOTO_SETTINGS = Object.freeze({ zoom: 1, px: 0, py: 0, op: 100 });

const times = (v) => `${v.toFixed(2)}×`;
const percent = (v) => `${Math.round(v)}%`;

/** Grupos de deslizadores: clave, etiqueta, mínimo, máximo, paso y formato del valor. */
export const SLIDERS = {
  image: [
    { key: 'zoom', label: 'Zoom', min: 0.5, max: 3, step: 0.01, fmt: times },
    { key: 'px', label: 'Posición X', min: -100, max: 100, step: 1, fmt: percent },
    { key: 'py', label: 'Posición Y', min: -100, max: 100, step: 1, fmt: percent },
    { key: 'bri', label: 'Brillo', min: 0.2, max: 2, step: 0.01, fmt: times },
    { key: 'con', label: 'Contraste', min: 0.2, max: 2, step: 0.01, fmt: times },
    { key: 'sat', label: 'Saturación', min: 0, max: 2, step: 0.01, fmt: times },
    { key: 'op', label: 'Opacidad', min: 0, max: 100, step: 1, fmt: percent },
  ],
  position: [
    { key: 'sx', label: 'Horizontal', min: -50, max: 50, step: 1, fmt: percent },
    { key: 'sy', label: 'Vertical', min: -50, max: 50, step: 1, fmt: percent },
  ],
  size: [
    { key: 'sw', label: 'Ancho', min: 10, max: 100, step: 1, fmt: percent },
    { key: 'sh', label: 'Alto', min: 10, max: 100, step: 1, fmt: percent },
    { key: 'soft', label: 'Borde suave', min: 0, max: 100, step: 1, fmt: percent },
  ],
  dots: [
    { key: 'subA', label: 'En el sujeto', min: 0, max: 100, step: 1, fmt: percent },
    { key: 'bgA', label: 'En el fondo', min: 0, max: 100, step: 1, fmt: percent },
    { key: 'prot', label: 'Protección de escaneo', min: 0, max: 100, step: 1, fmt: percent },
  ],
  format: [{ key: 'relief', label: 'Relieve', min: 0, max: 100, step: 1, fmt: percent }],
};

export const SLIDER_KEYS = Object.values(SLIDERS).flatMap((group) => group.map((s) => s.key));

export const FORMATS = [
  { value: 'card', label: 'Tarjeta' },
  { value: 'stamp', label: 'Sello' },
  { value: 'bubble', label: 'Burbuja' },
  { value: 'ticket', label: 'Ticket' },
  { value: 'polaroid', label: 'Polaroid' },
];

export const SHAPES = [
  { value: 'ellipse', label: 'Elipse' },
  { value: 'rect', label: 'Rect' },
  { value: 'off', label: 'No' },
];

export const SCALES = [1, 2, 4, 6, 8].map((v) => ({ value: v, label: `${v}×` }));

/** Las figuras que admiten leyenda. */
export const CAPTION_FORMATS = new Set(['stamp', 'ticket', 'polaroid']);

const STORAGE_KEY = 'qr-maker:settings:v1';

/** Toma de `data` solo las claves conocidas y con el tipo correcto. */
export function sanitizeSettings(data) {
  const out = { ...DEFAULTS };
  if (data && typeof data === 'object') {
    for (const k of Object.keys(DEFAULTS)) {
      if (typeof data[k] === typeof DEFAULTS[k]) out[k] = data[k];
    }
  }
  if (!FORMATS.some((f) => f.value === out.format)) out.format = DEFAULTS.format;
  if (!SHAPES.some((s) => s.value === out.shape)) out.shape = DEFAULTS.shape;
  if (!SCALES.some((s) => s.value === out.scale)) out.scale = DEFAULTS.scale;
  return out;
}

export function loadSettings() {
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // almacenamiento lleno o bloqueado: los ajustes simplemente no se recuerdan
  }
}
