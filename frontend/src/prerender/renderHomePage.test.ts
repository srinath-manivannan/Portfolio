import { describe, expect, it } from 'vitest';
import { renderHomePage } from '@/prerender/renderHomePage';
import { FALLBACK_PROFILE, FALLBACK_PROJECTS } from '@/shared/api/fallbackData';
import { FIRST_SCREEN_END_ID } from '@/prerender/firstScreen';

// Runs in Node, like the build step does: with no browser around, the style engine collects
// the styles instead of writing them into a page.
describe('the home page drawn at build time', () => {
  const page = renderHomePage();
  const text = page.html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');

  it('has the one main heading and the text a visitor reads first', () => {
    expect(page.html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(text).toContain('I architect production AI systems that survive');
    expect(text).toContain(FALLBACK_PROFILE.name);
    expect(text).toContain(FALLBACK_PROFILE.location);
  });

  it('has an empty mark right after its first section, behind everything the first screen shows', () => {
    // The ready-made page tells the browser to draw nothing until this mark is in the page.
    const mark = page.html.indexOf(`id="${FIRST_SCREEN_END_ID}"`);
    expect(page.html.split(`id="${FIRST_SCREEN_END_ID}"`)).toHaveLength(2);
    expect(page.html).toMatch(new RegExp(`<span id="${FIRST_SCREEN_END_ID}" hidden=""></span>`));
    for (const before of ['<header', '<h1', 'id="role-picker-label"', 'shown as a 3D character', 'Wave Hi']) {
      const at = page.html.indexOf(before);
      expect(at, before).toBeGreaterThan(0);
      expect(at, before).toBeLessThan(mark);
    }
    // The numbers strip is the first thing after it.
    expect(page.html.indexOf('Search Median')).toBeGreaterThan(mark);
  });

  it('has the navigation, the footer and the featured projects as real links and text', () => {
    for (const href of ['/labs/search', '/systems', '/experience', '/metrics', '/security', '/contact']) {
      expect(page.html).toContain(`href="${href}"`);
    }
    expect(page.html).toContain('<footer');
    const shown = FALLBACK_PROJECTS.filter((project) => text.includes(project.title));
    expect(shown.length).toBeGreaterThanOrEqual(4);
    expect(text).toContain(FALLBACK_PROJECTS[0]?.title ?? 'missing');
  });

  it('shows the still picture of the hero, never a 3D canvas or the 3D button', () => {
    expect(page.html).toContain('/avatars/srinath-3d-poster.webp');
    expect(page.html).not.toMatch(/<canvas/i);
    expect(text).not.toContain('View in 3D');
  });

  it('shows every section, so the page is readable with scripts switched off', () => {
    expect(page.html).not.toContain('data-revealed="false"');
    expect((page.html.match(/data-revealed="true"/g) ?? []).length).toBeGreaterThan(5);
  });

  it('does not claim that the app is running: that mark is set in the browser only', () => {
    expect(page.html).not.toContain('data-app-ready');
  });

  it('carries no script, because the page security policy forbids inline scripts', () => {
    expect(page.html).not.toMatch(/<script/i);
    expect(page.styleTags).not.toMatch(/<script/i);
  });

  it('comes with the styles its markup uses, under the same key as in the browser', () => {
    expect(page.styleTags).toMatch(/^<style data-emotion="css-global /);
    expect(page.styleTags).toContain('<style data-emotion="css ');
    const usedClass = /class="[^"]*\b(css-[a-z0-9]+)\b/.exec(page.html)?.[1];
    expect(usedClass).toBeTruthy();
    expect(page.styleTags).toContain(`.${usedClass ?? ''}`);
  });

  it('draws the same page every time', () => {
    expect(renderHomePage().html).toBe(page.html);
  });

  it('holds the pose buttons already, so the hero has its final height before any script runs', () => {
    for (const label of ['Wave Hi', 'Coding', 'Architect', 'At ease', '360° Spin', 'Hear Me']) {
      expect(text).toContain(label);
    }
    // Nothing about the device is known at build time: no pose is marked, no button is switched off.
    const buttons = page.html.match(/<button\b[^>]*>/g) ?? [];
    expect(buttons.length).toBeGreaterThan(6);
    expect(buttons.filter((tag) => tag.includes('aria-pressed="true"'))).toEqual([]);
    expect(buttons.filter((tag) => /\sdisabled(=|\s|>)/.test(tag))).toEqual([]);
  });

  it('is not bloated', () => {
    // A loose bound on this development-mode output (class names are longer here than in
    // the real build). The size that travels is checked on the built file by the browser
    // tests: tests/e2e/prerender.spec.ts, "is small on the wire".
    expect(page.html.length).toBeLessThan(100_000);
    expect(page.styleTags.length).toBeLessThan(200_000);
  });
});
