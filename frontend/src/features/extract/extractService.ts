import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { ensureBackendChecked, isStaticDemoMode, queuedGet, queuedPost } from '@/shared/api/httpClient';
import {
  FALLBACK_SAMPLES,
  fallbackClassifyTicket,
  fallbackExtractDoc,
} from '@/shared/api/fallbackEngine';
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
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return fallbackExtractDoc(text);
  }
  try {
    const res = await queuedPost<{ text: string; docType: string }, DocumentExtractResponse>(
      API_ENDPOINTS.extract.document,
      { text, docType },
    );
    if (!Array.isArray(res.data?.fields)) {
      return fallbackExtractDoc(text);
    }
    return res.data;
  } catch {
    return fallbackExtractDoc(text);
  }
}

export async function classifySupportTicket(text: string): Promise<TicketClassifyResponse> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return fallbackClassifyTicket(text);
  }
  try {
    const res = await queuedPost<{ text: string }, TicketClassifyResponse>(
      API_ENDPOINTS.extract.classifyTicket,
      { text },
    );
    if (typeof res.data?.category !== 'string') {
      return fallbackClassifyTicket(text);
    }
    return res.data;
  } catch {
    return fallbackClassifyTicket(text);
  }
}
