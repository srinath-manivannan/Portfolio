import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { queuedPost } from '@/shared/api/httpClient';
import { fallbackRag } from '@/shared/api/fallbackEngine';
import { servedCall } from '@/shared/api/servedCall';
import type { RagResponse } from '@/features/rag/rag.types';

export interface RagRequestPayload {
  question: string;
  topK?: number;
  simulateOpenAiOutage: boolean;
}

export async function askRagKnowledge(payload: RagRequestPayload): Promise<RagResponse> {
  const topK = payload.topK ?? 3;
  return servedCall<RagResponse>(
    async () => {
      const res = await queuedPost<RagRequestPayload, RagResponse>(API_ENDPOINTS.rag.ask, {
        question: payload.question,
        topK,
        simulateOpenAiOutage: payload.simulateOpenAiOutage,
      });
      return Array.isArray(res.data?.chunks) ? res.data : null;
    },
    () => fallbackRag(payload.question, payload.simulateOpenAiOutage, topK),
  );
}
