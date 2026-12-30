/**
 * Chooses the voice that reads the hero character's lines aloud.
 *
 * The character is a man, so a man's voice is wanted. A web page cannot make a voice: it can
 * only pick one of the voices the visitor's device offers. Laptops and iPhones list several,
 * with names; many Android phones offer the page one voice per language, chosen in the
 * phone's own settings, and say nothing about it. So this is a ranking, not a guarantee:
 * a known man's voice if there is one, otherwise the best English voice, read a little
 * deeper.
 */

/** The two fields of a browser voice that the choice needs. */
export interface VoiceInfo {
  name: string;
  lang: string;
}

export interface VoiceChoice<V extends VoiceInfo> {
  voice: V | null;
  /** True when the voice is known to be a man's. */
  male: boolean;
  /** Pitch to speak with: 1 is the voice's own. */
  pitch: number;
}

/** Used for a voice that is not known to be a man's: a little deeper, still natural. */
export const DEEPER_PITCH = 0.85;

/** Men's voices that speak Indian English: Windows, Edge, Apple, and Google's Android voice codes. */
const INDIAN_MALE = /\b(ravi|prabhat|rishi)\b|en[-_]in[-_]x[-_](end|ene)\b/i;

/**
 * Men's voices in other kinds of English, by the names the systems give them.
 * Windows and Edge: David, Mark, Guy, Ryan, George, Christopher, Eric, Roger, Steffan, Andrew,
 * Brian, Thomas, William, Liam, Connor, Mitchell. Apple: Daniel, Alex, Aaron, Arthur, Fred,
 * Gordon, Oliver, Tom, Reed, Rocko, Eddy, Nathan, Evan.
 */
const OTHER_MALE =
  /\b(david|mark|guy|ryan|george|christopher|eric|roger|steffan|andrew|brian|thomas|william|liam|connor|mitchell|daniel|alex|aaron|arthur|fred|gordon|oliver|tom|reed|rocko|eddy|nathan|evan)\b/i;

/** "Male" as a word of its own. "Female" does not match: there the letters follow an "e". */
const SAYS_MALE = /\bmale\b/i;

const isEnglish = (voice: VoiceInfo): boolean => /^en([-_]|$)/i.test(voice.lang);
const isIndianEnglish = (voice: VoiceInfo): boolean => /^en[-_]in\b/i.test(voice.lang);

function isMale(voice: VoiceInfo): boolean {
  return INDIAN_MALE.test(voice.name) || SAYS_MALE.test(voice.name) || OTHER_MALE.test(voice.name);
}

/** Lower is better. Indian English first, then British, then American, then any other English. */
function accentRank(voice: VoiceInfo): number {
  if (isIndianEnglish(voice) || INDIAN_MALE.test(voice.name)) return 0;
  if (/^en[-_]gb\b/i.test(voice.lang)) return 1;
  if (/^en[-_]us\b/i.test(voice.lang)) return 2;
  return 3;
}

export function chooseVoice<V extends VoiceInfo>(voices: readonly V[]): VoiceChoice<V> {
  const english = voices.filter(isEnglish);

  const men = english.filter(isMale).sort((a, b) => accentRank(a) - accentRank(b));
  if (men[0]) return { voice: men[0], male: true, pitch: 1 };

  // No voice is known to be a man's. Take the closest accent and read it a little deeper.
  const fallback = [...english].sort((a, b) => accentRank(a) - accentRank(b))[0] ?? null;
  return { voice: fallback, male: false, pitch: DEEPER_PITCH };
}
