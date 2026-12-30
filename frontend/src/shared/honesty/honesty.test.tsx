import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { HonestyLegend } from './HonestyLegend';
import { RunModeChip } from './RunModeChip';
import { RUN_MODE_INFO } from './runMode';

describe('RunModeChip', () => {
  it('says "Live AI" only when the server reports that a real model wrote the text', () => {
    renderWithProviders(<RunModeChip servedBy="api" generationMode="live-openai" />);
    const chip = screen.getByText('Live AI').closest('[data-run-mode]');
    expect(chip).toHaveAttribute('data-run-mode', 'live-ai');
  });

  it('says "no AI model" when the server answered with its rule engine', () => {
    renderWithProviders(<RunModeChip servedBy="api" generationMode="deterministic-grounded" />);
    expect(screen.getByText('Live API · no AI model').closest('[data-run-mode]')).toHaveAttribute(
      'data-run-mode',
      'live-api',
    );
  });

  it.each([
    ['browser', 'live-openai'],
    ['browser', undefined],
    [undefined, 'live-gemini'],
  ] as const)('never says "Live" when the browser produced the result (%s, %s)', (servedBy, mode) => {
    renderWithProviders(<RunModeChip servedBy={servedBy} generationMode={mode} />);
    expect(screen.getByText('Runs in your browser')).toBeInTheDocument();
    expect(screen.queryByText(/Live/)).not.toBeInTheDocument();
  });

  it('carries the full explanation for screen readers', () => {
    renderWithProviders(<RunModeChip servedBy="browser" />);
    expect(
      screen.getByLabelText(`${RUN_MODE_INFO['in-browser'].label}. ${RUN_MODE_INFO['in-browser'].detail}`),
    ).toBeInTheDocument();
  });
});

describe('HonestyLegend', () => {
  it('explains all three labels and links to the Metrics page', () => {
    renderWithProviders(<HonestyLegend />);
    expect(screen.getByRole('heading', { name: 'How to read these demos' })).toBeInTheDocument();
    for (const info of Object.values(RUN_MODE_INFO)) {
      expect(screen.getByText(info.label)).toBeInTheDocument();
      expect(screen.getByText(info.detail)).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'Metrics page' })).toHaveAttribute('href', '/metrics');
    expect(screen.getByText(/They are not the production\s+systems/)).toBeInTheDocument();
  });
});
