import { describe, expect, it } from 'vitest';
import { spiralAngle, spiralRadius, spiralTransform } from '../gallery/trails.js';

describe('rastro en espiral', () => {
  it('el transform lleva cada punto por la misma curva que las cartas', () => {
    const d = 0.4;
    const [, rot, scale] = spiralTransform(7 + d, 0, 0, 1).match(/rotate\((.+)rad\) scale\((.+)\)/);
    expect(spiralAngle(10) + Number(rot)).toBeCloseTo(spiralAngle(10 - d), 3);
    // 3 = tamaño del dibujo (3000) entre el lado en CSS (1000)
    expect((spiralRadius(10) * Number(scale)) / 3).toBeCloseTo(spiralRadius(10 - d), 0);
  });

  it('un paso completo repite el mismo estado, también hacia atrás', () => {
    expect(spiralTransform(3.25, 0, 0, 1)).toBe(spiralTransform(-1.75, 0, 0, 1));
  });
});
