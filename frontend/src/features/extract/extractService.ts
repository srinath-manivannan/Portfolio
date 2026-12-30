import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { ensureBackendChecked, isStaticDemoMode, queuedGet, queuedPost } from '@/shared/api/httpClient';
import {
  FALLBACK_SAMPLES,
  fallbackClassifyTicket,
  fallbackExtractDoc,
} from '@/shared/api/fallbackEngine';
import { servedCall } from '@/shared/api/servedCall';
import type {
  DocumentExtractResponse,
  ExtractSamples,
  TicketClassifyResponse,
} from '@/features/extract/extract.types';

export async function fetchExtractSamples(): Promise<ExtractSamples> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return FALLBACK_SAMPLES;
  }
  try {
    const res = await queuedGet<ExtractSamples>(API_ENDPOINTS.extract.samples);
    if (!Array.isArray(res.data?.documents) || !Array.isArray(res.data?.tickets)) {
      return FALLBACK_SAMPLES;
    }
    return res.data;
  } catch {
    return FALLBACK_SAMPLES;
  }
}

export async function extractFreightDocument(
  text: string,
  docType: 'auto' | 'rate_confirmation' | 'bill_of_lading' | 'invoice' = 'auto',
): Promise<DocumentExtractResponse> {
  return servedCall<DocumentExtractResponse>(
    async () => {
      const res = await queuedPost<{ text: string; docType: string }, DocumentExtractResponse>(
        API_ENDPOINTS.extract.document,
        { text, docType },
      );
      return Array.isArray(res.data?.fields) ? res.data : null;
    },
    () => fallbackExtractDoc(text),
  );
}

export async function classifySupportTicket(text: string): Promise<TicketClassifyResponse> {
  return servedCall<TicketClassifyResponse>(
    async () => {
      const res = await queuedPost<{ text: string }, TicketClassifyResponse>(
        API_ENDPOINTS.extract.classifyTicket,
        { text },
      );
      return typeof res.data?.category === 'string' ? res.data : null;
    },
    () => fallbackClassifyTicket(text),
  );
}
