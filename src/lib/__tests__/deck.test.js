import { describe, expect, it } from 'vitest';
import { planDeck, sampleIndexOf } from '../gallery/deck.js';
import { SAMPLE_COUNT } from '../gallery/samples.js';
import { flightAt, planFlights, SHUFFLE_MS } from '../gallery/shuffle.js';

describe('planDeck', () => {
  it('usa todas las obras y no repite figura en cartas seguidas', () => {
    for (let seed = 1; seed < 200; seed++) {
      const plan = planDeck(seed);
      expect(new Set(plan.map((p) => p.art)).size).toBe(SAMPLE_COUNT);
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const here = plan[sampleIndexOf(i)].format;
        expect(here).toBeTruthy();
        expect(here).not.toBe(plan[sampleIndexOf(i + 1)].format);
      }
    }
  });
});

describe('vuelo de la mezcla', () => {
  it('empieza y termina en su sitio, entera y sin giro a medias', () => {
    for (const flight of planFlights(30)) {
      const start = flightAt(flight, 0);
      const end = flightAt(flight, SHUFFLE_MS);
      expect(start).toMatchObject({ away: 0, whole: 1, swapped: false });
      expect(end.away).toBeCloseTo(0);
      expect(end.whole).toBe(1);
      expect(end.swapped).toBe(true);
      expect(Math.abs(end.rot % 360)).toBe(0);
    }
  });

  it('cambia de muestra justo cuando está deshecha del todo', () => {
    const [flight] = planFlights(1);
    let before = null;
    for (let ms = 0; ms <= SHUFFLE_MS; ms++) {
      const now = flightAt(flight, ms);
      if (now.swapped && !before.swapped) expect(now.whole).toBeLessThan(0.01);
      before = now;
    }
  });
});
