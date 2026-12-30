import { describe, expect, it } from 'vitest';
import { isNavItemActive, NAV_ITEMS } from '@/shared/components/navItems';

describe('navigation items', () => {
  it('lists the seven main pages, each with its own address', () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      'Overview',
      'AI Labs',
      'Systems',
      'Experience',
      'Metrics',
      'Security',
      'Contact',
    ]);
    expect(new Set(NAV_ITEMS.map((item) => item.to)).size).toBe(NAV_ITEMS.length);
  });

  it('marks Overview only on the home page itself', () => {
    expect(isNavItemActive('/', '/')).toBe(true);
    expect(isNavItemActive('/', '/metrics')).toBe(false);
  });

  it('marks AI Labs on every demo page', () => {
    for (const page of ['/labs/search', '/labs/rag', '/labs/voice', '/labs/warehouse', '/labs/extract']) {
      expect(isNavItemActive('/labs/search', page)).toBe(true);
    }
    expect(isNavItemActive('/labs/search', '/systems')).toBe(false);
  });

  it('marks exactly one item on each main page', () => {
    for (const page of NAV_ITEMS) {
      const active = NAV_ITEMS.filter((item) => isNavItemActive(item.to, page.to));
      expect(active.map((item) => item.label)).toEqual([page.label]);
    }
  });

  it('marks nothing on a page outside the navigation', () => {
    expect(NAV_ITEMS.some((item) => isNavItemActive(item.to, '/admin/login'))).toBe(false);
  });
});
