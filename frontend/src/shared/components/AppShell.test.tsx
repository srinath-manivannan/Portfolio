import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { makeStore } from '@/app/store';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { FALLBACK_PROFILE } from '@/shared/api/fallbackData';
import { renderWithProviders } from '@/test/render';
import { AppShell } from './AppShell';

const NAV = ['Overview', 'AI Labs', 'Systems', 'Experience', 'Metrics', 'Security', 'Contact'];

const withBackend = (backendMode: 'live' | 'in-browser' | 'checking') => ({
  portfolio: { ...makeStore().getState().portfolio, backendMode },
});

beforeEach(() => {
  setBackendAvailable(false);
});

/**
 * The laptop navigation bar. The simulated page does not apply screen-width style rules, so
 * the bar counts as hidden there; which bar shows at which width is checked in the browser tests.
 */
const desktopNav = (): HTMLElement => {
  const nav = document.querySelector<HTMLElement>('nav[aria-label="Primary navigation"]');
  if (!nav) throw new Error('the primary navigation bar is missing');
  return nav;
};

describe('Site shell: navigation', () => {
  it('has the seven main links and marks the current page', () => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>, { route: '/security' });
    const nav = desktopNav();
    const links = within(nav).getAllByRole('link', { hidden: true });
    expect(links.map((link) => link.textContent)).toEqual(NAV);
    expect(links.find((link) => link.textContent === 'Security')).toHaveAttribute('aria-current', 'page');
    expect(links.find((link) => link.textContent === 'Overview')).not.toHaveAttribute('aria-current');
  });

  it('keeps "AI Labs" marked on every demo page', () => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>, { route: '/labs/voice' });
    const labs = within(desktopNav())
      .getAllByRole('link', { hidden: true })
      .find((link) => link.textContent === 'AI Labs');
    expect(labs).toHaveAttribute('aria-current', 'page');
  });

  it.each([
    ['/', 'Srinath Manivannan — Full-Stack AI Engineer'],
    ['/metrics', 'Metrics and methods · Srinath Manivannan'],
    ['/security', 'Security checks · Srinath Manivannan'],
    ['/labs/rag', 'RAG and failover demo · Srinath Manivannan'],
  ])('names the browser tab for %s', (route, title) => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>, { route });
    expect(document.title).toBe(title);
  });

  it('lets keyboard users skip straight to the page content', () => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>);
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content');
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(within(main).getByText('page body')).toBeInTheDocument();
  });

  it('opens the phone menu, and a link in it closes the menu again', async () => {
    const { user } = renderWithProviders(<AppShell><p>page body</p></AppShell>);
    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const close = await screen.findByRole('button', { name: 'Close navigation menu' });
    const drawer = close.closest('.MuiDrawer-paper') as HTMLElement;
    expect(within(drawer).getAllByRole('link').map((link) => link.textContent)).toEqual(NAV);

    await user.click(within(drawer).getByRole('link', { name: 'Contact' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Close navigation menu' })).not.toBeInTheDocument());
  });

  it('the phone menu is a named dialog with a navigation landmark, and marks the current page', async () => {
    const { user } = renderWithProviders(<AppShell><p>page body</p></AppShell>, { route: '/metrics' });
    const opener = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(opener).toHaveAttribute('aria-expanded', 'false');
    expect(opener).toHaveAttribute('aria-haspopup', 'dialog');

    await user.click(opener);
    const menu = await screen.findByRole('dialog', { name: 'Navigation menu' });
    expect(menu).toHaveAttribute('aria-modal', 'true');
    expect(opener).toHaveAttribute('aria-expanded', 'true');
    const nav = within(menu).getByRole('navigation', { name: 'Primary navigation' });
    expect(within(nav).getByRole('link', { name: 'Metrics' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Navigation menu' })).not.toBeInTheDocument());
  });
});

describe('Site shell: controls', () => {
  it('switches between light and dark and renames the button', async () => {
    const { user, store } = renderWithProviders(<AppShell><p>page body</p></AppShell>);
    expect(store.getState().ui.colorMode).toBe('light');
    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(store.getState().ui.colorMode).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument();
  });

  it('opens the search dialog from the button and from Ctrl+K', async () => {
    const { user, store } = renderWithProviders(<AppShell><p>page body</p></AppShell>);
    await user.click(screen.getByRole('button', { name: /search/i }));
    expect(store.getState().ui.commandOpen).toBe(true);
    expect(await screen.findByRole('dialog', { name: 'Search this site' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(store.getState().ui.commandOpen).toBe(false));
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(store.getState().ui.commandOpen).toBe(true);
  });

  it.each([
    ['live', 'FASTAPI LIVE'],
    ['in-browser', 'RUNS IN BROWSER'],
    ['checking', 'CHECKING API'],
  ] as const)('shows the API state "%s" as %s', (mode, label) => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>, { preloadedState: withBackend(mode) });
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('says in words where the demo answers come from when the server is not reached', () => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>, { preloadedState: withBackend('in-browser') });
    const chip = document.querySelector<HTMLElement>('[role="status"]');
    expect(chip?.getAttribute('aria-label')).toBe(
      'RUNS IN BROWSER. The FastAPI server was not reached. The demos run on a copy of the same engine in your browser.',
    );
  });

  it('calls the search button a site search, not an AI search', () => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>);
    const button = screen.getByRole('button', { name: /Open the site search/ });
    expect(button.textContent).toContain('Search site');
    expect(button.textContent).not.toMatch(/Search AI/);
  });
});

describe('Site shell: footer', () => {
  it('links to the real profiles and the resume, and makes no rule-count claim', () => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>);
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', FALLBACK_PROFILE.githubUrl);
    expect(within(footer).getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', FALLBACK_PROFILE.linkedinUrl);
    expect(within(footer).getByRole('link', { name: /Resume/ })).toHaveAttribute(
      'href',
      '/Srinath-Manivannan-Resume.pdf',
    );
    expect(within(footer).getByRole('link', { name: 'Owner Login' })).toHaveAttribute('href', '/admin/login');
    for (const link of within(footer).getAllByRole('link')) {
      if (link.getAttribute('target') === '_blank') expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
    expect(footer.textContent).not.toMatch(/217|compliant/i);
  });

  it('groups its five links in a navigation landmark of its own', () => {
    renderWithProviders(<AppShell><p>page body</p></AppShell>);
    const nav = within(screen.getByRole('contentinfo')).getByRole('navigation', { name: 'Footer' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'GitHub',
      'LinkedIn',
      'Uddlo TMS',
      'Resume (PDF)',
      'Owner Login',
    ]);
  });
});
