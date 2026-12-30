import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FONT_DISPLAY, FONT_SANS } from '@/shared/theme/fontStacks';

const src = path.resolve(import.meta.dirname, '../..');
const fontsCss = fs.readFileSync(path.join(src, 'fonts.css'), 'utf8');
const indexCss = fs.readFileSync(path.join(src, 'index.css'), 'utf8');

const names = (stack: string): string[] => stack.split(',').map((name) => name.trim().replace(/^["']|["']$/g, ''));

type Kind = 'rest' | 'capitals' | 'digits' | 'space';

interface Face {
  family: string;
  weight: string;
  src: string;
  /** Which characters the rule draws: its unicode-range, or 'rest' when it has none. */
  kind: Kind;
  sizeAdjust: number;
  ascent: number;
  descent: number;
}

const KIND_OF_RANGE: Record<string, Kind> = { 'U+41-5A': 'capitals', 'U+30-39': 'digits', 'U+20, U+A0': 'space' };

const standIns: Face[] = [...fontsCss.matchAll(/@font-face\s*\{([^}]*)\}/g)]
  .map((found) => found[1] ?? '')
  .filter((body) => body.includes('size-adjust'))
  .map((body) => {
    const range = /unicode-range:\s*([^;]+);/.exec(body)?.[1]?.trim();
    const kind = range === undefined ? 'rest' : KIND_OF_RANGE[range];
    if (kind === undefined) throw new Error(`a stand-in rule has a unicode-range this test does not know: ${range}`);
    return {
      family: /font-family:\s*'([^']+)'/.exec(body)?.[1] ?? '',
      weight: /font-weight:\s*([^;]+);/.exec(body)?.[1] ?? '',
      src: /src:\s*([^;]+);/.exec(body)?.[1] ?? '',
      kind,
      sizeAdjust: Number(/size-adjust:\s*([\d.]+)%/.exec(body)?.[1]),
      ascent: Number(/ascent-override:\s*([\d.]+)%/.exec(body)?.[1]),
      descent: Number(/descent-override:\s*([\d.]+)%/.exec(body)?.[1]),
    };
  });

const FAMILIES = ['Inter Fallback', 'Inter Fallback Roboto', 'Space Grotesk Fallback', 'Space Grotesk Fallback Roboto'];
const BANDS = ['100 549', '550 900'];
const KINDS: Kind[] = ['rest', 'capitals', 'digits', 'space'];

describe('the font lists', () => {
  it('name the real font first, then its stand-ins, then the system font', () => {
    expect(names(FONT_SANS)).toEqual(['Inter Variable', 'Inter', 'Inter Fallback Roboto', 'Inter Fallback', 'system-ui', '-apple-system', 'sans-serif']);
    expect(names(FONT_DISPLAY)).toEqual([
      'Space Grotesk Variable',
      'Space Grotesk',
      'Space Grotesk Fallback Roboto',
      'Space Grotesk Fallback',
      'system-ui',
      'sans-serif',
    ]);
  });

  it('are the same in the stylesheet as in the theme', () => {
    const variable = (name: string): string[] => names(new RegExp(`--${name}:\\s*([^;]+);`).exec(indexCss)?.[1] ?? '');
    expect(variable('font-sans')).toEqual(names(FONT_SANS));
    expect(variable('font-display')).toEqual(names(FONT_DISPLAY));
  });

  it('try Roboto before Arial: on Android "Arial" is another name for Roboto and would get the wrong size', () => {
    for (const stack of [FONT_SANS, FONT_DISPLAY]) {
      const list = names(stack);
      const roboto = list.findIndex((name) => name.endsWith('Fallback Roboto'));
      const arial = list.findIndex((name) => name.endsWith('Fallback'));
      expect(roboto).toBeGreaterThan(0);
      expect(roboto).toBeLessThan(arial);
    }
  });
});

describe('the stand-in fonts', () => {
  it('exist for both real fonts, for both device families, in a light and a bold face, for each kind of character', () => {
    const have = standIns.map((face) => `${face.family} | ${face.weight} | ${face.kind}`).sort();
    const want = FAMILIES.flatMap((family) => BANDS.flatMap((band) => KINDS.map((kind) => `${family} | ${band} | ${kind}`))).sort();
    expect(have).toEqual(want);
  });

  it('the rule for "the rest" comes first: where two rules cover a character the later one wins', () => {
    for (const family of FAMILIES) {
      for (const band of BANDS) {
        const order = standIns.filter((face) => face.family === family && face.weight === band).map((face) => face.kind);
        expect(order[0], `${family} ${band}`).toBe('rest');
      }
    }
  });

  it('use only fonts that are already on the device: nothing is downloaded for them', () => {
    for (const face of standIns) {
      expect(face.src, face.family).not.toContain('url(');
      expect(face.src, face.family).toMatch(/^local\(/);
    }
    const roboto = standIns.filter((face) => face.family.endsWith('Roboto'));
    const arial = standIns.filter((face) => !face.family.endsWith('Roboto'));
    for (const face of roboto) expect(face.src).toContain("local('Roboto");
    for (const face of arial) {
      expect(face.src).toContain("local('Arial");
      // Linux has no Arial; Liberation Sans has the same widths.
      expect(face.src).toContain("local('Liberation Sans");
    }
  });

  it('the bold faces point at the bold font of the device, not at the regular one made thicker', () => {
    for (const face of standIns.filter((candidate) => candidate.weight === '550 900')) {
      expect(face.src, face.family).toMatch(/Bold/);
    }
    for (const face of standIns.filter((candidate) => candidate.weight === '100 549')) {
      expect(face.src, face.family).not.toMatch(/Bold/);
    }
  });

  it('each kind of character is resized by its own, believable amount', () => {
    // Measured from the font files: against Arial and Roboto the real fonts set small letters
    // 3 to 13 percent wider, capitals up to 8 percent narrower or 7 wider, digits 5 to 12
    // percent wider and the space 11 percent narrower to 13 wider.
    const believable: Record<Kind, [number, number]> = { rest: [102, 114], capitals: [91, 108], digits: [103, 113], space: [88, 114] };
    for (const face of standIns) {
      const [low, high] = believable[face.kind];
      expect(face.sizeAdjust, `${face.family} ${face.weight} ${face.kind}`).toBeGreaterThan(low);
      expect(face.sizeAdjust, `${face.family} ${face.weight} ${face.kind}`).toBeLessThan(high);
    }
  });

  it('one factor for all characters would be wrong: capitals and small letters differ by more than 3 percent in every face', () => {
    for (const family of FAMILIES.filter((name) => !name.endsWith('Roboto'))) {
      for (const band of BANDS) {
        const of = (kind: Kind): number => standIns.find((face) => face.family === family && face.weight === band && face.kind === kind)?.sizeAdjust ?? 0;
        expect(of('rest') - of('capitals'), `${family} ${band}`).toBeGreaterThan(3);
      }
    }
  });

  it('every rule of a font puts the text at the same height in its line, whichever rule draws a character', () => {
    // ascent-override is a share of the resized font, so ascent x factor must come out the same.
    for (const real of ['Inter', 'Space Grotesk']) {
      const faces = standIns.filter((face) => face.family.startsWith(real));
      const heights = faces.map((face) => (face.ascent * face.sizeAdjust) / 100);
      const depths = faces.map((face) => (face.descent * face.sizeAdjust) / 100);
      expect(Math.max(...heights) - Math.min(...heights), `${real} ascent`).toBeLessThan(0.05);
      expect(Math.max(...depths) - Math.min(...depths), `${real} descent`).toBeLessThan(0.05);
      expect(heights[0]).toBeGreaterThan(90);
      expect(heights[0]).toBeLessThan(105);
    }
  });

  it('text is drawn at once in the stand-in, and the real fonts are swapped in when they arrive', () => {
    const real = [...fontsCss.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((found) => found[1] ?? '').filter((body) => body.includes('url('));
    expect(real.length).toBeGreaterThanOrEqual(6);
    for (const body of real) expect(body).toContain('font-display: swap');
  });
});
