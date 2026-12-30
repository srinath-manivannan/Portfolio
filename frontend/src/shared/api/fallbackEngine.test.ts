import { describe, expect, it } from 'vitest';
import {
  FALLBACK_SAMPLES,
  fallbackClassifyTicket,
  fallbackExtractDoc,
  fallbackRag,
  fallbackSearch,
  fallbackVoiceTurn,
} from '@/shared/api/fallbackEngine';
import { assertApiEnvelope } from '@/shared/api/httpClient';
import uiReducer, { setRoleLens, toggleColorMode } from '@/shared/state/uiSlice';

describe('API envelope guard', () => {
  it('rejects HTML catch-all responses and malformed envelopes', () => {
    expect(() =>
      assertApiEnvelope('<!doctype html><html></html>', 'text/html; charset=utf-8'),
    ).toThrow(/HTML/i);
    expect(() => assertApiEnvelope(null, 'application/json')).toThrow();
    expect(() => assertApiEnvelope({ ok: false, error: {} }, 'application/json')).toThrow();
    expect(() => assertApiEnvelope({ ok: true }, 'application/json')).toThrow();
    const valid = assertApiEnvelope<{ status: string }>(
      { ok: true, data: { status: 'ok' } },
      'application/json',
    );
    expect(valid.data.status).toBe('ok');
  });
});

describe('Multilingual fallbackEngine & UI slice', () => {
  it('filters Tanglish budget phone queries strictly under budget', () => {
    const res = fallbackSearch('20k kulla best 5g phone', 'catalog', 8);
    expect(res.analysis.language).toBe('tanglish');
    expect(res.analysis.maxBudgetInr).toBe(20000);
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.results.every((r) => (r.priceInr ?? 0) <= 20000)).toBe(true);
  });

  it('switches RAG provider to gemini-failover and ranks topic-specific chunks #1', () => {
    const failover = fallbackRag('ChurnGuard failover', true);
    expect(failover.failoverTriggered).toBe(true);
    expect(failover.providerUsed).toBe('gemini-failover');
    expect(failover.chunks.length).toBeGreaterThan(0);
    expect(failover.chunks[0]?.source).toMatch(/churnguard/i);

    const uddlo = fallbackRag('Tell me about Uddlo trucking TMS Stripe RBAC', false);
    expect(`${uddlo.chunks[0]?.source} ${uddlo.chunks[0]?.section}`).toMatch(/uddlo/i);

    const security = fallbackRag('security headers rate limit checks', false);
    expect(`${security.chunks[0]?.source} ${security.chunks[0]?.section}`).toMatch(/security/i);

    // A question the notes do not cover gets an honest "not found", not a random passage.
    const unrelated = fallbackRag('who won the world cup', false);
    expect(unrelated.chunks).toEqual([]);
    expect(unrelated.answer).toMatch(/could not find/i);

    const voice = fallbackRag('barge-in voice agent Gemini Live cost', false);
    expect(`${voice.chunks[0]?.source} ${voice.chunks[0]?.section}`).toMatch(/voice/i);
  });

  it('routes all 4 voice tool intents and honors explicit language override', () => {
    expect(fallbackVoiceTurn('20k kulla 5g phone').toolCalls[0]?.tool).toBe('search_retail_catalog');
    expect(fallbackVoiceTurn('open 3d warehouse rack planner').toolCalls[0]?.tool).toBe(
      'open_warehouse_planner',
    );
    expect(fallbackVoiceTurn('uddlo tms freight architecture').toolCalls[0]?.tool).toBe(
      'get_project_architecture',
    );
    const career = fallbackVoiceTurn('tell me your experience', 'ta');
    expect(career.toolCalls[0]?.tool).toBe('get_career_metrics');
    expect(career.detectedLanguage).toBe('ta');
    expect(career.speechLocale).toBe('ta-IN');
  });

  it('extracts all 11 freight document fields and separates Tier-1 vs Tier-2 tickets', () => {
    const extracted = fallbackExtractDoc(FALLBACK_SAMPLES.documents[0].content);
    expect(extracted.extractedCount).toBe(11);
    expect(extracted.totalSchemaFields).toBe(11);
    expect(extracted.structured.loadNumber).toBe('HX-2026-88412');

    const fastPath = fallbackClassifyTicket('UPI payment deducted but order failed');
    expect(fastPath.needsLlm).toBe(false);
    expect(fastPath.tier).toBe('Tier-1 Deterministic Fast Path');
    const escalated = fallbackClassifyTicket('App crashed and promo code maybe applied twice');
    expect(escalated.needsLlm).toBe(true);
    // The demo never calls a model and must say so.
    expect(escalated.tier).toMatch(/not called in this demo/);
    expect(escalated.rationale).toMatch(/does not call one/);
  });

  it('updates theme mode and recruiter role lens in Redux uiSlice', () => {
    let state = uiReducer(undefined, { type: 'init' });
    expect(state.colorMode).toBe('light');
    state = uiReducer(state, toggleColorMode());
    expect(state.colorMode).toBe('dark');
    state = uiReducer(state, setRoleLens('fde'));
    expect(state.activeRoleLens).toBe('fde');
  });
});
