import { describe, expect, it } from 'vitest';
import { cameraError, squareCrop } from '../camera.js';

describe('cámara', () => {
  it('recorta el cuadrado del centro, en horizontal y en vertical', () => {
    expect(squareCrop(1280, 720)).toEqual({ sx: 280, sy: 0, side: 720, out: 720 });
    expect(squareCrop(1080, 1920)).toEqual({ sx: 0, sy: 420, side: 1080, out: 1000 });
  });

  it('explica cada error, también los desconocidos', () => {
    expect(cameraError({ name: 'NotAllowedError' })).toMatch(/permiso/);
    expect(cameraError({ name: 'NotFoundError' })).toMatch(/ninguna cámara/);
    expect(cameraError(undefined)).toMatch(/No se pudo/);
  });
});
