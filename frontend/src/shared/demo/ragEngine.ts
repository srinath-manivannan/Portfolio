/**
 * Question answering over Srinath's project notes, without a language model: retrieve the
 * best passages, quote them with citations, or say the notes do not cover the question.
 * TypeScript port of `backend/src/app/features/rag/` for the case where no model key is set.
 */
import type { RagChunk, RagResponse } from '@/features/rag/rag.types';
import { DEMO_DATA } from './demoData';
import { HybridIndex } from './hybridIndex';
import { msSince } from './pyNumbers';
import { analyzeQuery } from './textAnalysis';

let index: HybridIndex | null = null;

function getIndex(): HybridIndex {
  index ??= new HybridIndex(
    DEMO_DATA.ragChunks.map((chunk) => chunk.id),
    DEMO_DATA.ragChunks.map((chunk) => `${chunk.source} ${chunk.section} ${chunk.text}`),
  );
  return index;
}

export function runRag(question: string, simulateOpenAiOutage: boolean, topK = 3): RagResponse {
  const started = performance.now();
  const analysis = analyzeQuery(question);
  const byId = new Map(DEMO_DATA.ragChunks.map((chunk) => [chunk.id, chunk]));

  // Passages with next to nothing in common with the question are not passed on.
  const top = getIndex()
    .scoreAll(analysis.normalized, analysis.tokens)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topK)
    .filter(([, hybrid]) => hybrid >= DEMO_DATA.rag.minRelevance);

  const chunks: RagChunk[] = [];
  top.forEach(([id, hybrid, bm25, vector], i) => {
    const record = byId.get(id);
    if (!record) return;
    chunks.push({
      citation: i + 1,
      id: record.id,
      source: record.source,
      section: record.section,
      snippet: record.text,
      score: hybrid,
      bm25Score: bm25,
      vectorScore: vector,
    });
  });

  let answer = DEMO_DATA.rag.notFoundAnswer;
  const [first, second, third] = chunks;
  if (first) {
    const parts = [`From Srinath's project notes: ${first.snippet} [1]`];
    if (second) parts.push(`Also, from ${second.source}: ${second.snippet} [2]`);
    if (third) parts.push(`Related (${third.section}): ${third.snippet} [3]`);
    answer = parts.join('\n\n');
  }

  return {
    question,
    answer,
    // The route the request would take. No model is called here; the page says so.
    providerUsed: simulateOpenAiOutage ? 'gemini-failover' : 'openai-primary',
    generationMode: 'local-grounded-synthesis',
    failoverTriggered: simulateOpenAiOutage,
    failoverReason: simulateOpenAiOutage
      ? 'Simulated HTTP 503 from OpenAI primary -> circuit breaker tripped'
      : null,
    circuitBreakerState: simulateOpenAiOutage ? 'OPEN · failover route' : 'CLOSED · primary route',
    vectorStore: 'embedded-hybrid-bm25-cosine',
    latencyMs: msSince(started),
    chunks,
  };
}
