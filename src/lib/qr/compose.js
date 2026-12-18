/**
 * Opciones de renderQR a partir de los ajustes del estudio. Las usan el estudio y la cámara,
 * para que lo que se ve antes de aceptar una foto sea lo mismo que llega al estudio.
 */
export function composeOpts({ settings: s, qr, art, unit, fade = 1 }) {
  return {
    qr,
    unit,
    format: s.format,
    art,
    artW: art ? art.width : 1,
    artH: art ? art.height : 1,
    zoom: s.zoom,
    px: s.px / 100,
    py: s.py / 100,
    opacity: (s.op / 100) * fade,
    shape: s.shape,
    sx: s.sx / 100,
    sy: s.sy / 100,
    sw: s.sw / 100,
    sh: s.sh / 100,
    soft: s.soft / 100,
    subA: s.subA / 100,
    bgA: s.bgA / 100,
    prot: s.prot / 100,
    relief: s.relief / 100,
    caption: s.caption.trim(),
  };
}
