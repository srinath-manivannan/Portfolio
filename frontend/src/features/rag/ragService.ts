import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { ensureBackendChecked, isStaticDemoMode, queuedPost } from '@/shared/api/httpClient';
import { fallbackRag } from '@/shared/api/fallbackEngine';
import type { RagResponse } from '@/features/rag/rag.types';

export interface RagRequestPayload {
  question: string;
  topK?: number;
  simulateOpenAiOutage: boolean;
}

export async function askRagKnowledge(payload: RagRequestPayload): Promise<RagResponse> {
  const topK = payload.topK ?? 3;
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return fallbackRag(payload.question, payload.simulateOpenAiOutage, topK);
  }
  try {
    const res = await queuedPost<RagRequestPayload, RagResponse>(API_ENDPOINTS.rag.ask, {
      question: payload.question,
      topK,
      simulateOpenAiOutage: payload.simulateOpenAiOutage,
    });
    if (!Array.isArray(res.data?.chunks)) {
      return fallbackRag(payload.question, payload.simulateOpenAiOutage, topK);
    }
    return res.data;
  } catch {
    return fallbackRag(payload.question, payload.simulateOpenAiOutage, topK);
  }
}
