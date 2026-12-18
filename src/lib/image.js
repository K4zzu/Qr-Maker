import { makeCanvas } from './dom.js';

const MAX_SIDE = 1000;

/**
 * Reduce la imagen a 1000 px como máximo y aplica brillo, contraste y saturación.
 * @returns {HTMLCanvasElement | null}
 */
export function processImage(img, { bri, con, sat }) {
  if (!img) return null;
  const iw = img.naturalWidth || MAX_SIDE;
  const ih = img.naturalHeight || MAX_SIDE;
  const k = Math.min(1, MAX_SIDE / Math.max(iw, ih));
  const w = Math.max(1, Math.round(iw * k));
  const h = Math.max(1, Math.round(ih * k));
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  if (bri !== 1 || con !== 1 || sat !== 1) {
    const data = ctx.getImageData(0, 0, w, h);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = ((l + (d[i] - l) * sat - 128) * con + 128) * bri;
      d[i + 1] = ((l + (d[i + 1] - l) * sat - 128) * con + 128) * bri;
      d[i + 2] = ((l + (d[i + 2] - l) * sat - 128) * con + 128) * bri;
    }
    ctx.putImageData(data, 0, 0);
  }
  return c;
}

/** Carga un archivo de imagen. La URL de objeto se libera con URL.revokeObjectURL al quitarla. */
export function loadImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('not-an-image'));
      return;
    }
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => resolve({ el, url, name: file.name });
    el.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('unreadable'));
    };
    el.src = url;
  });
}

/** Descarga un canvas como PNG. */
export function downloadCanvas(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      // libera la memoria del canvas de exportación (en iOS es limitada)
      canvas.width = canvas.height = 0;
      if (!blob) {
        reject(new Error('too-big'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      resolve();
    }, 'image/png');
  });
}
