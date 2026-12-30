import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { runVoiceTurn } from '@/shared/demo/voiceEngine';
import { renderWithProviders } from '@/test/render';
import VoiceLab from './VoiceLab';

beforeEach(() => {
  setBackendAvailable(false);
});

afterEach(() => {
  Reflect.deleteProperty(window, 'speechSynthesis');
  Reflect.deleteProperty(window, 'SpeechSynthesisUtterance');
  Reflect.deleteProperty(window, 'SpeechRecognition');
});

/** A stand-in for the browser's speech voice that records what it was asked to say. */
function installSpeech() {
  const spoken: { text: string; lang: string }[] = [];
  const synth = {
    cancel: vi.fn(),
    speak: vi.fn((utterance: { text: string; lang: string; onstart?: () => void }) => {
      spoken.push({ text: utterance.text, lang: utterance.lang });
      utterance.onstart?.();
    }),
  };
  class Utterance {
    lang = '';
    onstart?: () => void;
    onend?: () => void;
    onerror?: () => void;
    constructor(public text: string) {}
  }
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: Utterance });
  return { spoken, synth };
}

describe('Voice demo', () => {
  it('states up front what is real here and what belongs to the production agent', () => {
    renderWithProviders(<VoiceLab />);
    expect(screen.getByText(/A keyword router \(no model\) picks the tool/)).toBeInTheDocument();
    expect(screen.getByText(/this demo does not\.$/)).toBeInTheDocument();
    expect(screen.getByText('Idle · Ready')).toBeInTheDocument();
  });

  it('runs a scenario: shows the reply, the tool that was called and measured times', async () => {
    const { user } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByText('Tanglish · 20k Phone'));
    const expected = runVoiceTurn('20k kulla 5g phone kaattu', 'tanglish');

    expect(await screen.findByText(expected.reply)).toBeInTheDocument();
    expect(screen.getByText('lang: tanglish')).toBeInTheDocument();
    expect(screen.getByText('search_retail_catalog()')).toBeInTheDocument();
    expect(screen.getByText(/^Tool-call trace · turn took /)).toBeInTheDocument();
    const count = expected.toolCalls[0]?.resultCount;
    expect(screen.getByText(new RegExp(`· ${count} results?$`))).toBeInTheDocument();
    expect(screen.getByText('Runs in your browser')).toBeInTheDocument();
  });

  it('labels the production figures as not measured by this demo', async () => {
    const { user } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByText('EN · Uddlo TMS'));
    const note = await screen.findByText('FIGURES FROM THE PRODUCTION AGENT · NOT MEASURED HERE');
    const box = note.parentElement as HTMLElement;
    expect(within(box).getByText('TTFA ~500 ms')).toBeInTheDocument();
    expect(within(box).getByText('Barge-in <300 ms')).toBeInTheDocument();
    expect(within(box).getByText('-55% AI cost/min')).toBeInTheDocument();
  });

  it('sends what the visitor types with Enter, and offers the page the reply points to', async () => {
    const { user, store } = renderWithProviders(<VoiceLab />);
    const box = screen.getByRole('textbox');
    await user.clear(box);
    await user.type(box, 'open 3d warehouse rack planner{Enter}');
    expect(await screen.findByText('open_warehouse_planner()')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Referenced Module' })).toHaveAttribute('href', '/labs/warehouse');
    expect(store.getState().voice.turns).toHaveLength(1);

    await user.clear(box);
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(store.getState().voice.turns).toHaveLength(1);
  });

  it('speaks the reply in the language of the turn when the browser has a voice', async () => {
    const { spoken } = installSpeech();
    const { user } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByText('Tamil · Career'));
    await waitFor(() => expect(spoken).toHaveLength(1));
    expect(spoken[0]?.lang).toBe('ta-IN');
    expect(await screen.findByText('Agent speaking…')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Replay Audio' }));
    expect(spoken).toHaveLength(2);
  });

  it('barge-in stops the voice and reports the time it measured, with no made-up minimum', async () => {
    const { synth } = installSpeech();
    const { user, store } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByText('Tanglish · 20k Phone'));
    await screen.findByText('Agent speaking…');

    vi.spyOn(performance, 'now').mockReturnValue(5000);
    await user.click(screen.getByRole('button', { name: 'Barge-In Interrupt' }));
    vi.restoreAllMocks();

    expect(synth.cancel).toHaveBeenCalled();
    expect(store.getState().voice.lastBargeInMs).toBe(0);
    expect(store.getState().voice.lastBargeInTarget).toBe('speech');
    expect(screen.getByText('Speech stopped in < 0.1 ms · measured in this browser')).toBeInTheDocument();
    expect(screen.getByText('Idle · Ready')).toBeInTheDocument();
  });

  it('records no stop time when nothing was speaking: it says there is nothing to interrupt', async () => {
    installSpeech();
    const { user, store } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByRole('button', { name: 'Barge-In Interrupt' }));
    expect(store.getState().voice.lastBargeInMs).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(/Nothing is being spoken right now/);
    expect(screen.queryByText(/stopped in .* measured in this browser/)).not.toBeInTheDocument();
  });

  it('interrupting the microphone is reported as the microphone, not as speech', async () => {
    installSpeech();
    class Recognition {
      lang = '';
      interimResults = true;
      onresult?: () => void;
      onerror?: () => void;
      onend?: () => void;
      start(): void {}
      stop(): void {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: Recognition });
    const { user, store } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByRole('button', { name: 'Dictate (Mic)' }));
    expect(await screen.findByText('Listening…')).toBeInTheDocument();
    // Starting the microphone with nothing playing stops nothing, so nothing is recorded yet.
    expect(store.getState().voice.lastBargeInMs).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Barge-In Interrupt' }));
    expect(store.getState().voice.lastBargeInTarget).toBe('microphone');
    expect(screen.getByText(/^Microphone stopped in .* measured in this browser$/)).toBeInTheDocument();
    expect(screen.getByText('Idle · Ready')).toBeInTheDocument();
  });

  it('starting the microphone while the agent speaks cuts the agent off and records that stop', async () => {
    const { synth } = installSpeech();
    class Recognition {
      lang = '';
      interimResults = true;
      onresult?: () => void;
      onerror?: () => void;
      onend?: () => void;
      start(): void {}
      stop(): void {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: Recognition });
    const { user, store } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByText('EN · Uddlo TMS'));
    await screen.findByText('Agent speaking…');
    synth.cancel.mockClear();

    await user.click(screen.getByRole('button', { name: 'Dictate (Mic)' }));
    expect(synth.cancel).toHaveBeenCalled();
    expect(store.getState().voice.lastBargeInTarget).toBe('speech');
    expect(await screen.findByText('Listening…')).toBeInTheDocument();
  });

  it('explains how a turn works until the first turn, then shows the turn instead', async () => {
    const { user } = renderWithProviders(<VoiceLab />);
    const guide = screen.getByRole('region', { name: 'How one turn works' });
    expect(within(guide).getAllByRole('listitem')).toHaveLength(3);
    expect(within(guide).getByText('A router picks the tool')).toBeInTheDocument();

    await user.click(screen.getByText('EN · 3D Warehouse'));
    expect(await screen.findByText('open_warehouse_planner()')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'How one turn works' })).not.toBeInTheDocument();
  });

  it('names the language switch for screen readers', () => {
    renderWithProviders(<VoiceLab />);
    expect(screen.getByRole('group', { name: 'Speech language' })).toBeInTheDocument();
  });

  it('explains what to do when the browser has no speech recognition', async () => {
    const { user } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByRole('button', { name: 'Dictate (Mic)' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/This browser has no speech recognition/);
  });

  it('dictation: what the browser heard becomes the turn', async () => {
    installSpeech();
    const started: { lang: string }[] = [];
    class Recognition {
      lang = '';
      interimResults = true;
      onresult?: (event: { results: { transcript: string }[][] }) => void;
      onerror?: () => void;
      onend?: () => void;
      start(): void {
        started.push({ lang: this.lang });
        this.onresult?.({ results: [[{ transcript: 'tell me about uddlo tms' }]] });
        this.onend?.();
      }
      stop(): void {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: Recognition });

    const { user } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByRole('button', { name: 'தமிழ் (ta-IN)' }));
    await user.click(screen.getByRole('button', { name: 'Dictate (Mic)' }));
    expect(started).toEqual([{ lang: 'ta-IN' }]);
    expect(await screen.findByText('get_project_architecture()')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('tell me about uddlo tms');
  });

  it('says so when the microphone cannot be used', async () => {
    class Blocked {
      lang = '';
      interimResults = true;
      onerror?: () => void;
      start(): void {
        this.onerror?.();
      }
      stop(): void {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: Blocked });
    const { user } = renderWithProviders(<VoiceLab />);
    await user.click(screen.getByRole('button', { name: 'Dictate (Mic)' }));
    expect(await screen.findByText(/The microphone could not be used/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dictate (Mic)' })).toBeInTheDocument();
  });
});
