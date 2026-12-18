import { describe, expect, it } from 'vitest';
import { SPIRAL_HALF, spiralAngle, spiralRadius, spiralTransform, TRAIL_SIZE, trailStyle } from '../gallery/trails.js';

describe('rastro en espiral', () => {
  it('el transform lleva cada punto por la misma curva que las cartas', () => {
    const d = 0.4;
    const [, rot, scale] = spiralTransform(7 + d, 0, 0, 1).match(/rotate\((.+)rad\) scale\((.+)\)/);
    expect(spiralAngle(10) + Number(rot)).toBeCloseTo(spiralAngle(10 - d), 3);
    const unit = (SPIRAL_HALF * 2) / TRAIL_SIZE;
    expect((spiralRadius(10) * Number(scale)) / unit).toBeCloseTo(spiralRadius(10 - d), 0);
  });

  it('un paso completo repite el mismo estado, también hacia atrás', () => {
    expect(spiralTransform(3.25, 0, 0, 1)).toBe(spiralTransform(-1.75, 0, 0, 1));
  });
});

describe('estilo del fondo', () => {
  it('se elige en la dirección y cae en líneas si no existe', () => {
    expect(trailStyle('?fondo=estrellas')).toBe('estrellas');
    expect(trailStyle('')).toBe('lineas');
    expect(trailStyle('?fondo=toString')).toBe('lineas');
  });
});
