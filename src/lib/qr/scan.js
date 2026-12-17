import jsQR from 'jsqr';
import { makeCanvas } from '../dom.js';
import { renderQR } from './core.js';

/**
 * Tamaños de módulo (px) a los que se prueba la lectura.
 *
 * El tamaño pequeño es una prueba de estrés: con imagen se usa 3 px para medir cuánto
 * estorba el fondo. Sin imagen no hay fondo que estorbe y a 3 px los puntos (1,2 px)
 * quedan grises por el suavizado, lo que daba un falso "cuesta leerlo"; por eso se usa 4 px.
 */
export function scanUnits(hasArt) {
  return hasArt ? [6, 3] : [6, 4];
}

/**
 * Comprueba con un lector real (jsQR) que el código se lea en todos los tamaños de scanUnits.
 *
 * @param {(unit: number) => object} buildOpts opciones de renderQR para un tamaño de módulo
 * @param {{w: number, h: number}} layout medidas de la figura en módulos
 * @param {string} expected el texto que debe devolver el lector
 * @param {boolean} [hasArt] si el código lleva imagen de fondo
 */
export function isReadable(buildOpts, layout, expected, hasArt = true) {
  for (const unit of scanUnits(hasArt)) {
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
