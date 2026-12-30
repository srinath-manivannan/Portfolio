/**
 * Runs before every component test file: extra matchers, and stand-ins for the few browser
 * features the simulated page (jsdom) does not have.
 *
 * This file imports no application code on purpose, so a test that replaces a module with
 * `vi.mock` never ends up with two copies of it.
 */
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { mediaMatches, resetViewport } from './viewport';

beforeEach(() => {
  resetViewport();
  // Component tests never reach the network. A test that needs a reply supplies its own fetch.
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('The network is off in component tests.'))),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  writable: true,
  value: (query: string): MediaQueryList => ({
    matches: mediaMatches(query),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  }),
});

class QuietObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): [] {
    return [];
  }
}

// The simulated page has no drawing surface. Code that asks for one gets "none", the same
// answer a browser without WebGL or canvas support gives.
Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, writable: true, value: () => null });
Object.defineProperty(window, 'ResizeObserver', { configurable: true, writable: true, value: QuietObserver });
Object.defineProperty(window, 'IntersectionObserver', { configurable: true, writable: true, value: QuietObserver });
Object.defineProperty(window, 'scrollTo', { configurable: true, writable: true, value: vi.fn() });
Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, writable: true, value: vi.fn() });
