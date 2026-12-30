import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { queuedGet, queuedPost } from '@/shared/api/httpClient';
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
  try {
    const res = await queuedGet<ExtractSamples>(API_ENDPOINTS.extract.samples);
    return res.data;
  } catch {
    return FALLBACK_SAMPLES;
  }
}

export async function extractFreightDocument(
  text: string,
  docType: 'auto' | 'rate_confirmation' | 'bill_of_lading' | 'invoice' = 'auto',
): Promise<DocumentExtractResponse> {
  try {
    const res = await queuedPost<{ text: string; docType: string }, DocumentExtractResponse>(
      API_ENDPOINTS.extract.document,
      { text, docType },
    );
    return res.data;
  } catch {
    return fallbackExtractDoc(text);
  }
}

export async function classifySupportTicket(text: string): Promise<TicketClassifyResponse> {
  try {
    const res = await queuedPost<{ text: string }, TicketClassifyResponse>(
      API_ENDPOINTS.extract.classifyTicket,
      { text },
    );
    return res.data;
  } catch {
    return fallbackClassifyTicket(text);
  }
}
