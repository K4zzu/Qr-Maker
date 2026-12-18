import { describe, expect, it } from 'vitest';
import { createField, pointField, stepField, warp, waveField } from '../gallery/trails.js';

const at = (f, x, y) => warp(f, x, y, {});

describe('fondo interactivo', () => {
  it('sin puntero ni ondas no mueve nada', () => {
    expect(at(createField(), 40, 50)).toMatchObject({ x: 40, y: 50, near: 0 });
  });

  it('las líneas se abren alrededor del puntero y lejos no cambian', () => {
    const f = createField();
    pointField(f, 100, 100);
    for (let i = 0; i < 120; i++) stepField(f, 16);
    expect(at(f, 140, 100).x).toBeGreaterThan(150);
    expect(at(f, 60, 100).x).toBeLessThan(50);
    expect(at(f, 900, 100).x).toBeCloseTo(900);
  });

  it('la onda empuja hacia afuera al pasar y después desaparece', () => {
    const f = createField();
    waveField(f, 0, 0);
    for (let i = 0; i < 25; i++) stepField(f, 16); // 400 ms: la onda va por los 184 px
    expect(at(f, 184, 0).x).toBeGreaterThan(195);
    for (let i = 0; i < 120; i++) stepField(f, 16);
    expect(f.waves).toHaveLength(0);
  });
});
