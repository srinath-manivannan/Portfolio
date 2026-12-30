import { describe, expect, it } from 'vitest';
import { chooseVoice, DEEPER_PITCH, type VoiceInfo } from '@/features/portfolio/voiceChoice';

const v = (name: string, lang: string): VoiceInfo => ({ name, lang });

describe('choosing the voice for the character', () => {
  it('Windows: takes Ravi, the Indian English man, not Heera who is listed first', () => {
    const choice = chooseVoice([
      v('Microsoft Heera - English (India)', 'en-IN'),
      v('Microsoft Ravi - English (India)', 'en-IN'),
      v('Microsoft David - English (United States)', 'en-US'),
      v('Microsoft Zira - English (United States)', 'en-US'),
    ]);
    expect(choice.voice?.name).toBe('Microsoft Ravi - English (India)');
    expect(choice).toMatchObject({ male: true, pitch: 1 });
  });

  it('Edge: takes Prabhat, its natural Indian English man', () => {
    const choice = chooseVoice([
      v('Microsoft Neerja Online (Natural) - English (India)', 'en-IN'),
      v('Microsoft Guy Online (Natural) - English (United States)', 'en-US'),
      v('Microsoft Prabhat Online (Natural) - English (India)', 'en-IN'),
    ]);
    expect(choice.voice?.name).toContain('Prabhat');
    expect(choice.male).toBe(true);
  });

  it('Mac and iPhone: takes Rishi (Indian English) before Daniel (British) and Samantha', () => {
    const choice = chooseVoice([v('Samantha', 'en-US'), v('Daniel', 'en-GB'), v('Rishi', 'en-IN'), v('Lekha', 'hi-IN')]);
    expect(choice.voice?.name).toBe('Rishi');
    expect(chooseVoice([v('Samantha', 'en-US'), v('Daniel', 'en-GB')]).voice?.name).toBe('Daniel');
  });

  it('Chrome on a laptop: takes "Google UK English Male", never "Female"', () => {
    const choice = chooseVoice([
      v('Google US English', 'en-US'),
      v('Google UK English Female', 'en-GB'),
      v('Google UK English Male', 'en-GB'),
      v('Google हिन्दी', 'hi-IN'),
    ]);
    expect(choice.voice?.name).toBe('Google UK English Male');
    expect(choice.male).toBe(true);
    // "Female" contains the letters "male" and must not count as a man's voice.
    expect(chooseVoice([v('Google UK English Female', 'en-GB')]).male).toBe(false);
  });

  it("Android voice codes: knows Google's two Indian English men", () => {
    const choice = chooseVoice([v('en-in-x-ena-network', 'en_IN'), v('en-in-x-end-network', 'en_IN'), v('en-us-x-sfg-local', 'en_US')]);
    expect(choice.voice?.name).toBe('en-in-x-end-network');
    expect(choice.male).toBe(true);
  });

  it('a phone that offers one unnamed voice per language: Indian English, read a little deeper', () => {
    // What many Android phones give a web page. Nothing says whether it is a man or a woman.
    const choice = chooseVoice([v('English United States', 'en_US'), v('English India', 'en_IN'), v('हिन्दी भारत', 'hi_IN')]);
    expect(choice.voice?.name).toBe('English India');
    expect(choice.male).toBe(false);
    expect(choice.pitch).toBe(DEEPER_PITCH);
    expect(DEEPER_PITCH).toBeGreaterThanOrEqual(0.8);
    expect(DEEPER_PITCH).toBeLessThan(1);
  });

  it('prefers a man in any English over a woman in Indian English', () => {
    const choice = chooseVoice([v('Microsoft Heera - English (India)', 'en-IN'), v('Microsoft Mark - English (United States)', 'en-US')]);
    expect(choice.voice?.name).toContain('Mark');
  });

  it('among men, the order is Indian, British, American, then any other English', () => {
    const all = [v('Microsoft William - English (Australia)', 'en-AU'), v('Microsoft David', 'en-US'), v('Microsoft George', 'en-GB'), v('Microsoft Ravi', 'en-IN')];
    expect(chooseVoice(all).voice?.name).toBe('Microsoft Ravi');
    expect(chooseVoice(all.slice(0, 3)).voice?.name).toBe('Microsoft George');
    expect(chooseVoice(all.slice(0, 2)).voice?.name).toBe('Microsoft David');
    expect(chooseVoice(all.slice(0, 1)).voice?.name).toContain('William');
  });

  it('never picks a voice of another language, even a man: it would read English badly', () => {
    const choice = chooseVoice([v('Microsoft Hemant - Hindi (India)', 'hi-IN'), v('Google Deutsch', 'de-DE'), v('Thomas', 'fr-FR')]);
    expect(choice.voice).toBeNull();
    expect(choice.male).toBe(false);
  });

  it('with no voices at all there is nothing to pick', () => {
    expect(chooseVoice([])).toEqual({ voice: null, male: false, pitch: DEEPER_PITCH });
  });

  it('gives back the very voice object it was given, so the browser accepts it', () => {
    const ravi = v('Microsoft Ravi', 'en-IN');
    expect(chooseVoice([v('Zira', 'en-US'), ravi]).voice).toBe(ravi);
  });
});
