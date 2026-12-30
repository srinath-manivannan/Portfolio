import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import expectedHeaders from '../../../security-headers.json';
import { makeStore } from '@/app/store';
import { setBackendAvailable } from '@/shared/api/httpClient';
import type { SecurityPosture } from '@/shared/types/portfolio.types';
import { renderWithProviders } from '@/test/render';
import { setViewportWidth } from '@/test/viewport';
import SecurityPage from './SecurityPage';
import { KNOWN_LIMITS, SECURITY_CHECKS } from './securityChecks';

const HEADER_NAMES = Object.keys(expectedHeaders);

/** A page reply with the expected headers; `changes` overrides one or removes it (null). */
function pageReply(changes: Record<string, string | null> = {}): Response {
  const headers = new Headers();
  for (const [name, value] of Object.entries(expectedHeaders)) {
    const sent = name in changes ? changes[name] : value;
    if (sent !== null && sent !== undefined) headers.set(name, sent);
  }
  return new Response(null, { status: 200, headers });
}

function refusal(status: number, code: string): Response {
  return new Response(
    JSON.stringify({ ok: false, error: { code, message: 'Refused.' }, meta: { requestId: `req-${status}` } }),
    { status, headers: { 'content-type': 'application/json' } },
  );
}

const POSTURE: SecurityPosture = {
  apiVersion: 'v1',
  environment: 'production',
  rateLimitRpm: 120,
  maxRequestBytes: 262144,
  corsOriginCount: 1,
  trustsProxyHeaders: true,
  sessionTtlMinutes: 60,
  contactDelivery: true,
  apiDocsEnabled: false,
  activeHeaders: ['X-Content-Type-Options', 'X-Frame-Options'],
  llm: { primary: 'none', failover: 'gemini' },
};

const liveState = () => ({
  portfolio: { ...makeStore().getState().portfolio, posture: POSTURE, backendMode: 'live' as const },
});

/** Answers the page's own requests: the header check, and the three refusal tests. */
function network(page: () => Response | Promise<Response> = () => pageReply()) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (init?.method === 'HEAD') return page();
    if (url.endsWith('/search/query')) return refusal(422, 'VALIDATION_ERROR');
    if (url.endsWith('/rag/ask')) return refusal(413, 'PAYLOAD_TOO_LARGE');
    if (url.endsWith('/admin/audit-log')) return refusal(401, 'UNAUTHORIZED');
    throw new TypeError(`unexpected request to ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  setBackendAvailable(false);
});

describe('Security page: checks measured in the browser', () => {
  it('reports every header as matching when the server sends the listed values', async () => {
    network();
    renderWithProviders(<SecurityPage />);
    const total = HEADER_NAMES.length;
    await waitFor(() =>
      expect(screen.getByTestId('live-headers-result')).toHaveTextContent(`${total} of ${total} match`),
    );
    const card = screen.getByRole('region', { name: 'Page security headers' });
    for (const name of HEADER_NAMES) expect(within(card).getByText(name)).toBeInTheDocument();
    expect(within(card).getAllByText('matches')).toHaveLength(total);
  });

  it('shows every expected header from the first paint, before the reply arrives', () => {
    network(() => new Promise<Response>(() => undefined));
    renderWithProviders(<SecurityPage />);
    const card = screen.getByRole('region', { name: 'Page security headers' });
    expect(screen.getByTestId('live-headers-result')).toHaveTextContent('Checking…');
    expect(within(card).getAllByText('checking…')).toHaveLength(HEADER_NAMES.length);
  });

  it('flags a header that is missing and one that has a different value', async () => {
    network(() => pageReply({ 'X-Frame-Options': null, 'Referrer-Policy': 'no-referrer' }));
    renderWithProviders(<SecurityPage />);
    const total = HEADER_NAMES.length;
    await waitFor(() =>
      expect(screen.getByTestId('live-headers-result')).toHaveTextContent(`${total - 2} of ${total} match`),
    );
    const card = screen.getByRole('region', { name: 'Page security headers' });
    expect(within(card).getByText('not sent')).toBeInTheDocument();
    expect(within(card).getByText('different')).toBeInTheDocument();
    expect(within(card).getByText(/development server does not send these headers/i)).toBeInTheDocument();
  });

  it('says so when the check itself could not run', async () => {
    network(() => {
      throw new TypeError('Failed to fetch');
    });
    renderWithProviders(<SecurityPage />);
    await waitFor(() => expect(screen.getByTestId('live-headers-result')).toHaveTextContent('Could not check'));
    expect(screen.getAllByText('not checked')).toHaveLength(HEADER_NAMES.length);
    expect(screen.getByText(/did not get a reply/i)).toBeInTheDocument();
  });

  it('"Check again" asks the server once more', async () => {
    const fetchMock = network();
    const { user } = renderWithProviders(<SecurityPage />);
    await waitFor(() => expect(screen.getByTestId('live-headers-result')).toHaveTextContent('match'));
    const headChecks = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'HEAD').length;
    expect(headChecks()).toBe(1);
    await user.click(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(headChecks()).toBe(2));
  });

  it('counts what the site keeps in the browser: nothing', () => {
    network();
    renderWithProviders(<SecurityPage />);
    const card = screen.getByRole('region', { name: 'Kept in your browser' });
    expect(within(card).getAllByRole('definition').map((item) => item.textContent)).toEqual(['0', '0', '0']);
  });

  it('shows the request counters of this tab', () => {
    network();
    renderWithProviders(<SecurityPage />);
    const card = screen.getByRole('region', { name: 'API requests from this tab' });
    expect(within(card).getByText('Open right now (never more than 1)')).toBeInTheDocument();
    expect(within(card).getByText('Last request took')).toBeInTheDocument();
  });
});

describe('Security page: the running API', () => {
  it('says plainly that no API is answering on a static copy of the site', () => {
    network();
    renderWithProviders(<SecurityPage />, {
      preloadedState: { portfolio: { ...makeStore().getState().portfolio, backendMode: 'in-browser' } },
    });
    expect(screen.getByText('not answering')).toBeInTheDocument();
    expect(screen.getByText(/No Python API is answering/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send it/i })).not.toBeInTheDocument();
  });

  it('shows the settings the server reported, not fixed text', () => {
    network();
    renderWithProviders(<SecurityPage />, { preloadedState: liveState() });
    const panel = screen.getByRole('region', { name: /The running API/ });
    expect(within(panel).getByText('answering')).toBeInTheDocument();
    const fact = (label: string): string =>
      within(panel).getByText(label).parentElement?.querySelector('dd')?.textContent ?? '';
    expect(fact('API version')).toBe('v1 (production)');
    expect(fact('Requests allowed per address')).toBe('120 a minute');
    expect(fact('Largest request body')).toBe('256 KB');
    expect(fact('Reads the visitor address from proxy headers')).toBe('yes');
    expect(fact('Contact form delivers by email')).toBe('yes');
    expect(fact('API documentation pages')).toBe('off');
    expect(fact('AI model')).toBe('gemini');
  });

  it('sends each bad request and shows the status and code the API answered', async () => {
    const fetchMock = network();
    const { user } = renderWithProviders(<SecurityPage />, { preloadedState: liveState() });

    await user.click(screen.getByTestId('probe-unknown-field'));
    await waitFor(() =>
      expect(screen.getByTestId('probe-result-unknown-field')).toHaveTextContent(
        'HTTP 422 · VALIDATION_ERROR. Refused, as it should be.',
      ),
    );
    expect(screen.getByTestId('probe-result-unknown-field')).toHaveTextContent('request req-422');

    await user.click(screen.getByTestId('probe-too-large'));
    await waitFor(() =>
      expect(screen.getByTestId('probe-result-too-large')).toHaveTextContent('HTTP 413 · PAYLOAD_TOO_LARGE'),
    );
    await user.click(screen.getByTestId('probe-no-session'));
    await waitFor(() =>
      expect(screen.getByTestId('probe-result-no-session')).toHaveTextContent('HTTP 401 · UNAUTHORIZED'),
    );

    const sent = fetchMock.mock.calls.filter(([, init]) => init?.method !== 'HEAD');
    expect(sent.map(([url]) => String(url))).toEqual([
      '/api/v1/search/query',
      '/api/v1/rag/ask',
      '/api/v1/admin/audit-log',
    ]);
    // The oversized body really is larger than the cap the server reported.
    expect(String(sent[1]?.[1]?.body).length).toBeGreaterThan(POSTURE.maxRequestBytes);
    expect(screen.getByTestId('probe-unknown-field')).toHaveTextContent('Send it again');
  });

  it('does not call a request refused when the API accepted it', async () => {
    const fetchMock = network();
    fetchMock.mockImplementation(async (_input, init) =>
      init?.method === 'HEAD'
        ? pageReply()
        : new Response(JSON.stringify({ ok: true, data: [] }), { status: 200 }),
    );
    const { user } = renderWithProviders(<SecurityPage />, { preloadedState: liveState() });
    await user.click(screen.getByTestId('probe-unknown-field'));
    await waitFor(() =>
      expect(screen.getByTestId('probe-result-unknown-field')).toHaveTextContent('HTTP 200. Expected HTTP 422.'),
    );
    await user.click(screen.getByTestId('probe-no-session'));
    await waitFor(() =>
      expect(screen.getByTestId('probe-result-no-session')).toHaveTextContent('signed in as the owner'),
    );
  });
});

describe('Security page: rules and limits', () => {
  it('lists every rule with a link to its rule file and its test file', () => {
    network();
    renderWithProviders(<SecurityPage />);
    expect(
      screen.getByRole('heading', { name: `${SECURITY_CHECKS.length} rules, each with its test` }),
    ).toBeInTheDocument();
    for (const check of SECURITY_CHECKS) {
      const row = screen.getByTestId(`check-${check.id}`);
      expect(within(row).getByText(check.claim)).toBeInTheDocument();
      const links = within(row).getAllByRole('link', { hidden: true });
      expect(links.map((link) => link.getAttribute('href'))).toEqual([
        `https://github.com/srinath-manivannan/Portfolio/blob/main/${check.enforcedIn}`,
        `https://github.com/srinath-manivannan/Portfolio/blob/main/${check.checkedBy}`,
      ]);
      for (const link of links) expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('opens every group on a laptop and only the first on a phone', () => {
    network();
    const laptop = renderWithProviders(<SecurityPage />);
    const groups = (): boolean[] =>
      screen
        .getAllByRole('button', { name: /\d+ rules?$/ })
        .map((button) => button.getAttribute('aria-expanded') === 'true');
    expect(groups().every(Boolean)).toBe(true);
    laptop.unmount();

    setViewportWidth(390);
    renderWithProviders(<SecurityPage />);
    const onPhone = groups();
    expect(onPhone[0]).toBe(true);
    expect(onPhone.slice(1).some(Boolean)).toBe(false);
  });

  it('a closed group opens when pressed', async () => {
    network();
    setViewportWidth(390);
    const { user } = renderWithProviders(<SecurityPage />);
    const apiGroup = screen.getByRole('button', { name: /^API/ });
    expect(apiGroup).toHaveAttribute('aria-expanded', 'false');
    await user.click(apiGroup);
    expect(apiGroup).toHaveAttribute('aria-expanded', 'true');
  });

  it('states what is not covered', () => {
    network();
    renderWithProviders(<SecurityPage />);
    const limits = screen.getByRole('region', { name: 'What is not covered' });
    expect(within(limits).getAllByRole('listitem')).toHaveLength(KNOWN_LIMITS.length);
    expect(within(limits).getByText(/No outside party has audited this site/)).toBeInTheDocument();
  });

  it('has one main heading and makes no "compliant" claim', () => {
    network();
    renderWithProviders(<SecurityPage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.body.textContent).not.toMatch(/217|compliant|compliance/i);
  });
});
