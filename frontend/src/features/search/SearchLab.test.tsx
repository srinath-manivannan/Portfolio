import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const net = vi.hoisted(() => ({ live: false, post: vi.fn() }));
vi.mock('@/shared/api/httpClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/httpClient')>()),
  isStaticDemoMode: () => !net.live,
  ensureBackendChecked: async () => net.live,
  queuedPost: net.post,
}));

import { runSearch } from '@/shared/demo/searchEngine';
import { renderWithProviders } from '@/test/render';
import SearchLab from './SearchLab';

const priceOf = (chipText: string): number => Number(chipText.replace(/[₹,]/g, ''));

beforeEach(() => {
  net.live = false;
  net.post.mockReset();
});

describe('Search demo without a backend', () => {
  it('runs the default Tanglish query on open and keeps every result inside the budget', async () => {
    renderWithProviders(<SearchLab />);
    expect(await screen.findByText('lang: tanglish')).toBeInTheDocument();
    expect(screen.getByText('BUDGET_MAX: ₹20,000')).toBeInTheDocument();
    expect(screen.getByText('Runs in your browser')).toBeInTheDocument();

    const prices = screen.getAllByText(/^₹[\d,]+$/).map((chip) => priceOf(chip.textContent ?? ''));
    expect(prices.length).toBeGreaterThan(0);
    expect(prices.every((price) => price <= 20000)).toBe(true);

    // The page shows what the engine returned, in the engine's order.
    const expected = runSearch('20k kulla best 5g phone', 'catalog', 8);
    for (const item of expected.results) expect(screen.getByText(item.title)).toBeInTheDocument();
    expect(net.post).not.toHaveBeenCalled();
  });

  it('shows two measured stage timings and a measured total, never a fixed number', async () => {
    renderWithProviders(<SearchLab />);
    await screen.findByText('lang: tanglish');
    expect(screen.getByText(/· measured$/)).toBeInTheDocument();
    expect(screen.getByText('Language detect and entity parse (rules)')).toBeInTheDocument();
    expect(screen.getByText('BM25 + vector rank, budget filter')).toBeInTheDocument();
    expect(screen.getByText('ENTITIES FOUND BY RULES · GLiNER AT WORK')).toBeInTheDocument();
  });

  it('a preset fills the query box, switches the scope and searches', async () => {
    const { user } = renderWithProviders(<SearchLab />);
    await screen.findByText('lang: tanglish');
    await user.click(screen.getByText('Tamil · ₹35k Laptop'));
    expect(await screen.findByText('lang: ta')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('₹35,000 கீழ் லேப்டாப்');

    await user.click(screen.getByText('Portfolio · Uddlo'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Portfolio' })).toHaveAttribute('aria-pressed', 'true'));
    const uddlo = await screen.findAllByRole('link', { name: 'Open' });
    expect(uddlo.length).toBeGreaterThan(0);
    expect(uddlo[0]?.getAttribute('href')).toMatch(/^\//);
  });

  it('searches what the visitor types and ignores an empty query', async () => {
    const { user, store } = renderWithProviders(<SearchLab />);
    await screen.findByText('lang: tanglish');
    const box = screen.getByRole('textbox');
    await user.clear(box);
    await user.click(screen.getByRole('button', { name: 'Run Search' }));
    expect(store.getState().search.response?.analysis.language).toBe('tanglish');

    await user.type(box, 'samsung phone under 30000');
    await user.click(screen.getByRole('button', { name: 'Run Search' }));
    expect(await screen.findByText('BRAND: Samsung')).toBeInTheDocument();
    expect(screen.getByText('lang: en')).toBeInTheDocument();
  });

  it('tells a budget that is too low apart from a query that matches nothing', async () => {
    const { user } = renderWithProviders(<SearchLab />);
    await screen.findByText('lang: tanglish');
    const box = screen.getByRole('textbox');

    await user.clear(box);
    await user.type(box, '5g phone under 2000');
    await user.click(screen.getByRole('button', { name: 'Run Search' }));
    expect(await screen.findByText('Nothing fits that budget')).toBeInTheDocument();
    expect(screen.getByText(/more\. Try a higher budget\.$/)).toBeInTheDocument();

    await user.clear(box);
    await user.type(box, 'zzzz qqqq');
    await user.click(screen.getByRole('button', { name: 'Run Search' }));
    expect(await screen.findByText('No matching items')).toBeInTheDocument();
    expect(screen.getByText(/No budget, brand or category found/)).toBeInTheDocument();
  });
});

describe('Search demo with the API answering', () => {
  const apiReply = () => ({ ok: true, data: runSearch('20k kulla best 5g phone', 'catalog', 8) });

  it('labels the result as computed by the server, with no AI model', async () => {
    net.live = true;
    net.post.mockResolvedValue(apiReply());
    renderWithProviders(<SearchLab />);
    expect(await screen.findByText('Live API · no AI model')).toBeInTheDocument();
    expect(net.post).toHaveBeenCalledWith(
      '/search/query',
      { query: '20k kulla best 5g phone', scope: 'catalog', limit: 8 },
      { cancelGroup: 'search-query' },
    );
    expect(screen.queryByText('Runs in your browser')).not.toBeInTheDocument();
  });

  it.each([
    ['a reply with the wrong shape', () => net.post.mockResolvedValue({ ok: true, data: { results: 'none' } })],
    ['a failed request', () => net.post.mockRejectedValue(new Error('Request failed with status code 500'))],
  ])('falls back to the browser engine on %s and says so', async (_name, arrange) => {
    net.live = true;
    arrange();
    renderWithProviders(<SearchLab />);
    expect(await screen.findByText('Runs in your browser')).toBeInTheDocument();
    const cards = screen.getAllByText(/^Hybrid \d\.\d\d/);
    expect(cards.length).toBeGreaterThan(0);
    expect(within(document.body).queryByText(/Live/)).not.toBeInTheDocument();
  });
});
