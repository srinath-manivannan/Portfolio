import { describe, expect, it } from 'vitest';
import { titleForPath } from '@/shared/seo/routeTitles';

describe('titleForPath', () => {
  it('names each public page', () => {
    expect(titleForPath('/')).toBe('Srinath Manivannan — Full-Stack AI Engineer');
    expect(titleForPath('/labs/voice')).toMatch(/^Voice agent demo/);
    expect(titleForPath('/metrics')).toMatch(/^Metrics and methods/);
    expect(titleForPath('/contact')).toMatch(/^Contact/);
  });

  it('falls back to the home title for unknown paths', () => {
    expect(titleForPath('/nope')).toBe('Srinath Manivannan — Full-Stack AI Engineer');
  });
});
