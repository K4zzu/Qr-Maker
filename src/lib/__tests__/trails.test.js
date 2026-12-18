import { describe, expect, it } from 'vitest';
import { orbitScale, parallax, spiralRadius, spiralScale } from '../gallery/trails.js';

describe('profundidad del fondo', () => {
  it('en la espiral, lo que está más afuera es más grande y se mueve más', () => {
    const shifts = [0, 8, 16, 24].map((p) => parallax(spiralScale(spiralRadius(p))));
    expect(shifts).toEqual([...shifts].sort((a, b) => a - b));
    expect(shifts[3]).toBeGreaterThan(shifts[0] * 3);
  });

  it('en la órbita, la parte cercana se mueve más que la lejana', () => {
    expect(parallax(orbitScale(1, 1))).toBeGreaterThan(parallax(orbitScale(-1, 1)) * 1.5);
  });
});
