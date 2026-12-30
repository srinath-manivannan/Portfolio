import { describe, expect, it } from 'vitest';
import { isLiveModelGeneration, resolveRunMode } from '@/shared/honesty/runMode';

describe('resolveRunMode', () => {
  it('reports Live AI only when the server says a real model generated the text', () => {
    expect(resolveRunMode('api', 'live-openai-api').mode).toBe('live-ai');
    expect(resolveRunMode('api', 'live-gemini-api').mode).toBe('live-ai');
  });

  it('reports Live API (no AI model) for the server rule engine', () => {
    expect(resolveRunMode('api', 'local-grounded-synthesis').mode).toBe('live-api');
    expect(resolveRunMode('api').mode).toBe('live-api');
    expect(resolveRunMode('api', null).mode).toBe('live-api');
  });

  it('never reports Live AI for a browser-side result, whatever the label says', () => {
    expect(resolveRunMode('browser', 'live-openai-api').mode).toBe('in-browser');
    expect(resolveRunMode('browser').mode).toBe('in-browser');
    expect(resolveRunMode(undefined, 'live-gemini-api').mode).toBe('in-browser');
  });

  it('detects live generation labels strictly by prefix', () => {
    expect(isLiveModelGeneration('live-openai-api')).toBe(true);
    expect(isLiveModelGeneration('edge-demo-grounded')).toBe(false);
    expect(isLiveModelGeneration('not-live-anything')).toBe(false);
    expect(isLiveModelGeneration(undefined)).toBe(false);
  });
});
