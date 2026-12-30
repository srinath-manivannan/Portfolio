import axios from 'axios';
import { API_ENDPOINTS } from '@/shared/api/endpoints';
import {
  ensureBackendChecked,
  isStaticDemoMode,
  queuedGet,
  queuedPost,
} from '@/shared/api/httpClient';
import type { Inquiry } from './inquirySchema';

/** Why the site hands the visitor an email draft instead of sending the message itself. */
export type DraftReason = 'no-server' | 'not-configured' | 'rate-limited' | 'failed';

export type InquiryOutcome =
  | { kind: 'delivered'; message: string }
  | { kind: 'draft'; reason: DraftReason };

interface InquiryReply {
  receiptId: string;
  delivered?: boolean;
  message: string;
}

function reasonFor(status: number | undefined): DraftReason {
  if (status === 503) return 'not-configured';
  if (status === 429) return 'rate-limited';
  return 'failed';
}

/**
 * Tries to deliver the inquiry through the backend. Never throws and never reports a message
 * as delivered unless the server said its email provider accepted it.
 *
 * `website` is the hidden field real visitors leave empty; the server drops what bots fill in.
 */
export async function sendInquiry(inquiry: Inquiry, website: string): Promise<InquiryOutcome> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return { kind: 'draft', reason: 'no-server' };
  }
  try {
    // Ask first whether this server can send email. When it cannot, the answer is a normal
    // reply, not a failed request, and the visitor goes straight to the email draft.
    const status = await queuedGet<{ deliveryConfigured?: boolean }>(API_ENDPOINTS.contact.status, {
      retries: 0,
    });
    if (status.data.deliveryConfigured !== true) {
      return { kind: 'draft', reason: 'not-configured' };
    }
    const reply = await queuedPost<Inquiry & { website: string }, InquiryReply>(
      API_ENDPOINTS.contact.inquiry,
      { ...inquiry, company: inquiry.company ?? '', website },
    );
    // Only an explicit "delivered: true" counts. A reply without the flag is not proof.
    if (reply.data.delivered !== true && website.trim() === '') {
      return { kind: 'draft', reason: 'failed' };
    }
    return { kind: 'delivered', message: reply.data.message };
  } catch (err) {
    return { kind: 'draft', reason: reasonFor(axios.isAxiosError(err) ? err.response?.status : undefined) };
  }
}

export const DRAFT_REASON_TEXT: Record<DraftReason, string> = {
  'no-server': 'This site does not send email itself.',
  'not-configured': 'This site does not send email itself.',
  'rate-limited': 'Several messages came from your network in a short time, so the site paused sending.',
  failed: 'The site could not deliver your message just now.',
};
