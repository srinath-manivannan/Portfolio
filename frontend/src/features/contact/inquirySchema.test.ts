import { describe, expect, it } from 'vitest';
import { INQUIRY_LIMITS, ROLE_TRACKS, firstInquiryError, inquirySchema } from './inquirySchema';

const valid = {
  name: 'Asha Rao',
  email: 'asha@example.com',
  company: 'Example Labs',
  roleTrack: 'AI Full-Stack Engineer',
  message: 'We have an AI engineer opening. Can we talk this week?',
} as const;

describe('inquirySchema', () => {
  it('accepts a complete, valid inquiry', () => {
    expect(firstInquiryError(valid)).toBeNull();
  });

  it('removes spaces around values before checking and returns the clean values', () => {
    const parsed = inquirySchema.safeParse({
      ...valid,
      name: '  Asha Rao ',
      email: '  asha@example.com  ',
      message: `   ${valid.message}  `,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe('Asha Rao');
      expect(parsed.data.email).toBe('asha@example.com');
      expect(parsed.data.message).toBe(valid.message);
    }
  });

  it('accepts every role track and a missing company', () => {
    for (const roleTrack of ROLE_TRACKS) {
      expect(firstInquiryError({ ...valid, roleTrack, company: undefined })).toBeNull();
    }
  });

  it.each([
    ['no at sign', 'asha.example.com'],
    ['no domain dot', 'asha@example'],
    ['space inside', 'asha rao@example.com'],
    ['empty', ''],
    ['only spaces', '   '],
  ])('rejects an email with %s', (_label, email) => {
    expect(firstInquiryError({ ...valid, email })).toBe('Please enter a valid email address.');
  });

  it('gives a plain message for a short name and a short message', () => {
    expect(firstInquiryError({ ...valid, name: ' A ' })).toBe('Please enter your name.');
    expect(firstInquiryError({ ...valid, message: 'too short' })).toBe(
      'Please include at least 10 characters.',
    );
  });

  it('rejects a role that is not in the list', () => {
    expect(firstInquiryError({ ...valid, roleTrack: 'Chief Wizard' })).toBe(
      'Please choose a role from the list.',
    );
  });

  it('rejects values longer than the backend accepts', () => {
    const tooLong = (n: number) => 'x'.repeat(n + 1);
    expect(firstInquiryError({ ...valid, name: tooLong(INQUIRY_LIMITS.name) })).toContain('Name');
    expect(firstInquiryError({ ...valid, company: tooLong(INQUIRY_LIMITS.company) })).toContain(
      'Company',
    );
    expect(firstInquiryError({ ...valid, message: tooLong(INQUIRY_LIMITS.message) })).toContain(
      'Message',
    );
    const longEmail = `${'a'.repeat(INQUIRY_LIMITS.email)}@example.com`;
    expect(firstInquiryError({ ...valid, email: longEmail })).toBe(
      'Please enter a valid email address.',
    );
  });

  it('accepts values exactly at the backend limits', () => {
    expect(
      firstInquiryError({
        ...valid,
        name: 'x'.repeat(INQUIRY_LIMITS.name),
        company: 'x'.repeat(INQUIRY_LIMITS.company),
        message: 'x'.repeat(INQUIRY_LIMITS.message),
      }),
    ).toBeNull();
  });

  it('rejects non-object input without throwing', () => {
    expect(firstInquiryError(null)).not.toBeNull();
    expect(firstInquiryError('hello')).not.toBeNull();
  });
});
