import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { ensureBackendChecked, isStaticDemoMode, queuedPost } from '@/shared/api/httpClient';
import { fallbackSearch } from '@/shared/api/fallbackEngine';
import type { SearchResponse } from '@/features/search/search.types';

export interface SearchPayload {
  query: string;
  scope: 'catalog' | 'portfolio' | 'all';
  limit?: number;
}

export async function runMultilingualSearch(payload: SearchPayload): Promise<SearchResponse> {
  const limit = payload.limit ?? 8;
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return fallbackSearch(payload.query, payload.scope, limit);
  }
  try {
    const res = await queuedPost<SearchPayload, SearchResponse>(
      API_ENDPOINTS.search.query,
      { query: payload.query, scope: payload.scope, limit },
      { cancelGroup: 'search-query' },
    );
    if (!Array.isArray(res.data?.results)) {
      return fallbackSearch(payload.query, payload.scope, limit);
    }
    return res.data;
  } catch {
    return fallbackSearch(payload.query, payload.scope, limit);
  }
}
