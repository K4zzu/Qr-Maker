import { describe, expect, it } from 'vitest';
import { splitTyped } from '../typing.js';

describe('splitTyped', () => {
  it('escribe los textos en orden, uno detrás de otro', () => {
    expect(splitTyped([5, 10, 3], 0)).toEqual([0, 0, 0]);
    expect(splitTyped([5, 10, 3], 8)).toEqual([5, 3, 0]);
    expect(splitTyped([5, 10, 3], 99)).toEqual([5, 10, 3]);
  });
});
