import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { METRIC_SYSTEMS } from '@/features/metrics/metricsData';
import { MetricsTable } from '@/features/metrics/MetricsTable';
import { renderWithProviders } from '@/test/render';

const SEARCH = (() => {
  const system = METRIC_SYSTEMS.find((candidate) => candidate.id === 'search');
  if (!system) throw new Error('the search metrics are missing');
  return system;
})();

describe('MetricsTable', () => {
  it('is a real table: four column headers and one named row per figure', () => {
    renderWithProviders(<MetricsTable item={SEARCH} />);
    const table = screen.getByRole('table', { name: 'Figures for AI Product Search' });
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Measure',
      'Result',
      'Before',
      'What it means',
    ]);
    const rowHeaders = within(table).getAllByRole('rowheader').map((cell) => cell.textContent);
    expect(rowHeaders).toEqual(SEARCH.records.map((record) => record.measure));
    // One header row plus one row per figure.
    expect(within(table).getAllByRole('row')).toHaveLength(SEARCH.records.length + 1);
  });

  it('shows the result, the earlier value and the meaning of each figure', () => {
    renderWithProviders(<MetricsTable item={SEARCH} />);
    for (const record of SEARCH.records) {
      const row = screen.getByRole('rowheader', { name: record.measure }).closest('tr');
      if (!row) throw new Error(`no row for ${record.measure}`);
      const cells = within(row).getAllByRole('cell');
      expect(cells).toHaveLength(3);
      expect(cells[0]).toHaveTextContent(record.result);
      expect(cells[1]).toHaveTextContent(record.baseline ?? '—');
      expect(cells[2]).toHaveTextContent(record.meaning);
    }
  });

  it('writes a dash, not a made-up value, where there is no earlier figure', () => {
    renderWithProviders(<MetricsTable item={SEARCH} />);
    const withoutBaseline = SEARCH.records.filter((record) => record.baseline === null);
    expect(withoutBaseline.length).toBeGreaterThan(0);
    for (const record of withoutBaseline) {
      const row = screen.getByRole('rowheader', { name: record.measure }).closest('tr');
      if (!row) throw new Error(`no row for ${record.measure}`);
      expect(within(row).getAllByRole('cell')[1]?.textContent?.replace('Before', '')).toBe('—');
    }
  });

  it('draws a confidence range only for figures that have a test size', () => {
    renderWithProviders(<MetricsTable item={SEARCH} />);
    const withRange = SEARCH.records.filter((record) => record.after);
    expect(screen.queryAllByRole('img', { name: /95% confidence range/ })).toHaveLength(withRange.length);
  });

  it('the column names shown on phones are for sighted readers only', () => {
    renderWithProviders(<MetricsTable item={SEARCH} />);
    const table = screen.getByRole('table');
    const phoneLabels = table.querySelectorAll('span[aria-hidden="true"]');
    // Two labels (Result, Before) for every figure.
    expect(phoneLabels).toHaveLength(SEARCH.records.length * 2);
    expect(new Set([...phoneLabels].map((label) => label.textContent))).toEqual(new Set(['Result', 'Before']));
  });

  it('every system has at least one figure and unique figure ids', () => {
    const ids = METRIC_SYSTEMS.flatMap((system) => system.records.map((record) => record.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const system of METRIC_SYSTEMS) expect(system.records.length).toBeGreaterThan(0);
  });
});
