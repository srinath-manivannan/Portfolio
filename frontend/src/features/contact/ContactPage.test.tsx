import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({
  sendInquiry: vi.fn(),
}));
vi.mock('./contactService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./contactService')>()),
  sendInquiry: service.sendInquiry,
}));

import { FALLBACK_PROFILE } from '@/shared/api/fallbackData';
import { renderWithProviders, type RenderedApp } from '@/test/render';
import ContactPage from './ContactPage';
import { INQUIRY_LIMITS } from './inquirySchema';

const MESSAGE = 'We are hiring an AI engineer for our search team. Can we talk this week?';

async function fillForm(user: RenderedApp['user'], values: Partial<Record<'name' | 'email' | 'company' | 'message', string>> = {}) {
  const filled = { name: 'Asha Raman', email: 'asha@example.com', company: 'Acme Labs', message: MESSAGE, ...values };
  if (filled.name) await user.type(screen.getByLabelText(/Your Name/), filled.name);
  if (filled.email) await user.type(screen.getByLabelText(/Work Email/), filled.email);
  if (filled.company) await user.type(screen.getByLabelText(/Company \/ Team/), filled.company);
  if (filled.message) await user.type(screen.getByLabelText(/Message/), filled.message);
}

const send = (user: RenderedApp['user']) => user.click(screen.getByRole('button', { name: 'Send message' }));

beforeEach(() => {
  service.sendInquiry.mockReset();
});

describe('Contact form: checks before anything is sent', () => {
  it('asks for a name on an empty form and sends nothing', async () => {
    const { user } = renderWithProviders(<ContactPage />);
    await send(user);
    expect(screen.getByRole('alert')).toHaveTextContent('Please enter your name.');
    expect(service.sendInquiry).not.toHaveBeenCalled();
  });

  it.each([
    [{ email: 'not-an-email' }, 'Please enter a valid email address.'],
    [{ message: 'Too short' }, 'Please include at least 10 characters.'],
  ])('rejects %o with a plain message', async (values, expected) => {
    const { user } = renderWithProviders(<ContactPage />);
    await fillForm(user, values);
    await send(user);
    expect(screen.getByRole('alert')).toHaveTextContent(expected);
    expect(service.sendInquiry).not.toHaveBeenCalled();
  });

  it('caps every field at the same length the API accepts', () => {
    renderWithProviders(<ContactPage />);
    expect(screen.getByLabelText(/Your Name/)).toHaveAttribute('maxlength', String(INQUIRY_LIMITS.name));
    expect(screen.getByLabelText(/Work Email/)).toHaveAttribute('maxlength', String(INQUIRY_LIMITS.email));
    expect(screen.getByLabelText(/Message/)).toHaveAttribute('maxlength', String(INQUIRY_LIMITS.message));
    expect(screen.getByText(`0 / ${INQUIRY_LIMITS.message}`)).toBeInTheDocument();
  });
});

describe('Contact form: delivered', () => {
  it('shows the server confirmation and clears the form', async () => {
    service.sendInquiry.mockResolvedValue({ kind: 'delivered', message: 'Thanks Asha. Your message is in the inbox.' });
    const { user } = renderWithProviders(<ContactPage />);
    await fillForm(user);
    await send(user);

    expect(await screen.findByText('Thanks Asha. Your message is in the inbox.')).toBeInTheDocument();
    expect(service.sendInquiry).toHaveBeenCalledWith(
      {
        name: 'Asha Raman',
        email: 'asha@example.com',
        company: 'Acme Labs',
        roleTrack: 'AI Full-Stack Engineer',
        message: MESSAGE,
      },
      '',
    );
    expect(screen.getByLabelText(/Your Name/)).toHaveValue('');
    expect(screen.getByLabelText(/Message/)).toHaveValue('');
    expect(screen.queryByRole('link', { name: 'Open email draft' })).not.toBeInTheDocument();
  });

  it('trims spaces and leaves an empty company out', async () => {
    service.sendInquiry.mockResolvedValue({ kind: 'delivered', message: 'Sent.' });
    const { user } = renderWithProviders(<ContactPage />);
    await fillForm(user, { name: '  Asha Raman ', email: ' asha@example.com ', company: '' });
    await send(user);
    await screen.findByText('Sent.');
    const [inquiry] = service.sendInquiry.mock.calls[0] ?? [];
    expect(inquiry).toMatchObject({ name: 'Asha Raman', email: 'asha@example.com' });
    expect(inquiry.company).toBeUndefined();
  });

  it('disables the button while the message is on its way', async () => {
    let finish: (value: unknown) => void = () => undefined;
    service.sendInquiry.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { user } = renderWithProviders(<ContactPage />);
    await fillForm(user);
    await send(user);
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
    finish({ kind: 'delivered', message: 'Sent.' });
    expect(await screen.findByRole('button', { name: 'Send message' })).toBeEnabled();
  });

  it('passes what a bot typed into the hidden field on to the server', async () => {
    service.sendInquiry.mockResolvedValue({ kind: 'delivered', message: 'Thanks.' });
    const { user, container } = renderWithProviders(<ContactPage />);
    const trap = container.querySelector<HTMLInputElement>('input[name="website"]');
    expect(trap).not.toBeNull();
    expect(trap?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(trap).toHaveAttribute('tabindex', '-1');
    fireEvent.change(trap as HTMLInputElement, { target: { value: 'https://spam.example' } });
    await fillForm(user);
    await send(user);
    await screen.findByText('Thanks.');
    expect(service.sendInquiry.mock.calls[0]?.[1]).toBe('https://spam.example');
  });
});

describe('Contact form: the site could not deliver', () => {
  it('never says "delivered"; it hands over a ready email draft and keeps the form filled', async () => {
    service.sendInquiry.mockResolvedValue({ kind: 'draft', reason: 'not-configured' });
    const { user } = renderWithProviders(<ContactPage />);
    await fillForm(user);
    await send(user);

    expect(await screen.findByText('One more step: send it from your email')).toBeInTheDocument();
    expect(screen.getByText(/This site does not send email itself/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/delivered|in the inbox/i);

    const draft = screen.getByRole('link', { name: 'Open email draft' });
    const href = draft.getAttribute('href') ?? '';
    expect(href.startsWith(`mailto:${FALLBACK_PROFILE.email}?`)).toBe(true);
    const params = new URLSearchParams(href.split('?')[1]);
    expect(params.get('body')).toContain(MESSAGE);
    expect(params.get('body')).toContain('Asha Raman');

    expect(screen.getByLabelText(/Your Name/)).toHaveValue('Asha Raman');
    expect(screen.getByLabelText(/Message/)).toHaveValue(MESSAGE);
  });

  it.each([
    ['rate-limited', /paused sending/],
    ['failed', /could not deliver your message just now/],
    ['no-server', /does not send email itself/],
  ] as const)('explains the reason "%s"', async (reason, text) => {
    service.sendInquiry.mockResolvedValue({ kind: 'draft', reason });
    const { user } = renderWithProviders(<ContactPage />);
    await fillForm(user);
    await send(user);
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('copies the message and says so', async () => {
    service.sendInquiry.mockResolvedValue({ kind: 'draft', reason: 'failed' });
    const { user } = renderWithProviders(<ContactPage />);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    await fillForm(user);
    await send(user);
    await user.click(await screen.findByRole('button', { name: 'Copy message' }));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]?.[0]).toContain(MESSAGE);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
  });

  it('tells the visitor to paste a message that is too long for a draft link', async () => {
    service.sendInquiry.mockResolvedValue({ kind: 'draft', reason: 'failed' });
    const { user } = renderWithProviders(<ContactPage />);
    await fillForm(user, { message: '' });
    fireEvent.change(screen.getByLabelText(/Message/), { target: { value: 'Long message. '.repeat(140) } });
    await send(user);
    expect(await screen.findByText(/too long to put into the draft/)).toBeInTheDocument();
  });
});

describe('Contact page: direct contact', () => {
  it('shows the owner email and copies it on click', async () => {
    const { user } = renderWithProviders(<ContactPage />);
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    await user.click(screen.getByRole('button', { name: FALLBACK_PROFILE.email }));
    expect(writeText).toHaveBeenCalledWith(FALLBACK_PROFILE.email);
  });

  it('opens outside links in a new tab without handing over the opener', () => {
    renderWithProviders(<ContactPage />);
    for (const name of ['GitHub', 'LinkedIn']) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link.getAttribute('href')).toMatch(/^https:\/\//);
    }
  });
});
