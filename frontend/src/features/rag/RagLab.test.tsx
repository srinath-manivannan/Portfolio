import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const net = vi.hoisted(() => ({ live: false, post: vi.fn() }));
vi.mock('@/shared/api/httpClient', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/api/httpClient')>()),
  isStaticDemoMode: () => !net.live,
  ensureBackendChecked: async () => net.live,
  queuedPost: net.post,
}));

import { runRag } from '@/shared/demo/ragEngine';
import { renderWithProviders } from '@/test/render';
import RagLab from './RagLab';

const FIRST_SAMPLE = 'How fast is Srinath’s voice agent and how much cost did it save?';

beforeEach(() => {
  net.live = false;
  net.post.mockReset();
});

describe('Question-answer demo without a backend', () => {
  it('answers the first sample on open, from retrieved passages, and says no AI model was used', async () => {
    renderWithProviders(<RagLab />);
    const expected = runRag(FIRST_SAMPLE, false, 3);
    expect(await screen.findByText('ANSWER BUILT FROM THE RETRIEVED FACTS · NO AI MODEL')).toBeInTheDocument();
    expect(screen.getByText('Runs in your browser')).toBeInTheDocument();
    expect(screen.getByText('simulated route: openai-primary')).toBeInTheDocument();
    expect(screen.getByText(`Retrieval X-Ray (Top-${expected.chunks.length} Chunks)`)).toBeInTheDocument();
    for (const chunk of expected.chunks) {
      expect(screen.getByText(`[${chunk.citation}] ${chunk.id}`)).toBeInTheDocument();
    }
    expect(screen.getByText(/· measured$/)).toBeInTheDocument();
  });

  it('the outage switch reroutes to the backup and explains that it is a drill', async () => {
    const { user } = renderWithProviders(<RagLab />);
    await screen.findByText('simulated route: openai-primary');
    await user.click(screen.getByRole('checkbox', { name: 'Simulate OpenAI Outage' }));
    expect(await screen.findByText('simulated route: gemini-failover')).toBeInTheDocument();
    expect(screen.getByText(/Failover drill:/)).toBeInTheDocument();
    // Still no model: the label must not claim a live provider.
    expect(screen.queryByText(/^provider:/)).not.toBeInTheDocument();
    expect(screen.queryByText('Live AI')).not.toBeInTheDocument();
  });

  it('says it does not know instead of answering from an unrelated passage', async () => {
    const { user } = renderWithProviders(<RagLab />);
    await screen.findByText('simulated route: openai-primary');
    const box = screen.getByRole('textbox');
    await user.clear(box);
    await user.type(box, 'who won the world cup{Enter}');
    expect(await screen.findByText('NOTHING RELEVANT FOUND · NO AI MODEL ASKED')).toBeInTheDocument();
    expect(screen.getByText(/I could not find that in Srinath's project notes/)).toBeInTheDocument();
    expect(screen.getByText('No passage scored high enough')).toBeInTheDocument();
    expect(screen.queryByText(/Top-\d Chunks/)).not.toBeInTheDocument();
  });

  it('a sample question fills the box and asks it; Clear removes the answers', async () => {
    const { user, store } = renderWithProviders(<RagLab />);
    await screen.findByText('simulated route: openai-primary');
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();

    const sample = 'What did Srinath build at Poorvika Mobiles and Haulxp (Uddlo)?';
    await user.click(screen.getByText(sample));
    await waitFor(() => expect(store.getState().rag.history).toHaveLength(2));
    expect(screen.getByRole('textbox')).toHaveValue(sample);

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(store.getState().rag.history).toHaveLength(0);
    expect(screen.queryByText(/Retrieval X-Ray/)).not.toBeInTheDocument();
  });

  it('does not ask an empty question', async () => {
    const { user, store } = renderWithProviders(<RagLab />);
    await screen.findByText('simulated route: openai-primary');
    await user.clear(screen.getByRole('textbox'));
    await user.click(screen.getByRole('button', { name: 'Ask RAG' }));
    expect(store.getState().rag.history).toHaveLength(1);
  });
});

describe('Question-answer demo with the API answering', () => {
  it('says "Live AI" and names the provider only when the server reports a real model', async () => {
    net.live = true;
    net.post.mockResolvedValue({
      ok: true,
      data: {
        ...runRag(FIRST_SAMPLE, false, 3),
        answer: 'The voice agent answers in under 500 ms [1].',
        generationMode: 'live-openai',
        providerUsed: 'openai-primary',
      },
    });
    renderWithProviders(<RagLab />);
    expect(await screen.findByText('Live AI')).toBeInTheDocument();
    expect(screen.getByText('ANSWER WRITTEN BY A LIVE AI MODEL')).toBeInTheDocument();
    expect(screen.getByText('provider: openai-primary')).toBeInTheDocument();
    expect(screen.getByText('The voice agent answers in under 500 ms [1].')).toBeInTheDocument();
  });

  it('says "no AI model" when the server answered with its rule engine', async () => {
    net.live = true;
    net.post.mockResolvedValue({ ok: true, data: runRag(FIRST_SAMPLE, false, 3) });
    renderWithProviders(<RagLab />);
    expect(await screen.findByText('Live API · no AI model')).toBeInTheDocument();
    expect(screen.getByText('ANSWER BUILT FROM THE RETRIEVED FACTS · NO AI MODEL')).toBeInTheDocument();
  });
});
