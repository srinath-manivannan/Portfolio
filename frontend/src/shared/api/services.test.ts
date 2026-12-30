/**
 * The five demo services: each asks the API when it is live, checks the shape of the reply,
 * and otherwise runs the engine in the browser. Each result says who produced it.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const net = vi.hoisted(() => ({ live: true, get: vi.fn(), post: vi.fn() }));
vi.mock('@/shared/api/httpClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/httpClient')>()),
  isStaticDemoMode: () => !net.live,
  ensureBackendChecked: async () => net.live,
  queuedGet: net.get,
  queuedPost: net.post,
}));

import { classifySupportTicket, extractFreightDocument, fetchExtractSamples } from '@/features/extract/extractService';
import { askRagKnowledge } from '@/features/rag/ragService';
import { runMultilingualSearch } from '@/features/search/searchService';
import { sendVoiceTurn } from '@/features/voice/voiceService';
import { fetchWarehouseLayout, runWarehouseFitCheck } from '@/features/warehouse/warehouseService';
import {
  FALLBACK_SAMPLES,
  FALLBACK_WAREHOUSE,
  fallbackClassifyTicket,
  fallbackExtractDoc,
  fallbackFitCheck,
  fallbackRag,
  fallbackSearch,
  fallbackVoiceTurn,
} from './fallbackEngine';

const SKU = { skuName: 'Cartons', lengthCm: 40, widthCm: 30, heightCm: 20, weightKg: 4, quantity: 10 };
const reply = (data: unknown) => ({ ok: true, data });

beforeEach(() => {
  net.live = true;
  net.get.mockReset();
  net.post.mockReset();
});

describe('demo services with the API live', () => {
  it('search posts the query and marks the result as served by the API', async () => {
    net.post.mockResolvedValue(reply(fallbackSearch('uddlo', 'all', 5)));
    const result = await runMultilingualSearch({ query: 'uddlo', scope: 'all', limit: 5 });
    expect(result.servedBy).toBe('api');
    expect(net.post).toHaveBeenCalledWith('/search/query', { query: 'uddlo', scope: 'all', limit: 5 }, { cancelGroup: 'search-query' });
  });

  it('search uses a limit of 8 when none is given', async () => {
    net.post.mockResolvedValue(reply(fallbackSearch('uddlo', 'all', 8)));
    await runMultilingualSearch({ query: 'uddlo', scope: 'all' });
    expect(net.post.mock.calls[0]?.[1]).toMatchObject({ limit: 8 });
  });

  it('question answering sends topK and the outage switch', async () => {
    net.post.mockResolvedValue(reply(fallbackRag('What is Uddlo?', true, 3)));
    const result = await askRagKnowledge({ question: 'What is Uddlo?', simulateOpenAiOutage: true });
    expect(result.servedBy).toBe('api');
    expect(net.post).toHaveBeenCalledWith('/rag/ask', { question: 'What is Uddlo?', topK: 3, simulateOpenAiOutage: true });
  });

  it('voice, extraction, ticket and fit-check each call their own endpoint', async () => {
    net.post
      .mockResolvedValueOnce(reply(fallbackVoiceTurn('open warehouse', 'en')))
      .mockResolvedValueOnce(reply(fallbackExtractDoc('Load #: HX-1')))
      .mockResolvedValueOnce(reply(fallbackClassifyTicket('payment failed')))
      .mockResolvedValueOnce(reply(fallbackFitCheck(SKU)));
    expect((await sendVoiceTurn({ transcript: 'open warehouse', language: 'en' })).servedBy).toBe('api');
    expect((await extractFreightDocument('Load #: HX-1')).servedBy).toBe('api');
    expect((await classifySupportTicket('payment failed')).servedBy).toBe('api');
    expect((await runWarehouseFitCheck(SKU)).servedBy).toBe('api');
    expect(net.post.mock.calls.map((call) => call[0])).toEqual([
      '/voice/turn',
      '/extract/document',
      '/extract/classify-ticket',
      '/warehouse/fit-check',
    ]);
    expect(net.post.mock.calls[1]?.[1]).toEqual({ text: 'Load #: HX-1', docType: 'auto' });
  });

  it('sample documents and the warehouse layout come from the API when their shape is right', async () => {
    const samples = { documents: [{ id: 'd', title: 'Doc', docType: 'invoice', content: 'x' }], tickets: [] };
    const layout = { ...FALLBACK_WAREHOUSE, facility: 'From the API' };
    net.get.mockResolvedValueOnce(reply(samples)).mockResolvedValueOnce(reply(layout));
    expect(await fetchExtractSamples()).toEqual(samples);
    expect((await fetchWarehouseLayout()).facility).toBe('From the API');
    expect(net.get.mock.calls.map((call) => call[0])).toEqual(['/extract/samples', '/warehouse/layout']);
  });
});

describe('demo services fall back to the browser engine', () => {
  const cases: [string, () => Promise<{ servedBy?: string }>][] = [
    ['search', () => runMultilingualSearch({ query: 'uddlo', scope: 'all' })],
    ['question answering', () => askRagKnowledge({ question: 'What is Uddlo?', simulateOpenAiOutage: false })],
    ['voice', () => sendVoiceTurn({ transcript: 'open warehouse', language: 'en' })],
    ['extraction', () => extractFreightDocument('Load #: HX-1')],
    ['ticket triage', () => classifySupportTicket('payment failed')],
    ['fit check', () => runWarehouseFitCheck(SKU)],
  ];

  it.each(cases)('%s: a reply with the wrong shape', async (_name, call) => {
    net.post.mockResolvedValue(reply({ unexpected: true }));
    expect((await call()).servedBy).toBe('browser');
  });

  it.each(cases)('%s: a failed request', async (_name, call) => {
    net.post.mockRejectedValue(new Error('Request failed with status code 500'));
    expect((await call()).servedBy).toBe('browser');
  });

  it.each(cases)('%s: no API at all, so no request is sent', async (_name, call) => {
    net.live = false;
    expect((await call()).servedBy).toBe('browser');
    expect(net.post).not.toHaveBeenCalled();
  });

  it('samples and layout use the bundled data on a bad reply, a failure, or no API', async () => {
    net.get.mockResolvedValueOnce(reply({ documents: 'none' })).mockResolvedValueOnce(reply({ racks: [] }));
    expect(await fetchExtractSamples()).toBe(FALLBACK_SAMPLES);
    expect(await fetchWarehouseLayout()).toBe(FALLBACK_WAREHOUSE);

    net.get.mockRejectedValue(new Error('offline'));
    expect(await fetchExtractSamples()).toBe(FALLBACK_SAMPLES);
    expect(await fetchWarehouseLayout()).toBe(FALLBACK_WAREHOUSE);

    net.live = false;
    net.get.mockClear();
    expect(await fetchExtractSamples()).toBe(FALLBACK_SAMPLES);
    expect(await fetchWarehouseLayout()).toBe(FALLBACK_WAREHOUSE);
    expect(net.get).not.toHaveBeenCalled();
  });
});
