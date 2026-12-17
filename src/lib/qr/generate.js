import qrcode from 'qrcode-generator';

// La librería codifica por defecto en Latin-1: con UTF-8 los enlaces con tildes o emoji se leen bien.
const encoder = new TextEncoder();
qrcode.stringToBytes = (s) => Array.from(encoder.encode(s));

/**
 * Genera la matriz de un QR con corrección de errores alta (H), la que permite dibujar
 * los módulos como puntos pequeños sobre una imagen.
 *
 * @param {string} text
 * @returns {{n: number, m: boolean[]} | null} null si el texto no cabe en un QR.
 */
export function makeQR(text) {
  try {
    const q = qrcode(0, 'H');
    q.addData(text || ' ', 'Byte');
    q.make();
    const n = q.getModuleCount();
    const m = new Array(n * n);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) m[r * n + c] = q.isDark(r, c);
    return { n, m };
  } catch {
    return null;
  }
}
