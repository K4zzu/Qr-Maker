import { describe, expect, it } from 'vitest';
import { createGravityFilter, createShakeDetector } from '../shake.js';

/** Vaivén de `force` m/s² a `hz` durante `ms`; devuelve cuántas sacudidas detecta. */
function swing(feed, force, hz, ms, from = 0) {
  let hits = 0;
  for (let t = 0; t < ms; t += 16) if (feed(force * Math.sin((t / 1000) * hz * Math.PI * 2), 0, 1, from + t)) hits++;
  return hits;
}

describe('detector de sacudidas', () => {
  it('reconoce una sacudida fuerte', () => {
    expect(swing(createShakeDetector(), 25, 4, 900)).toBe(1);
  });

  it('ignora caminar o mover el móvil con suavidad', () => {
    expect(swing(createShakeDetector(), 7, 2, 5000)).toBe(0);
  });

  it('ignora un golpe suelto', () => {
    const feed = createShakeDetector();
    expect(feed(0, 0, 40, 0)).toBe(false);
    expect(feed(0, 0, -20, 30)).toBe(false);
    expect(swing(feed, 2, 4, 2000, 100)).toBe(0);
  });

  it('descansa antes de aceptar otra', () => {
    const feed = createShakeDetector();
    expect(swing(feed, 25, 4, 1500)).toBe(1);
    expect(swing(feed, 25, 4, 900, 3000)).toBe(1);
  });
});

describe('filtro de gravedad', () => {
  it('con el móvil quieto no queda aceleración', () => {
    const { x, y, z } = createGravityFilter()({ x: 0, y: 6.9, z: 6.9 });
    expect(Math.hypot(x, y, z)).toBeCloseTo(0);
  });
});
