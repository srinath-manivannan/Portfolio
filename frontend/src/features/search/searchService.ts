import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { queuedPost } from '@/shared/api/httpClient';
import { fallbackSearch } from '@/shared/api/fallbackEngine';
import type { SearchResponse } from '@/features/search/search.types';

export interface SearchPayload {
  query: string;
  scope: 'catalog' | 'portfolio' | 'all';
  limit?: number;
}

export async function runMultilingualSearch(payload: SearchPayload): Promise<SearchResponse> {
  try {
    const res = await queuedPost<SearchPayload, SearchResponse>(
      API_ENDPOINTS.search.query,
      { query: payload.query, scope: payload.scope, limit: payload.limit ?? 8 },
      { cancelGroup: 'search-query' },
    );
    return res.data;
  } catch {
    return fallbackSearch(payload.query, payload.scope, payload.limit ?? 8);
  }
}
