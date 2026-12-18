import { describe, expect, it } from 'vitest';
import { planDeck, sampleIndexOf } from '../gallery/deck.js';
import { SAMPLE_COUNT } from '../gallery/samples.js';
import { flightAt, moduleVisibility, planFlights, SHUFFLE_MS } from '../gallery/shuffle.js';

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

const DEPTHS = Array.from({ length: 30 }, (_, i) => i / 29);
const visible = (f) => f.cells.filter((th) => moduleVisibility(f.whole, th) > 0).length;

describe('vuelo de la mezcla', () => {
  it('empieza y termina en su sitio, entera y con su brillo', () => {
    for (const flight of planFlights(DEPTHS)) {
      const start = flightAt(flight, 0);
      const end = flightAt(flight, SHUFFLE_MS);
      expect(start).toMatchObject({ away: 0, whole: 1, shine: 1, swapped: false });
      expect(end).toMatchObject({ away: 0, whole: 1, shine: 1, swapped: true });
      expect(end.cells.every((th) => moduleVisibility(1, th) === 1)).toBe(true);
    }
  });

  it('cambia de muestra cuando no queda ningún módulo a la vista', () => {
    for (const flight of planFlights(DEPTHS)) {
      let before = null;
      for (let ms = 0; ms <= SHUFFLE_MS; ms += 4) {
        const now = flightAt(flight, ms);
        if (now.swapped && !before.swapped) {
          expect(visible(before)).toBe(0);
          expect(visible(now)).toBe(0);
        }
        before = now;
      }
    }
  });
});
