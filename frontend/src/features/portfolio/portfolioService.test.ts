import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  queuedGet: vi.fn(),
  setBackendAvailable: vi.fn<(available: boolean | null) => void>(),
}));
vi.mock('@/shared/api/httpClient', () => api);

import { FALLBACK_PROFILE } from '@/shared/api/fallbackData';
import { bundledSnapshot, fetchPortfolioSnapshot, isCompleteSnapshot } from './portfolioService';

const live = () => {
  const { backendLive: _unused, ...sections } = bundledSnapshot();
  void _unused;
  return { ...sections, profile: { ...sections.profile, headline: 'From the API' } };
};

beforeEach(() => vi.clearAllMocks());

describe('fetchPortfolioSnapshot', () => {
  it('loads everything with one request and marks the backend live', async () => {
    api.queuedGet.mockResolvedValue({ ok: true, data: live() });
    const snapshot = await fetchPortfolioSnapshot();
    expect(api.queuedGet).toHaveBeenCalledTimes(1);
    expect(api.queuedGet).toHaveBeenCalledWith('/portfolio/snapshot', { retries: 0 });
    expect(snapshot.backendLive).toBe(true);
    expect(snapshot.profile.headline).toBe('From the API');
    expect(api.setBackendAvailable).toHaveBeenCalledWith(true);
  });

  it('keeps the bundled data when the request fails', async () => {
    api.queuedGet.mockRejectedValue(new Error('Request failed with status code 500'));
    const snapshot = await fetchPortfolioSnapshot();
    expect(snapshot.backendLive).toBe(false);
    expect(snapshot.profile).toBe(FALLBACK_PROFILE);
    expect(api.setBackendAvailable).toHaveBeenCalledWith(false);
  });

  it('keeps the bundled data when the reply is missing a section', async () => {
    const { skills: _dropped, ...partial } = live();
    void _dropped;
    api.queuedGet.mockResolvedValue({ ok: true, data: partial });
    const snapshot = await fetchPortfolioSnapshot();
    expect(snapshot.backendLive).toBe(false);
    expect(api.setBackendAvailable).toHaveBeenCalledWith(false);
  });
});

describe('isCompleteSnapshot', () => {
  it('accepts the bundled data and rejects broken shapes', () => {
    expect(isCompleteSnapshot(live())).toBe(true);
    for (const broken of [null, 'html page', 42, {}, { ...live(), projects: 'none' }]) {
      expect(isCompleteSnapshot(broken)).toBe(false);
    }
    const noLenses = { ...live(), profile: { ...live().profile, roleLenses: [] } };
    expect(isCompleteSnapshot(noLenses)).toBe(false);
  });
});
