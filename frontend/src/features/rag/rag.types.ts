import type { ServedBy } from '@/shared/honesty/runMode';

export interface RagChunk {
  citation: number;
  id: string;
  source: string;
  section: string;
  snippet: string;
  score: number;
  bm25Score: number;
  vectorScore: number;
}

export interface RagResponse {
  question: string;
  answer: string;
  providerUsed: string;
  generationMode: string;
  failoverTriggered: boolean;
  failoverReason: string | null;
  circuitBreakerState: string;
  vectorStore: string;
  latencyMs: number;
  chunks: RagChunk[];
  /** Set by the client: who actually served this result. */
  servedBy?: ServedBy;
}
