import { describe, expect, it } from 'vitest';
import { fallbackRag, fallbackSearch } from '@/shared/api/fallbackEngine';
import uiReducer, { setRoleLens, toggleColorMode } from '@/shared/state/uiSlice';

describe('Multilingual fallbackEngine & UI slice', () => {
  it('filters Tanglish budget phone queries strictly under budget', () => {
    const res = fallbackSearch('20k kulla best 5g phone', 'catalog', 8);
    expect(res.analysis.language).toBe('tanglish');
    expect(res.analysis.maxBudgetInr).toBe(20000);
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results.every((r) => (r.priceInr ?? 0) <= 20000)).toBe(true);
  });

  it('switches RAG provider to gemini-failover when OpenAI outage simulated', () => {
    const res = fallbackRag('ChurnGuard failover', true);
    expect(res.failoverTriggered).toBe(true);
    expect(res.providerUsed).toBe('gemini-failover');
    expect(res.chunks.length).toBe(3);
  });

  it('updates theme mode and recruiter role lens in Redux uiSlice', () => {
    let state = uiReducer(undefined, { type: 'init' });
    expect(state.colorMode).toBe('dark');
    state = uiReducer(state, toggleColorMode());
    expect(state.colorMode).toBe('light');
    state = uiReducer(state, setRoleLens('fde'));
    expect(state.activeRoleLens).toBe('fde');
  });
});
