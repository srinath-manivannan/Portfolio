import type { ServedBy } from '@/shared/honesty/runMode';

export interface VoiceToolCall {
  tool: string;
  args: Record<string, string | number | boolean | null>;
  status: string;
  /** How many records the tool returned; null when the tool returns a fixed answer. */
  resultCount: number | null;
  /** Measured where the tool ran (server or browser). */
  latencyMs: number;
}

export interface VoiceTurnResponse {
  transcript: string;
  detectedLanguage: string;
  reply: string;
  speechLocale: string;
  toolCalls: VoiceToolCall[];
  suggestedRoute: string | null;
  /** Time for the whole turn, measured where it ran. */
  turnMs: number;
  /** Figures from the production agent built at work. Not measured by this demo. */
  productionFigures: {
    targetTtfaMs: number;
    bargeInTargetMs: number;
    costSavingsPercent: number;
  };
  /** Set by the client: who actually served this result. */
  servedBy?: ServedBy;
}
