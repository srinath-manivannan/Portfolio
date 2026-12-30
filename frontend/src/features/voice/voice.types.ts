import type { ServedBy } from '@/shared/honesty/runMode';

export interface VoiceToolCall {
  tool: string;
  args: Record<string, string | number | boolean | null>;
  status: string;
  resultCount: number;
  latencyMs: number;
}

export interface VoiceTurnResponse {
  transcript: string;
  detectedLanguage: string;
  reply: string;
  speechLocale: string;
  toolCalls: VoiceToolCall[];
  suggestedRoute: string | null;
  telemetry: {
    serverTurnMs: number;
    targetTtfaMs: number;
    bargeInTargetMs: number;
    costSavingsPercent: number;
    baselineCostPerMinUsd: number;
    optimizedCostPerMinUsd: number;
  };
  /** Set by the client: who actually served this result. */
  servedBy?: ServedBy;
}
