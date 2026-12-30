import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { queuedPost } from '@/shared/api/httpClient';
import { fallbackVoiceTurn } from '@/shared/api/fallbackEngine';
import type { VoiceTurnResponse } from '@/features/voice/voice.types';

export interface VoiceTurnPayload {
  transcript: string;
  language: 'auto' | 'en' | 'ta' | 'tanglish';
}

export async function sendVoiceTurn(payload: VoiceTurnPayload): Promise<VoiceTurnResponse> {
  try {
    const res = await queuedPost<VoiceTurnPayload, VoiceTurnResponse>(
      API_ENDPOINTS.voice.turn,
      payload,
      { cancelGroup: 'voice-turn' },
    );
    return res.data;
  } catch {
    return fallbackVoiceTurn(payload.transcript);
  }
}
