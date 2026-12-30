/** The main pages, in the order the navigation shows them. */
export const NAV_ITEMS = [
  { label: 'Overview', to: '/' },
  { label: 'AI Labs', to: '/labs/search' },
  { label: 'Systems', to: '/systems' },
  { label: 'Experience', to: '/experience' },
  { label: 'Metrics', to: '/metrics' },
  { label: 'Security', to: '/security' },
  { label: 'Contact', to: '/contact' },
] as const;

/** True when the page at `pathname` belongs to the navigation item that links to `to`. */
export function isNavItemActive(to: string, pathname: string): boolean {
  if (to === '/') return pathname === '/';
  if (to.startsWith('/labs')) return pathname.startsWith('/labs');
  return pathname.startsWith(to);
}
