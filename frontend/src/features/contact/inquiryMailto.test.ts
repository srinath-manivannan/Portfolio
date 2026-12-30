import { describe, expect, it } from 'vitest';
import { MAILTO_MAX_LENGTH, buildInquiryEmailDraft, inquiryText } from './inquiryMailto';
import type { Inquiry } from './inquirySchema';

const inquiry: Inquiry = {
  name: 'Asha Rao',
  email: 'asha@example.com',
  company: 'Example Labs',
  roleTrack: 'AI Full-Stack Engineer',
  message: 'We have an AI engineer opening.\nCan we talk this week? 50% remote & hybrid.',
};

/** What a mail app reads back from the link. */
function parse(href: string): { to: string; subject: string; body: string } {
  const [address, query = ''] = href.replace(/^mailto:/, '').split('?');
  const params = new URLSearchParams(query.replace(/\+/g, '%2B'));
  return { to: address ?? '', subject: params.get('subject') ?? '', body: params.get('body') ?? '' };
}

describe('buildInquiryEmailDraft', () => {
  it('writes the whole message into a link the mail app can open', () => {
    const draft = buildInquiryEmailDraft('srinath@example.com', inquiry);
    expect(draft.bodyIncluded).toBe(true);
    const mail = parse(draft.href);
    expect(mail.to).toBe('srinath@example.com');
    expect(mail.subject).toBe('Portfolio inquiry: AI Full-Stack Engineer');
    expect(mail.body).toBe(inquiryText(inquiry));
    expect(mail.body).toContain('Name: Asha Rao');
    expect(mail.body).toContain('Company: Example Labs');
    expect(mail.body).toContain('50% remote & hybrid.');
  });

  it('keeps line breaks, ampersands, question marks and non-English text intact', () => {
    const tamil = { ...inquiry, message: 'வணக்கம்! நேர்காணல் எப்போது?\n2 & 3 மணிக்கு = சரி' };
    const mail = parse(buildInquiryEmailDraft('s@example.com', tamil).href);
    expect(mail.body.endsWith(tamil.message)).toBe(true);
  });

  it('leaves out the company line when no company was given', () => {
    const draft = buildInquiryEmailDraft('s@example.com', { ...inquiry, company: undefined });
    expect(draft.text).not.toContain('Company:');
  });

  it('never builds a link longer than mail apps accept, and says when the text must be pasted', () => {
    const long = { ...inquiry, message: 'நீண்ட செய்தி. '.repeat(120) };
    const draft = buildInquiryEmailDraft('s@example.com', long);
    expect(draft.href.length).toBeLessThanOrEqual(MAILTO_MAX_LENGTH);
    expect(draft.bodyIncluded).toBe(false);
    expect(draft.text).toContain(long.message);
    expect(parse(draft.href).body).toContain('paste your message');
  });

  it('builds a link for the longest English message the form allows only if it fits', () => {
    const longest = { ...inquiry, message: 'word '.repeat(400).trim() };
    const draft = buildInquiryEmailDraft('s@example.com', longest);
    expect(draft.href.length).toBeLessThanOrEqual(MAILTO_MAX_LENGTH);
  });
});
