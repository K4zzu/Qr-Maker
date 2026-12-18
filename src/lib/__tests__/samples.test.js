import { describe, expect, it } from 'vitest';
import { pieceBox } from '../gallery/samples.js';
import { FORMATS } from '../settings.js';

describe('pieceBox', () => {
  it('tiene medidas para todas las figuras del estudio, con la misma área', () => {
    for (const { value } of FORMATS) {
      const box = pieceBox({ format: value, qr: { n: 25 } });
      expect((parseFloat(box['--pw']) * parseFloat(box['--ph'])) / 100).toBeCloseTo(100, 0);
      expect(box['--foil']).not.toContain('NaN');
      expect(box['--fr']).not.toContain('NaN');
    }
  });
});
