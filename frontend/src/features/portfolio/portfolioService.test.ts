import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  queuedGet: vi.fn(),
  setBackendAvailable: vi.fn<(available: boolean | null) => void>(),
}));
vi.mock('@/shared/api/httpClient', () => api);

import { FALLBACK_PROFILE } from '@/shared/api/fallbackData';
import {
  bundledSnapshot,
  fetchPortfolioSnapshot,
  isCompleteSnapshot,
  isSecurityPosture,
} from './portfolioService';

/** What the running API reports about itself (see backend get_security_posture). */
const posture = () => ({
  apiVersion: '2.0.0',
  environment: 'production',
  rateLimitRpm: 120,
  maxRequestBytes: 262144,
  corsOriginCount: 1,
  trustsProxyHeaders: true,
  sessionTtlMinutes: 60,
  contactDelivery: false,
  apiDocsEnabled: false,
  activeHeaders: ['X-Content-Type-Options', 'X-Frame-Options'],
  llm: { primary: 'none', failover: 'none' },
});

const live = () => {
  const { backendLive: _unused, ...sections } = bundledSnapshot();
  void _unused;
  return {
    ...sections,
    posture: posture(),
    profile: { ...sections.profile, headline: 'From the API' },
  };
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

  it('the bundled data carries no API settings, so it is not a live reply', () => {
    expect(bundledSnapshot().posture).toBeNull();
    expect(isCompleteSnapshot(bundledSnapshot())).toBe(false);
  });
});

describe('isSecurityPosture', () => {
  it('accepts the API report and rejects one with a missing or mistyped field', () => {
    expect(isSecurityPosture(posture())).toBe(true);
    for (const key of Object.keys(posture())) {
      const { [key]: _dropped, ...rest } = posture() as Record<string, unknown>;
      void _dropped;
      expect(isSecurityPosture(rest), `without ${key}`).toBe(false);
    }
    expect(isSecurityPosture({ ...posture(), rateLimitRpm: '120' })).toBe(false);
    expect(isSecurityPosture({ ...posture(), llm: { primary: 'openai' } })).toBe(false);
    expect(isSecurityPosture({ ...posture(), activeHeaders: [1, 2] })).toBe(false);
    // The old report shape (a status word and hand-written "pillars") is no longer accepted.
    expect(isSecurityPosture({ status: 'compliant', pillars: [], rateLimitRpm: 120 })).toBe(false);
  });
});
