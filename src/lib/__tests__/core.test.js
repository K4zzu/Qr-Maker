import { describe, expect, it } from 'vitest';
import { alignPos, layoutOf, maskAt, moduleKind } from '../qr/core.js';
import { makeQR } from '../qr/generate.js';
import { scanUnits } from '../qr/scan.js';
import { DEFAULTS, sanitizeSettings } from '../settings.js';

describe('makeQR', () => {
  it('genera una matriz cuadrada con corrección H', () => {
    const qr = makeQR('https://example.com');
    expect(qr.n).toBe(29); // versión 3 con nivel H
    expect(qr.m).toHaveLength(qr.n * qr.n);
  });

  it('acepta texto con tildes y emoji (UTF-8)', () => {
    expect(makeQR('https://ejemplo.com/canción-🎵')).not.toBeNull();
  });

  it('devuelve null cuando el texto no cabe en un QR', () => {
    expect(makeQR('x'.repeat(4000))).toBeNull();
  });
});

describe('alignPos', () => {
  it('coincide con la tabla del estándar', () => {
    expect(alignPos(1)).toEqual([]);
    expect(alignPos(2)).toEqual([6, 18]);
    expect(alignPos(7)).toEqual([6, 22, 38]);
    expect(alignPos(32)).toEqual([6, 34, 60, 86, 112, 138]);
  });
});

describe('moduleKind', () => {
  const n = 29;
  const ap = alignPos(3);
  it('reconoce los patrones fijos', () => {
    expect(moduleKind(n, 0, 0, ap)).toBe('finder');
    expect(moduleKind(n, 0, n - 1, ap)).toBe('finder');
    expect(moduleKind(n, 22, 22, ap)).toBe('align');
    expect(moduleKind(n, 6, 12, ap)).toBe('timing');
    expect(moduleKind(n, 12, 12, ap)).toBe('data');
  });
});

describe('layoutOf', () => {
  it('suma márgenes según la figura', () => {
    expect(layoutOf('card', 29, '')).toEqual({ M: 2, top: 2, w: 33, h: 33 });
    expect(layoutOf('stamp', 29, 'hola').h).toBe(37);
    expect(layoutOf('polaroid', 29, '').h).toBe(38);
  });
});

describe('maskAt', () => {
  const base = { shape: 'ellipse', sx: 0, sy: 0, sw: 0.5, sh: 0.5, soft: 0 };
  it('marca el centro como sujeto y el borde como fondo', () => {
    expect(maskAt(base, 0.5, 0.5)).toBe(1);
    expect(maskAt(base, 0.02, 0.02)).toBe(0);
    expect(maskAt({ ...base, shape: 'off' }, 0.5, 0.5)).toBe(0);
  });
});

describe('sanitizeSettings', () => {
  it('descarta claves desconocidas, tipos erróneos y valores fuera de lista', () => {
    const s = sanitizeSettings({ zoom: '2', format: 'hexagon', scale: 3, evil: 1, text: 'hola' });
    expect(s.zoom).toBe(DEFAULTS.zoom);
    expect(s.format).toBe(DEFAULTS.format);
    expect(s.scale).toBe(DEFAULTS.scale);
    expect(s.text).toBe('hola');
    expect(s).not.toHaveProperty('evil');
  });
});

describe('scanUnits', () => {
  it('sin imagen prueba a 4 px en vez de 3 px', () => {
    expect(scanUnits(true)).toEqual([6, 3]);
    expect(scanUnits(false)).toEqual([6, 4]);
  });
});
