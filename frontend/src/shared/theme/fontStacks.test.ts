import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FONT_DISPLAY, FONT_SANS } from '@/shared/theme/fontStacks';

const src = path.resolve(import.meta.dirname, '../..');
const fontsCss = fs.readFileSync(path.join(src, 'fonts.css'), 'utf8');
const indexCss = fs.readFileSync(path.join(src, 'index.css'), 'utf8');

const names = (stack: string): string[] => stack.split(',').map((name) => name.trim().replace(/^["']|["']$/g, ''));

interface Face {
  family: string;
  weight: string;
  src: string;
  sizeAdjust: number;
  ascent: number;
}

const standIns: Face[] = [...fontsCss.matchAll(/@font-face\s*\{([^}]*)\}/g)]
  .map((found) => found[1] ?? '')
  .filter((body) => body.includes('size-adjust'))
  .map((body) => ({
    family: /font-family:\s*'([^']+)'/.exec(body)?.[1] ?? '',
    weight: /font-weight:\s*([^;]+);/.exec(body)?.[1] ?? '',
    src: /src:\s*([^;]+);/.exec(body)?.[1] ?? '',
    sizeAdjust: Number(/size-adjust:\s*([\d.]+)%/.exec(body)?.[1]),
    ascent: Number(/ascent-override:\s*([\d.]+)%/.exec(body)?.[1]),
  }));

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
  it('exist for both real fonts, for both device families, in a light and a bold face', () => {
    const have = standIns.map((face) => `${face.family} | ${face.weight}`).sort();
    expect(have).toEqual(
      ['Inter Fallback', 'Inter Fallback Roboto', 'Space Grotesk Fallback', 'Space Grotesk Fallback Roboto']
        .flatMap((family) => [`${family} | 100 549`, `${family} | 550 900`])
        .sort(),
    );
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

  it('are enlarged, never shrunk, and by a believable amount (the real fonts are 1 to 11 percent wider)', () => {
    for (const face of standIns) {
      expect(face.sizeAdjust, `${face.family} ${face.weight}`).toBeGreaterThan(100.5);
      expect(face.sizeAdjust, `${face.family} ${face.weight}`).toBeLessThan(112);
      expect(face.ascent).toBeGreaterThan(80);
      expect(face.ascent).toBeLessThan(100);
    }
  });

  it('the real fonts are still swapped in when they arrive', () => {
    const real = [...fontsCss.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((found) => found[1] ?? '').filter((body) => body.includes('url('));
    expect(real.length).toBeGreaterThanOrEqual(6);
    for (const body of real) expect(body).toContain('font-display: swap');
  });
});
