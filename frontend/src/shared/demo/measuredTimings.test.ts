// @vitest-environment node
/**
 * Every time a demo shows must be read from the clock on that request.
 * With the clock stopped, each timing has to come out as 0; with a clock that jumps on every
 * reading, each timing has to move with it. A number typed into the code would do neither.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getExtractSamples, runClassifyTicket, runExtractDocument } from './extractEngine';
import { runRag } from './ragEngine';
import { runSearch } from './searchEngine';
import { runVoiceTurn } from './voiceEngine';

function allTimings(): number[] {
  const search = runSearch('20k kulla 5g phone', 'catalog', 8);
  const voice = runVoiceTurn('20k kulla 5g phone kaattu');
  const sample = getExtractSamples().documents[0]?.content ?? '';
  return [
    search.totalMs,
    ...search.pipelineTimings.map((stage) => stage.ms),
    runRag('What is Uddlo and who uses it?', false).latencyMs,
    voice.turnMs,
    ...voice.toolCalls.map((call) => call.latencyMs),
    runExtractDocument(sample, 'auto').latencyMs,
    runClassifyTicket('UPI payment deducted but order failed').latencyMs,
  ];
}

describe('demo timings come from the clock', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('a stopped clock gives 0 ms everywhere', () => {
    vi.spyOn(performance, 'now').mockReturnValue(4321.5);
    const timings = allTimings();
    expect(timings.length).toBeGreaterThanOrEqual(7);
    expect(timings.every((ms) => ms === 0), JSON.stringify(timings)).toBe(true);
  });

  it('a clock that jumps 250 ms on every reading shows up in every timing', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => {
      now += 250;
      return now;
    });
    const timings = allTimings();
    for (const ms of timings) {
      expect(ms, JSON.stringify(timings)).toBeGreaterThanOrEqual(250);
      expect(ms % 250, JSON.stringify(timings)).toBe(0);
    }
  });
});
