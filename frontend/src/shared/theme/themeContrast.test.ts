import { describe, expect, it } from 'vitest';
import { contrastRatio, relativeLuminance } from '@/shared/theme/contrast';
import { buildAppTheme, PRIMARY_BUTTON, SURFACES, type ColorMode } from '@/shared/theme/theme';

/** WCAG 2 AA for normal-size text. */
const AA = 4.5;
const MODES: ColorMode[] = ['light', 'dark'];

describe('contrast maths', () => {
  it('black on white is 21:1 and a colour on itself is 1:1', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#047857', '#047857')).toBe(1);
  });

  it('matches the published luminance of pure red, green and blue', () => {
    expect(relativeLuminance('#FF0000')).toBeCloseTo(0.2126, 4);
    expect(relativeLuminance('#00FF00')).toBeCloseTo(0.7152, 4);
    expect(relativeLuminance('#0000FF')).toBeCloseTo(0.0722, 4);
  });

  it('gives the same ratio whichever colour comes first', () => {
    expect(contrastRatio('#475569', '#FFFFFF')).toBeCloseTo(contrastRatio('#FFFFFF', '#475569'), 10);
  });

  it('refuses a value that is not a #RRGGBB colour', () => {
    expect(() => relativeLuminance('rgb(0,0,0)')).toThrow(/not a #RRGGBB colour/);
  });
});

describe.each(MODES)('theme colours, %s mode: every text colour is at least 4.5:1 on its background', (mode) => {
  const theme = buildAppTheme(mode);
  const { page, card } = SURFACES[mode];

  it.each([
    ['main text', theme.palette.text.primary],
    ['secondary text', theme.palette.text.secondary],
    ['green (primary) text and links', theme.palette.primary.main],
    ['indigo (secondary) text', theme.palette.secondary.main],
    ['warning text', theme.palette.warning.main],
    ['error text', theme.palette.error.main],
    ['success text', theme.palette.success.main],
  ])('%s on the page and on a card', (_name, colour) => {
    expect(contrastRatio(colour, page)).toBeGreaterThanOrEqual(AA);
    expect(contrastRatio(colour, card)).toBeGreaterThanOrEqual(AA);
  });

  it('the label of the main button on both ends of its gradient, at rest and on hover', () => {
    const { rest, hover, label } = PRIMARY_BUTTON[mode];
    for (const stop of [...rest, ...hover]) {
      expect(contrastRatio(label, stop)).toBeGreaterThanOrEqual(AA);
    }
    expect(theme.palette.primary.contrastText).toBe(label);
  });

  it.each(['primary', 'secondary', 'warning', 'error', 'success'] as const)(
    'the label of a filled %s chip or button',
    (name) => {
      const { main, contrastText } = theme.palette[name];
      // The library writes a computed label colour as rgba(0, 0, 0, 0.87) or #fff.
      const label = contrastText.startsWith('rgba(0, 0, 0') ? '#212121' : contrastText === '#fff' ? '#FFFFFF' : contrastText;
      expect(contrastRatio(label, main)).toBeGreaterThanOrEqual(AA);
    },
  );
});

describe('theme surfaces', () => {
  it('the named surfaces are the colours the theme really uses for the page', () => {
    for (const mode of MODES) {
      expect(buildAppTheme(mode).palette.background.default).toBe(SURFACES[mode].page);
    }
    expect(buildAppTheme('dark').palette.background.paper).toBe(SURFACES.dark.card);
  });
});
