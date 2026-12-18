/**
 * Recorte por módulos, como un QR: valor para clip-path que deja ver solo las celdas con
 * `isOn(col, fila)`. Une las celdas seguidas de cada fila para que el trazado sea corto, y
 * las solapa medio píxel para que no queden rayas entre ellas.
 */
export function modulesClip(cols, rows, cell, isOn) {
  let path = '';
  for (let r = 0; r < rows; r++) {
    let from = -1; // inicio del tramo de celdas visibles
    for (let c = 0; c <= cols; c++) {
      const on = c < cols && isOn(c, r);
      if (on && from < 0) from = c;
      if (!on && from >= 0) {
        path += `M${from * cell} ${r * cell}H${c * cell + 0.5}V${(r + 1) * cell + 0.5}H${from * cell}Z`;
        from = -1;
      }
    }
  }
  return path ? `path("${path}")` : 'inset(100%)';
}
