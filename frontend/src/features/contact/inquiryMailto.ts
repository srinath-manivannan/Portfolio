import type { Inquiry } from './inquirySchema';

/**
 * Longest `mailto:` link this site builds. Mail apps and browsers differ; links under about
 * 2,000 characters open everywhere, longer ones are cut or ignored by some.
 */
export const MAILTO_MAX_LENGTH = 1900;

export interface InquiryEmailDraft {
  /** `mailto:` link that opens the visitor's own mail app with the message written. */
  href: string;
  /** Full text of the email, for the Copy button. */
  text: string;
  /** False when the message was too long for a link: the visitor must paste `text`. */
  bodyIncluded: boolean;
}

export function inquirySubject(inquiry: Inquiry): string {
  return `Portfolio inquiry: ${inquiry.roleTrack}`;
}

export function inquiryText(inquiry: Inquiry): string {
  const lines = [`Name: ${inquiry.name}`, `Email: ${inquiry.email}`];
  if (inquiry.company) lines.push(`Company: ${inquiry.company}`);
  lines.push(`Role track: ${inquiry.roleTrack}`, '', inquiry.message);
  return lines.join('\n');
}

function mailto(to: string, subject: string, body: string): string {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * The honest fallback when the site cannot deliver a message itself: the visitor sends it
 * from their own mail app, so it really arrives and they keep a copy.
 */
export function buildInquiryEmailDraft(to: string, inquiry: Inquiry): InquiryEmailDraft {
  const subject = inquirySubject(inquiry);
  const text = inquiryText(inquiry);
  const full = mailto(to, subject, text);
  if (full.length <= MAILTO_MAX_LENGTH) {
    return { href: full, text, bodyIncluded: true };
  }
  return {
    href: mailto(to, subject, 'Please paste your message here (use the Copy message button on the page).'),
    text,
    bodyIncluded: false,
  };
}
