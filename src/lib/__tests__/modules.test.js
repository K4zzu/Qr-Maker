import { describe, expect, it } from 'vitest';
import { modulesClip } from '../modules.js';

describe('modulesClip', () => {
  it('oculta todo cuando no hay celdas visibles', () => {
    expect(modulesClip(3, 3, 10, () => false)).toBe('inset(100%)');
  });

  it('une las celdas seguidas de una fila y separa los huecos', () => {
    expect(modulesClip(3, 1, 10, () => true)).toBe('path("M0 0H30.5V10.5H0Z")');
    expect(modulesClip(3, 1, 10, (c) => c !== 1)).toBe('path("M0 0H10.5V10.5H0ZM20 0H30.5V10.5H20Z")');
  });
});
