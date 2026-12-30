import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { queuedPost } from '@/shared/api/httpClient';
import { fallbackSearch } from '@/shared/api/fallbackEngine';
import { servedCall } from '@/shared/api/servedCall';
import type { SearchResponse } from '@/features/search/search.types';

export interface SearchPayload {
  query: string;
  scope: 'catalog' | 'portfolio' | 'all';
  limit?: number;
}

export async function runMultilingualSearch(payload: SearchPayload): Promise<SearchResponse> {
  const limit = payload.limit ?? 8;
  return servedCall<SearchResponse>(
    async () => {
      const res = await queuedPost<SearchPayload, SearchResponse>(
        API_ENDPOINTS.search.query,
        { query: payload.query, scope: payload.scope, limit },
        { cancelGroup: 'search-query' },
      );
      return Array.isArray(res.data?.results) ? res.data : null;
    },
    () => fallbackSearch(payload.query, payload.scope, limit),
  );
}
