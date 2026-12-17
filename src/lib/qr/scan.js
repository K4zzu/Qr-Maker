import jsQR from 'jsqr';
import { makeCanvas } from '../dom.js';
import { renderQR } from './core.js';

/**
 * Comprueba con un lector real (jsQR) que el código se lea, a dos tamaños distintos.
 *
 * @param {(unit: number) => object} buildOpts opciones de renderQR para un tamaño de módulo
 * @param {{w: number, h: number}} layout medidas de la figura en módulos
 * @param {string} expected el texto que debe devolver el lector
 */
export function isReadable(buildOpts, layout, expected) {
  for (const unit of [6, 3]) {
    const w = layout.w * unit;
    const h = layout.h * unit;
    const art = makeCanvas(w, h);
    renderQR(art.getContext('2d'), buildOpts(unit));
    // el lector ve el PNG sobre papel blanco
    const flat = makeCanvas(w, h);
    const ctx = flat.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(art, 0, 0);
    const result = jsQR(ctx.getImageData(0, 0, w, h).data, w, h);
    if (!result || result.data !== expected) return false;
  }
  return true;
}
