/**
 * Hybrid text index: BM25 over tokens plus cosine similarity over hashed word and
 * character-trigram vectors.
 *
 * TypeScript port of `HybridIndex`, `embed_text` and `cosine_similarity` in
 * `backend/src/app/core/vector_engine.py`. `demoParity.test.ts` checks the scores against the
 * Python engine. The vectors are a feature-hashing trick, not a neural embedding: they reward
 * shared words and similar spelling, which is why they sit beside BM25.
 */
import { DEMO_DATA } from './demoData';
import { pyRound, pySum } from './pyNumbers';
import { applyAlias, tokenize } from './textAnalysis';

export const VECTOR_DIM = DEMO_DATA.lexicon.vectorDim;

const BM25_K1 = 1.5;
const BM25_B = 0.75;
const BM25_WEIGHT = 0.55;
const VECTOR_WEIGHT = 0.45;
const WORD_WEIGHT = 2.0;
const TRIGRAM_WEIGHT = 0.7;

const utf8 = new TextEncoder();

/** 32-bit FNV-1a over the UTF-8 bytes. Same value as `fnv1a_32` in the Python engine. */
export function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (const byte of utf8.encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** Deterministic L2-normalised vector from hashed words and character trigrams. */
export function embedText(text: string, dim = VECTOR_DIM): number[] {
  const vector = new Array<number>(dim).fill(0);
  const add = (feature: string, weight: number): void => {
    const hashed = fnv1a32(feature);
    const slot = hashed % dim;
    const sign = hashed >>> 31 === 0 ? 1 : -1;
    vector[slot] = (vector[slot] ?? 0) + sign * weight;
  };

  for (const token of tokenize(text.toLowerCase())) {
    const mapped = applyAlias(token);
    add(`w:${mapped}`, WORD_WEIGHT);
    // Code points, like Python string indexing (a Tamil letter is one unit, not two).
    const chars = Array.from(mapped);
    for (let i = 0; i + 2 < chars.length; i += 1) {
      add(`c:${chars[i]}${chars[i + 1]}${chars[i + 2]}`, TRIGRAM_WEIGHT);
    }
  }

  const norm = Math.sqrt(pySum(vector.map((v) => v * v))) || 1;
  return vector.map((v) => v / norm);
}

/**
 * Cosine similarity of two unit vectors, clamped to [0, 1]. Unrelated texts land near zero,
 * sometimes a little below; below zero means "nothing in common", so it is shown as 0.
 */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) throw new Error('Vectors must have the same length.');
  const dot = pySum(a.map((value, i) => value * (b[i] ?? 0)));
  return Math.max(0, Math.min(1, dot));
}

/** One scored document: [id, hybrid score, BM25 share (0..1), vector similarity (0..1)]. */
export type ScoredDoc = [id: string, hybrid: number, bm25: number, vector: number];

export class HybridIndex {
  private readonly tokenizedDocs: string[][];
  private readonly termCounts: Array<Map<string, number>>;
  private readonly vectors: number[][];
  private readonly docLengths: number[];
  private readonly averageLength: number;
  private readonly docFrequency = new Map<string, number>();

  constructor(
    private readonly docIds: readonly string[],
    texts: readonly string[],
  ) {
    this.tokenizedDocs = texts.map((text) => tokenize(text).map((t) => applyAlias(t.toLowerCase())));
    this.termCounts = this.tokenizedDocs.map((tokens) => {
      const counts = new Map<string, number>();
      for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
      return counts;
    });
    this.vectors = texts.map((text) => embedText(text));
    this.docLengths = this.tokenizedDocs.map((tokens) => tokens.length);
    const totalLength = this.docLengths.reduce((sum, length) => sum + length, 0);
    this.averageLength = this.docLengths.length ? totalLength / this.docLengths.length : 1;
    for (const counts of this.termCounts) {
      for (const term of counts.keys()) {
        this.docFrequency.set(term, (this.docFrequency.get(term) ?? 0) + 1);
      }
    }
  }

  private bm25(queryTokens: readonly string[], index: number): number {
    const length = this.docLengths[index] ?? 0;
    const counts = this.termCounts[index];
    if (length === 0 || !counts) return 0;
    const docCount = this.docIds.length;
    let score = 0;
    for (const term of queryTokens) {
      const df = this.docFrequency.get(term) ?? 0;
      if (df === 0) continue;
      const tf = counts.get(term) ?? 0;
      if (tf === 0) continue;
      const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
      const denominator = tf + BM25_K1 * (1 - BM25_B + BM25_B * (length / this.averageLength));
      score += idf * ((tf * (BM25_K1 + 1)) / denominator);
    }
    return score;
  }

  /** Scores every document, in index order. */
  scoreAll(query: string, queryTokens: readonly string[]): ScoredDoc[] {
    const queryVector = embedText(queryTokens.join(' ') || query);
    const rawBm25 = this.docIds.map((_, i) => this.bm25(queryTokens, i));
    const highest = rawBm25.length ? Math.max(...rawBm25) : 1;
    const maxBm25 = highest > 0 ? highest : 1;

    return this.docIds.map((id, i) => {
      const bm25Share = (rawBm25[i] ?? 0) / maxBm25;
      const similarity = cosineSimilarity(queryVector, this.vectors[i] ?? []);
      const hybrid = BM25_WEIGHT * bm25Share + VECTOR_WEIGHT * similarity;
      return [id, pyRound(hybrid, 4), pyRound(bm25Share, 4), pyRound(similarity, 4)];
    });
  }
}
