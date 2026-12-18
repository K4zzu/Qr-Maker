import { describe, expect, it } from 'vitest';
import { angleDiff, tiltFromOrientation, tiltToPointer } from '../motion.js';

describe('inclinación del móvil', () => {
  it('inclinar a la derecha da roll positivo', () => {
    const t = tiltFromOrientation(0, 20);
    expect(t.roll).toBeCloseTo(20);
    expect(t.pitch).toBeCloseTo(0);
  });

  it('no salta al cruzar la vertical, donde gamma cambia de signo', () => {
    // la misma postura casi vertical, descrita a ambos lados del salto
    const a = tiltFromOrientation(89, 80);
    const b = tiltFromOrientation(91, -80);
    expect(Math.abs(a.roll - b.roll)).toBeLessThan(3);
    expect(Math.abs(angleDiff(a.pitch, b.pitch))).toBeLessThan(3);
  });

  it('apaisado con el lado derecho arriba se ve como vertical', () => {
    const t = tiltFromOrientation(0, -60, 90);
    expect(t.pitch).toBeCloseTo(60);
    expect(t.roll).toBeCloseTo(0);
  });

  it('se mide desde el reposo y se limita a -1..1', () => {
    const rest = { roll: 5, pitch: 60 };
    expect(tiltToPointer(rest, rest)).toEqual({ mx: 0, my: 0 });
    expect(tiltToPointer({ roll: 15, pitch: -60 }, rest)).toEqual({ mx: 0.5, my: -1 });
  });
});
