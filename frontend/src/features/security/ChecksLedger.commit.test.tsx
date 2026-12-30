import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { SECURITY_CHECKS } from './securityChecks';

// The site built by GitHub or Vercel knows its commit, and the Security page then links to
// it. A local build knows none. This file tests the page as visitors of the real site see it.
const COMMIT = '0123456789abcdef0123456789abcdef01234567';
vi.mock('./buildInfo', async (original) => {
  const real = await original<typeof import('./buildInfo')>();
  return {
    ...real,
    BUILD_COMMIT: COMMIT,
    repoFileUrl: (path: string) => real.repoFileUrl(path, COMMIT),
  };
});

const { ChecksLedger } = await import('./ChecksLedger');

describe('the rule list on a site that knows its commit', () => {
  it('names the commit in the text, as an underlined link that says where it leads', () => {
    renderWithProviders(<ChecksLedger />);
    const link = screen.getByRole('link', { name: /^0123456/ });
    expect(link).toHaveAttribute('href', `https://github.com/srinath-manivannan/Portfolio/commit/${COMMIT}`);
    expect(link).toHaveAccessibleName('0123456 (opens GitHub in a new tab)');
    // In a sentence, colour alone must not be what marks a link (WCAG 1.4.1).
    expect(link).toHaveClass('MuiLink-underlineAlways');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByText(/files on the main branch/)).not.toBeInTheDocument();
  });

  it('points every file link at that exact commit, not at the moving main branch', () => {
    renderWithProviders(<ChecksLedger />);
    // Every group is open on a laptop, so every rule's two links are in the page.
    const fileLinks = screen.getAllByRole('link').filter((link) => (link.getAttribute('href') ?? '').includes('/blob/'));
    expect(fileLinks).toHaveLength(SECURITY_CHECKS.length * 2);
    for (const link of fileLinks) expect(link.getAttribute('href')).toContain(`/blob/${COMMIT}/`);
  });
});
