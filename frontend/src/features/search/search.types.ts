import type { ServedBy } from '@/shared/honesty/runMode';

export interface SearchEntity {
  label: string;
  value: string;
  normalized: string;
}

export interface SearchResultItem {
  id: string;
  kind: 'product' | 'project' | 'experience';
  title: string;
  subtitle: string;
  summary?: string;
  priceInr?: number;
  rating?: number;
  tags: string[];
  route: string;
  score: number;
  bm25Score: number;
  vectorScore: number;
}

export interface SearchResponse {
  query: string;
  scope: 'catalog' | 'portfolio' | 'all';
  analysis: {
    language: string;
    normalizedQuery: string;
    maxBudgetInr: number | null;
    minBudgetInr: number | null;
    category: string | null;
    brands: string[];
    entities: SearchEntity[];
    filteredOutByBudget: number;
  };
  pipelineTimings: Array<{ stage: string; ms: number }>;
  totalMs: number;
  totalMatches: number;
  results: SearchResultItem[];
  /** Set by the client: who actually served this result. */
  servedBy?: ServedBy;
}
