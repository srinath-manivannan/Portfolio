import { describe, expect, it } from 'vitest';
import { splitCommas, splitLines } from '@/features/admin/dashboard/ownerActions';

describe('splitLines', () => {
  it('gives one entry per line, trimmed, with empty lines dropped', () => {
    expect(splitLines('  first point \n\n second point\n   \nthird')).toEqual(['first point', 'second point', 'third']);
  });

  it('gives nothing for an empty box', () => {
    expect(splitLines('')).toEqual([]);
    expect(splitLines(' \n ')).toEqual([]);
  });

  it('keeps a comma inside a line', () => {
    expect(splitLines('Cut cost, kept speed')).toEqual(['Cut cost, kept speed']);
  });
});

describe('splitCommas', () => {
  it('gives one entry per value, trimmed, with empty ones dropped', () => {
    expect(splitCommas('React,  FastAPI ,, Three.js,')).toEqual(['React', 'FastAPI', 'Three.js']);
  });

  it('gives nothing for an empty box', () => {
    expect(splitCommas('')).toEqual([]);
    expect(splitCommas(' , ,')).toEqual([]);
  });
});
