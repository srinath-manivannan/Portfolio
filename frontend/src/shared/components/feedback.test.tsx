import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { ErrorBoundary } from './ErrorBoundary';
import { EmptyPanel, ErrorPanel, LoadingPanel } from './StateFeedback';

let broken = true;
function Flaky() {
  if (broken) throw new Error('The chart data was not a list.');
  return <p>Chart is back</p>;
}

describe('ErrorBoundary', () => {
  // The simulated page prints every thrown error. These tests throw on purpose.
  const quiet = (event: ErrorEvent): void => event.preventDefault();
  beforeEach(() => window.addEventListener('error', quiet));
  afterEach(() => {
    window.removeEventListener('error', quiet);
    vi.restoreAllMocks();
    broken = true;
  });

  it('shows a readable message instead of a blank page, then recovers on "Try Again"', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user } = renderWithProviders(
      <ErrorBoundary fallbackTitle="Lab module failed to render">
        <Flaky />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Lab module failed to render')).toBeInTheDocument();
    expect(screen.getByText('The chart data was not a list.')).toBeInTheDocument();
    expect(logged).toHaveBeenCalled();

    broken = false;
    await user.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(screen.getByText('Chart is back')).toBeInTheDocument();
  });

  it('renders its children untouched when nothing fails', () => {
    broken = false;
    renderWithProviders(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Chart is back')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try Again' })).not.toBeInTheDocument();
  });

  it('uses a default title when none is given', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderWithProviders(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Something went wrong in this module')).toBeInTheDocument();
  });
});

describe('state panels', () => {
  it('LoadingPanel tells assistive technology that content is loading', () => {
    renderWithProviders(<LoadingPanel rows={4} />);
    const panel = screen.getByLabelText('Loading content');
    expect(panel).toHaveAttribute('aria-busy', 'true');
    expect(panel.children).toHaveLength(4);
  });

  it('ErrorPanel shows the message and calls back on Retry', async () => {
    const retry = vi.fn();
    const { user } = renderWithProviders(<ErrorPanel message="Search failed." onRetry={retry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Search failed.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('ErrorPanel has no Retry button when there is nothing to retry', () => {
    renderWithProviders(<ErrorPanel message="Not available." />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('EmptyPanel shows its title and hint', () => {
    renderWithProviders(<EmptyPanel title="No matching items" subtitle="Try raising the budget." />);
    expect(screen.getByText('No matching items')).toBeInTheDocument();
    expect(screen.getByText('Try raising the budget.')).toBeInTheDocument();
  });
});
