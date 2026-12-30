import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/portfolio/Hero3DShowcase', () => ({
  Hero3DShowcase: () => <div data-testid="hero-stage" />,
}));

import { AppRoutes } from '@/App';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { renderWithProviders } from '@/test/render';

const PAGES: [string, RegExp, string][] = [
  ['/', /./, 'Srinath Manivannan — Full-Stack AI Engineer'],
  ['/labs/search', /Interactive Engineering Labs/, 'Multilingual search demo · Srinath Manivannan'],
  ['/systems', /Flagship Systems & GitHub Archive/, 'Systems and GitHub · Srinath Manivannan'],
  ['/experience', /Experience, Skills & Credentials/, 'Experience · Srinath Manivannan'],
  ['/metrics', /Every number on this site/, 'Metrics and methods · Srinath Manivannan'],
  ['/security', /What this site enforces/, 'Security checks · Srinath Manivannan'],
  ['/contact', /build production AI together/, 'Contact · Srinath Manivannan'],
];

beforeEach(() => {
  setBackendAvailable(false);
  document.head.querySelector('meta[name="robots"]')?.remove();
});

describe('Pages of the site', () => {
  it.each(PAGES)('%s opens with one main heading and its own tab title', async (route, heading, title) => {
    renderWithProviders(<AppRoutes />, { route });
    const main = await screen.findByRole('heading', { level: 1, name: heading });
    expect(main).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.title).toBe(title);
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('/labs opens the first demo', async () => {
    renderWithProviders(<AppRoutes />, { route: '/labs' });
    expect(await screen.findByRole('tab', { name: 'AI Search' })).toHaveAttribute('aria-selected', 'true');
    await waitFor(() => expect(document.title).toBe('Multilingual search demo · Srinath Manivannan'));
  });

  it('an unknown address shows "page not found" with ways back, not the home page', async () => {
    renderWithProviders(<AppRoutes />, { route: '/this/does-not-exist' });
    expect(await screen.findByRole('heading', { level: 1, name: 'This page does not exist' })).toBeInTheDocument();
    expect(screen.getByText('/this/does-not-exist')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Live demos' })).toHaveAttribute('href', '/labs/search');
    expect(document.title).toBe('Page not found · Srinath Manivannan');
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    expect(screen.queryByTestId('hero-stage')).not.toBeInTheDocument();
  });

  it('the owner area is kept out of search results and stays closed without a session', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/dashboard' });
    expect(await screen.findByText('Owner Studio Login')).toBeInTheDocument();
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    expect(screen.queryByRole('heading', { name: 'Portfolio Live Editor' })).not.toBeInTheDocument();
  });
});

describe('App', () => {
  it('starts by loading the portfolio data once and shows the home page', async () => {
    window.history.replaceState({}, '', '/');
    const { render: renderPlain } = await import('@testing-library/react');
    const { Provider } = await import('react-redux');
    const { makeStore } = await import('@/app/store');
    const { App } = await import('@/App');
    const store = makeStore();
    renderPlain(
      <Provider store={store}>
        <App />
      </Provider>,
    );
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(store.getState().portfolio.status).toBe('succeeded'));
    // No API in this test, so the site says it runs on its bundled data.
    expect(store.getState().portfolio.backendMode).toBe('in-browser');
    expect(store.getState().portfolio.posture).toBeNull();
    expect(screen.getByText('RUNS IN BROWSER')).toBeInTheDocument();
  });
});
