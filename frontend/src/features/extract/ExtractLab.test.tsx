import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { getExtractSamples, runClassifyTicket, runExtractDocument } from '@/shared/demo/extractEngine';
import { renderWithProviders } from '@/test/render';
import ExtractLab from './ExtractLab';

const SAMPLES = getExtractSamples();

beforeEach(() => {
  setBackendAvailable(false);
});

describe('Document extraction demo', () => {
  it('extracts the first sample on open and marks each field "found", with no confidence score', async () => {
    renderWithProviders(<ExtractLab />);
    const first = SAMPLES.documents[0];
    const expected = runExtractDocument(first?.content ?? '', 'auto');

    expect(await screen.findByText(`type: ${expected.docType}`)).toBeInTheDocument();
    expect(screen.getByText(`${expected.extractedCount}/${expected.totalSchemaFields} fields`)).toBeInTheDocument();
    for (const field of expected.fields) {
      expect(screen.getByText(field.value)).toBeInTheDocument();
    }
    expect(screen.getAllByText('found')).toHaveLength(expected.fields.length);
    expect(document.body.textContent).not.toMatch(/\bconf(idence)?\b/i);
    expect(screen.getAllByText('Runs in your browser').length).toBeGreaterThanOrEqual(1);
  });

  it('another sample document is extracted with its own type', async () => {
    const { user } = renderWithProviders(<ExtractLab />);
    const second = SAMPLES.documents[1];
    if (!second) throw new Error('expected a second sample document');
    const expected = runExtractDocument(second.content, 'auto');
    await screen.findByText(/^type: /);
    await user.click(screen.getByText(second.title));
    expect(await screen.findByText(`type: ${expected.docType}`)).toBeInTheDocument();
    expect(screen.getByText(`${expected.extractedCount}/${expected.totalSchemaFields} fields`)).toBeInTheDocument();
  });

  it('reports fewer fields when the text has fewer, instead of inventing values', async () => {
    const { user, store } = renderWithProviders(<ExtractLab />);
    await screen.findByText(/^type: /);
    const box = screen.getAllByRole('textbox')[0] as HTMLElement;
    await user.clear(box);
    await user.type(box, 'Load #: HX-1{Enter}Carrier: Lone Star Freight LLC');
    await user.click(screen.getByRole('button', { name: 'Extract Structured Fields' }));
    await waitFor(() => expect(store.getState().extract.docResult?.extractedCount).toBe(2));
    expect(screen.getByText('HX-1')).toBeInTheDocument();
    expect(screen.getAllByText('found')).toHaveLength(2);
  });
});

describe('Ticket triage demo', () => {
  it('routes a clear ticket by rules and shows the keywords that matched', async () => {
    renderWithProviders(<ExtractLab />);
    const first = SAMPLES.tickets[0];
    const expected = runClassifyTicket(first?.text ?? '');
    expect(expected.needsLlm).toBe(false);

    expect(await screen.findByText('Tier-1 Deterministic Fast Path')).toBeInTheDocument();
    expect(screen.getByText(expected.category)).toBeInTheDocument();
    expect(screen.getByText(`KEYWORDS THE RULES MATCHED (${expected.matchedSignals.length})`)).toBeInTheDocument();
    for (const signal of expected.matchedSignals) expect(screen.getByText(signal)).toBeInTheDocument();
    expect(screen.getByText('Routed by rules this session: 100%')).toBeInTheDocument();
  });

  it('an unclear ticket is marked for the LLM, and the demo says it did not call one', async () => {
    const { user } = renderWithProviders(<ExtractLab />);
    await screen.findByText('Tier-1 Deterministic Fast Path');
    await user.click(screen.getByText('EN · Ambiguous'));
    const alert = await screen.findByText(/Tier-2 · needs the LLM \(not called in this demo\)/);
    expect(within(alert.closest('[role="alert"]') as HTMLElement).getByText(/does not call one/)).toBeInTheDocument();
    expect(screen.getByText('Routed by rules this session: 50%')).toBeInTheDocument();
  });

  it('shows a measured time and the production figure as a separate, labelled line', async () => {
    renderWithProviders(<ExtractLab />);
    await screen.findByText('Tier-1 Deterministic Fast Path');
    expect(screen.getByText('MEASURED TIME / LANGUAGE')).toBeInTheDocument();
    expect(screen.getByText(/Not measured\s+by this demo\./)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ILLUSTRATIVE/);
  });

  it('a cleared box stays empty and the buttons wait for text', async () => {
    const { user } = renderWithProviders(<ExtractLab />);
    await screen.findByText('Tier-1 Deterministic Fast Path');
    const [docBox] = screen.getAllByRole('textbox');
    const ticketBox = screen.getByPlaceholderText(/Paste a support ticket/);
    await user.clear(docBox as HTMLElement);
    await user.clear(ticketBox);
    expect(docBox).toHaveValue('');
    expect(ticketBox).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Extract Structured Fields' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Classify & Route Ticket/ })).toBeDisabled();
  });

  it('classifies a ticket the visitor types', async () => {
    const { user, store } = renderWithProviders(<ExtractLab />);
    await screen.findByText('Tier-1 Deterministic Fast Path');
    const box = screen.getByPlaceholderText(/Paste a support ticket/);
    await user.clear(box);
    await user.type(box, 'My order has not been delivered and tracking is stuck');
    await user.click(screen.getByRole('button', { name: /Classify & Route Ticket/ }));
    await waitFor(() => expect(store.getState().extract.ticketHistory).toHaveLength(2));
    const expected = runClassifyTicket('My order has not been delivered and tracking is stuck');
    expect(screen.getByText(expected.category)).toBeInTheDocument();
  });
});
