import { pieceBox } from '../../lib/gallery/samples.js';

/**
 * Pieza holográfica con la figura de la muestra (tarjeta, sello, burbuja, ticket o polaroid).
 * `children` es la imagen o el canvas de la pieza, con su silueta; `foil` va dentro de la lámina.
 * La lámina y la sombra usan un rectángulo redondeado que cabe en la figura, no su silueta
 * exacta: recortar 30 capas en movimiento con formas irregulares es muy caro en móvil.
 */
export default function HoloPiece({ sample, style, foil, children, ...rest }) {
  return (
    <div className="tilt holo" style={{ ...pieceBox(sample), ...style }} {...rest}>
      {children}
      <div className="holo__foil">{foil}</div>
    </div>
  );
}
