// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { CLIENT_DRAWS_ATTR, shouldHydrate } from '@/prerender/shouldHydrate';

function root(markup: string): HTMLElement {
  const element = document.createElement('div');
  element.innerHTML = markup;
  return element;
}

/** Stand-in for <html>, with or without the mark the gate script sets. */
const page = (hiddenByGate: boolean) => ({ hasAttribute: (name: string) => hiddenByGate && name === CLIENT_DRAWS_ATTR });

describe('shouldHydrate', () => {
  const drawn = root('<main><h1>Home</h1></main>');

  it('attaches to the prerendered home page at its plain address', () => {
    expect(shouldHydrate(drawn, { pathname: '/', search: '' })).toBe(true);
  });

  it('draws from scratch when the gate has hidden the ready-made page (a role link)', () => {
    expect(shouldHydrate(drawn, { pathname: '/', search: '?role=fde' }, page(true))).toBe(false);
    expect(shouldHydrate(drawn, { pathname: '/', search: '' }, page(true))).toBe(false);
  });

  it('reuses the page for a role link if the gate did not run; the role is applied right after', () => {
    expect(shouldHydrate(drawn, { pathname: '/', search: '?role=fde' }, page(false))).toBe(true);
  });

  it('reads the mark from the real <html> element by default', () => {
    document.documentElement.setAttribute(CLIENT_DRAWS_ATTR, '');
    expect(shouldHydrate(drawn, { pathname: '/', search: '' })).toBe(false);
    document.documentElement.removeAttribute(CLIENT_DRAWS_ATTR);
    expect(shouldHydrate(drawn, { pathname: '/', search: '' })).toBe(true);
  });

  it('draws from scratch when the root is empty (every page except the home page)', () => {
    expect(shouldHydrate(root(''), { pathname: '/', search: '' })).toBe(false);
  });

  it('draws from scratch at any other address, even if home page markup was sent', () => {
    expect(shouldHydrate(drawn, { pathname: '/systems', search: '' })).toBe(false);
    expect(shouldHydrate(drawn, { pathname: '/index.html', search: '' })).toBe(false);
  });

  it('draws from scratch with the developer switch that changes the first render', () => {
    expect(shouldHydrate(drawn, { pathname: '/', search: '?studio' })).toBe(false);
    expect(shouldHydrate(drawn, { pathname: '/', search: '?role=frontend&studio=1' })).toBe(false);
  });
});
