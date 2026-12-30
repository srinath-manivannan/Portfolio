// @vitest-environment node
/**
 * The browser engines must give the same answers as the backend's Python engines.
 *
 * `demoGolden.generated.json` holds inputs together with the answers the Python code gives
 * (written by tools/demo_data/export_demo_data.py; a backend test fails when that file is out
 * of date). Each test below runs the TypeScript port on the same input and compares.
 * Timings are measured per request, so they are left out on both sides.
 */
import { describe, expect, it } from 'vitest';
import golden from './demoGolden.generated.json';
import { runClassifyTicket, runExtractDocument } from './extractEngine';
import { embedText, fnv1a32 } from './hybridIndex';
import { pyRound } from './pyNumbers';
import { runRag } from './ragEngine';
import { runSearch } from './searchEngine';
import { analyzeQuery } from './textAnalysis';
import { runVoiceTurn } from './voiceEngine';
import { getWarehouseLayout, runFitCheck } from './warehouseEngine';

const TIMING_KEYS = new Set(['totalMs', 'latencyMs', 'turnMs', 'pipelineTimings']);
/** Scores are rounded to 4 decimals on both sides; allow for the last bit of a float. */
const TOLERANCE = 1e-9;

function stripTimings(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripTimings);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !TIMING_KEYS.has(key))
        .map(([key, inner]) => [key, stripTimings(inner)]),
    );
  }
  return value;
}

/** Deep comparison: numbers within TOLERANCE, everything else exactly equal, same keys. */
function expectSame(actual: unknown, expected: unknown, path = '$'): void {
  if (typeof expected === 'number' && typeof actual === 'number') {
    expect(Math.abs(actual - expected), `${path}: ${actual} vs ${expected}`).toBeLessThanOrEqual(TOLERANCE);
    return;
  }
  if (Array.isArray(expected)) {
    expect(Array.isArray(actual), `${path} should be a list`).toBe(true);
    const list = actual as unknown[];
    expect(list.length, `${path} length`).toBe(expected.length);
    expected.forEach((item, i) => expectSame(list[i], item, `${path}[${i}]`));
    return;
  }
  if (expected !== null && typeof expected === 'object') {
    expect(actual !== null && typeof actual === 'object', `${path} should be an object`).toBe(true);
    const record = actual as Record<string, unknown>;
    expect(Object.keys(record).sort(), `${path} keys`).toEqual(Object.keys(expected).sort());
    for (const [key, inner] of Object.entries(expected)) expectSame(record[key], inner, `${path}.${key}`);
    return;
  }
  expect(actual, path).toBe(expected);
}

describe('number helpers match Python', () => {
  it.each(golden.round)('round($value, $digits) = $expected', ({ value, digits, expected }) => {
    expect(pyRound(value, digits)).toBe(expected);
  });

  it.each(golden.hash)('fnv1a32("$text")', ({ text, expected }) => {
    expect(fnv1a32(text)).toBe(expected);
  });
});

describe('text engine matches Python', () => {
  it.each(golden.embed)('embedText("$text")', ({ text, expected }) => {
    expectSame(embedText(text), expected);
  });

  it.each(golden.analyze)('analyzeQuery("$query")', ({ query, expected }) => {
    const { original: _original, ...analysis } = analyzeQuery(query);
    void _original;
    expectSame(analysis, expected);
  });
});

describe('demo engines match the backend', () => {
  it.each(golden.search)('search "$input.query" in $input.scope', ({ input, expected }) => {
    const result = runSearch(input.query, input.scope as 'catalog' | 'portfolio' | 'all', input.limit);
    expectSame(stripTimings(result), expected);
  });

  it.each(golden.rag)('rag "$input.question"', ({ input, expected }) => {
    const result = runRag(input.question, input.simulateOpenAiOutage, input.topK);
    expectSame(stripTimings(result), expected);
  });

  it.each(golden.voice)('voice "$input.transcript" ($input.language)', ({ input, expected }) => {
    const result = runVoiceTurn(input.transcript, input.language as 'auto' | 'en' | 'ta' | 'tanglish');
    expectSame(stripTimings(result), expected);
  });

  it.each(golden.extractDocument)('extract document %#', ({ input, expected }) => {
    const docType = input.docType as 'auto' | 'rate_confirmation' | 'bill_of_lading' | 'invoice';
    expectSame(stripTimings(runExtractDocument(input.text, docType)), expected);
  });

  it.each(golden.classifyTicket)('classify ticket %#', ({ input, expected }) => {
    expectSame(stripTimings(runClassifyTicket(input)), expected);
  });

  it('warehouse layout', () => {
    expectSame(getWarehouseLayout(), golden.warehouseLayout);
  });

  it.each(golden.fitCheck)('fit check "$input.skuName"', ({ input, expected }) => {
    expectSame(runFitCheck(input), expected);
  });
});

describe('timings are measured, not written by hand', () => {
  it('every timing is a real, non-negative measurement', () => {
    const search = runSearch('20k kulla 5g phone', 'catalog', 8);
    expect(search.pipelineTimings.map((stage) => stage.stage)).toEqual([
      'Language detect and entity parse (rules)',
      'BM25 + vector rank, budget filter',
    ]);
    for (const stage of search.pipelineTimings) expect(stage.ms).toBeGreaterThanOrEqual(0);
    expect(search.totalMs).toBeGreaterThanOrEqual(search.pipelineTimings[1]?.ms ?? 0);

    const voice = runVoiceTurn('20k kulla 5g phone kaattu');
    expect(voice.turnMs).toBeGreaterThanOrEqual(voice.toolCalls[0]?.latencyMs ?? 0);
    expect(runRag('What is Uddlo?', false).latencyMs).toBeGreaterThanOrEqual(0);
    expect(runClassifyTicket('payment failed').latencyMs).toBeGreaterThanOrEqual(0);
  });
});
