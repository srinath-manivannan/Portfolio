import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import type { Inquiry } from './inquirySchema';

const api = vi.hoisted(() => ({
  isStaticDemoMode: vi.fn<() => boolean>(),
  ensureBackendChecked: vi.fn<() => Promise<boolean>>(),
  queuedGet: vi.fn(),
  queuedPost: vi.fn(),
}));
vi.mock('@/shared/api/httpClient', () => api);

import { sendInquiry } from './contactService';

const inquiry: Inquiry = {
  name: 'Asha Rao',
  email: 'asha@example.com',
  company: undefined,
  roleTrack: 'AI Full-Stack Engineer',
  message: 'We have an AI engineer opening. Can we talk?',
};

function httpError(status: number): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', undefined, undefined, {
    status,
    statusText: '',
    headers,
    config: { headers },
    data: {},
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  api.isStaticDemoMode.mockReturnValue(false);
  api.ensureBackendChecked.mockResolvedValue(true);
  api.queuedGet.mockResolvedValue({ ok: true, data: { deliveryConfigured: true } });
});

describe('sendInquiry', () => {
  it('reports delivered only when the server says the email was accepted', async () => {
    api.queuedPost.mockResolvedValue({
      ok: true,
      data: { receiptId: 'INQ-1', delivered: true, message: 'Thanks Asha. Your message is in the inbox.' },
    });
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({
      kind: 'delivered',
      message: 'Thanks Asha. Your message is in the inbox.',
    });
    expect(api.queuedPost).toHaveBeenCalledWith('/contact/inquiry', {
      ...inquiry,
      company: '',
      website: '',
    });
  });

  it('does not call the server at all when the site runs without a backend', async () => {
    api.isStaticDemoMode.mockReturnValue(true);
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({ kind: 'draft', reason: 'no-server' });
    api.isStaticDemoMode.mockReturnValue(false);
    api.ensureBackendChecked.mockResolvedValue(false);
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({ kind: 'draft', reason: 'no-server' });
    expect(api.queuedPost).not.toHaveBeenCalled();
  });

  it('does not post at all when the server says it cannot send email', async () => {
    api.queuedGet.mockResolvedValue({ ok: true, data: { deliveryConfigured: false } });
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({
      kind: 'draft',
      reason: 'not-configured',
    });
    expect(api.queuedGet).toHaveBeenCalledWith('/contact/status', { retries: 0 });
    expect(api.queuedPost).not.toHaveBeenCalled();
  });

  it('falls back to a draft when the status check itself fails', async () => {
    api.queuedGet.mockRejectedValue(new Error('Network Error'));
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({ kind: 'draft', reason: 'failed' });
    expect(api.queuedPost).not.toHaveBeenCalled();
  });

  it.each([
    [503, 'not-configured'],
    [429, 'rate-limited'],
    [502, 'failed'],
    [500, 'failed'],
  ] as const)('turns HTTP %i into an email draft (%s)', async (status, reason) => {
    api.queuedPost.mockRejectedValue(httpError(status));
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({ kind: 'draft', reason });
  });

  it('turns a network failure into an email draft instead of throwing', async () => {
    api.queuedPost.mockRejectedValue(new Error('Network Error'));
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({ kind: 'draft', reason: 'failed' });
  });

  it('never calls a reply delivered when the server says it was not', async () => {
    api.queuedPost.mockResolvedValue({
      ok: true,
      data: { receiptId: 'INQ-2', delivered: false, message: 'Thanks.' },
    });
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({ kind: 'draft', reason: 'failed' });
  });

  it('never calls a reply delivered when the server leaves the flag out', async () => {
    api.queuedPost.mockResolvedValue({ ok: true, data: { receiptId: 'INQ-3', message: 'Thanks.' } });
    await expect(sendInquiry(inquiry, '')).resolves.toEqual({ kind: 'draft', reason: 'failed' });
  });
});
