import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARRIVAL_GREETING, ARRIVAL_SPEECH, POSES } from './avatarConfig';
import { useAvatarGreeting } from './useAvatarGreeting';
import { DEEPER_PITCH } from './voiceChoice';

const advance = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

function installSpeech(voices: Array<{ lang: string; name: string }> = []) {
  const spoken: Array<{
    text: string;
    lang: string;
    pitch: number;
    voice: { name: string; lang: string } | null;
    onstart?: () => void;
    onend?: () => void;
  }> = [];
  const synth = {
    cancel: vi.fn(),
    getVoices: () => voices,
    speak: vi.fn((utterance: (typeof spoken)[number]) => {
      spoken.push(utterance);
    }),
  };
  class Utterance {
    lang = '';
    rate = 1;
    pitch = 1;
    voice: { name: string; lang: string } | null = null;
    onstart?: () => void;
    onend?: () => void;
    onerror?: () => void;
    constructor(public text: string) {}
  }
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: Utterance });
  return { spoken, synth };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(window, 'speechSynthesis');
  Reflect.deleteProperty(window, 'SpeechSynthesisUtterance');
});

const start = (options: { rigged?: boolean; ready?: boolean; onFallbackNavigate?: () => void } = {}) =>
  renderHook(
    (props: { ready: boolean }) =>
      useAvatarGreeting({
        rigged: options.rigged ?? true,
        ready: props.ready,
        onFallbackNavigate: options.onFallbackNavigate ?? (() => undefined),
      }),
    { initialProps: { ready: options.ready ?? true } },
  );

describe('avatar greeting', () => {
  it('waits for the character to be on screen before it arrives', () => {
    const { result, rerender } = start({ ready: false });
    advance(5000);
    expect(result.current.arriving).toBe(true);
    expect(result.current.typedText).toBe('Arriving…');

    rerender({ ready: true });
    advance(1150);
    expect(result.current.arriving).toBe(false);
    expect(result.current.activePose).toBe('wave');
    expect(result.current.greetBoost).toBe(true);
  });

  it('types the greeting letter by letter, then stops the cursor', () => {
    const { result } = start();
    advance(1150);
    advance(32 * 5);
    expect(result.current.isTyping).toBe(true);
    expect(result.current.typedText).toBe(ARRIVAL_GREETING.slice(0, 10));
    advance(32 * ARRIVAL_GREETING.length);
    expect(result.current.typedText).toBe(ARRIVAL_GREETING);
    expect(result.current.isTyping).toBe(false);
  });

  it('ends the greeting wave after a few seconds and then walks through the poses', () => {
    const { result } = start({ rigged: true });
    advance(1150);
    advance(3200);
    expect(result.current.greetBoost).toBe(false);
    // Rigged loop: wave 3.6 s, then at ease, then architect.
    advance(400);
    expect(result.current.activePose).toBe('walk');
    advance(5200);
    expect(result.current.activePose).toBe('architect');
    expect(result.current.typedText).toBe(POSES.find((pose) => pose.id === 'architect')?.message);
  });

  it('the picture-only version uses its own, slower loop', () => {
    const { result } = start({ rigged: false });
    advance(1150);
    advance(7600);
    expect(result.current.activePose).toBe('laptop');
  });

  it('a pose the visitor picks stays: the automatic loop stops', () => {
    const { result } = start();
    advance(1150);
    act(() => result.current.handleSelectPose('laptop'));
    expect(result.current.activePose).toBe('laptop');
    expect(result.current.current.label).toBe('Coding');
    expect(result.current.greetBoost).toBe(false);
    advance(60_000);
    expect(result.current.activePose).toBe('laptop');
  });

  it('picking a pose before arrival skips the arrival', () => {
    const { result } = start();
    act(() => result.current.handleSelectPose('wave'));
    expect(result.current.arriving).toBe(false);
    expect(result.current.greetBoost).toBe(true);
    advance(3200);
    expect(result.current.greetBoost).toBe(false);
    advance(10_000);
    expect(result.current.activePose).toBe('wave');
  });

  it('never speaks on its own: the voice starts only when asked', () => {
    const { spoken } = installSpeech([{ lang: 'en-IN', name: 'Indian English' }]);
    const { result } = start();
    advance(20_000);
    expect(spoken).toHaveLength(0);

    act(() => result.current.handleSelectPose('wave'));
    act(() => result.current.handleVoiceGreet());
    expect(spoken).toHaveLength(1);
    expect(spoken[0]?.text).toBe(ARRIVAL_SPEECH);
    expect(spoken[0]?.lang).toBe('en-IN');

    act(() => spoken[0]?.onstart?.());
    expect(result.current.speaking).toBe(true);
    act(() => spoken[0]?.onend?.());
    expect(result.current.speaking).toBe(false);
  });

  it("speaks with a man's voice when the device has one, at that voice's own pitch", () => {
    const { spoken } = installSpeech([
      { lang: 'en-IN', name: 'Microsoft Heera - English (India)' },
      { lang: 'en-IN', name: 'Microsoft Ravi - English (India)' },
    ]);
    const { result } = start();
    act(() => result.current.handleVoiceGreet());
    expect(spoken[0]?.voice?.name).toBe('Microsoft Ravi - English (India)');
    expect(spoken[0]?.pitch).toBe(1);
    expect(spoken[0]?.lang).toBe('en-IN');
  });

  it('on a phone that names no man\'s voice, reads the Indian English voice a little deeper', () => {
    const { spoken } = installSpeech([
      { lang: 'en_US', name: 'English United States' },
      { lang: 'en_IN', name: 'English India' },
    ]);
    const { result } = start();
    act(() => result.current.handleVoiceGreet());
    expect(spoken[0]?.voice?.name).toBe('English India');
    expect(spoken[0]?.pitch).toBe(DEEPER_PITCH);
    // The phone writes the language with an underscore; the speech request wants a hyphen.
    expect(spoken[0]?.lang).toBe('en-IN');
  });

  it('pressing the voice button again stops the speech', () => {
    const { spoken, synth } = installSpeech();
    const { result } = start();
    act(() => result.current.handleVoiceGreet());
    act(() => spoken[0]?.onstart?.());
    synth.cancel.mockClear();
    act(() => result.current.handleVoiceGreet());
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(result.current.speaking).toBe(false);
    expect(spoken).toHaveLength(1);
  });

  it('mute stops the voice at once', () => {
    const { synth } = installSpeech();
    const { result } = start();
    act(() => result.current.handleToggleMute());
    expect(result.current.muted).toBe(true);
    expect(synth.cancel).toHaveBeenCalled();
    act(() => result.current.handleToggleMute());
    expect(result.current.muted).toBe(false);
  });

  it('opens the voice demo instead when the browser has no speech voice', () => {
    const onFallbackNavigate = vi.fn();
    const { result } = start({ onFallbackNavigate });
    act(() => result.current.handleVoiceGreet());
    expect(onFallbackNavigate).toHaveBeenCalledTimes(1);
  });

  it('stops timers and speech when the page is left', () => {
    const { synth } = installSpeech();
    const { unmount } = start();
    advance(1150);
    unmount();
    expect(synth.cancel).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
