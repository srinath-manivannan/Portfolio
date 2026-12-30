import { describe, expect, it } from 'vitest';
import { readBuildCommit, repoFileUrl } from './buildInfo';

describe('build info', () => {
  it('accepts only a commit hash', () => {
    expect(readBuildCommit('79c0ab3')).toBe('79c0ab3');
    expect(readBuildCommit('79c0ab3f0a1b2c3d4e5f60718293a4b5c6d7e8f9')).toBe(
      '79c0ab3f0a1b2c3d4e5f60718293a4b5c6d7e8f9',
    );
    for (const bad of [undefined, '', 'main', 'abc', '../../x', 'ZZZZZZZ', 42]) {
      expect(readBuildCommit(bad)).toBeNull();
    }
  });

  it('links to the exact commit when known, else to the main branch', () => {
    expect(repoFileUrl('vercel.json', '79c0ab3')).toBe(
      'https://github.com/srinath-manivannan/Portfolio/blob/79c0ab3/vercel.json',
    );
    expect(repoFileUrl('vercel.json', null)).toBe(
      'https://github.com/srinath-manivannan/Portfolio/blob/main/vercel.json',
    );
  });
});
