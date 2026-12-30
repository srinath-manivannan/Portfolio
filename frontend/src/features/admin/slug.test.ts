import { describe, expect, it } from 'vitest';
import { toSlug } from './slug';

describe('toSlug', () => {
  it.each([
    ['Voice Agent v2!', 'voice-agent-v2'],
    ['  uddlo-tms  ', 'uddlo-tms'],
    ['a__b  c', 'a-b-c'],
    ['---', ''],
    ['', ''],
    ['தமிழ் search', 'search'],
  ])('%j -> %j', (typed, slug) => {
    expect(toSlug(typed)).toBe(slug);
  });
});
