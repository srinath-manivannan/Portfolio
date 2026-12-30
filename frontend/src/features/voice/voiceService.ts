import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { ensureBackendChecked, isStaticDemoMode, queuedPost } from '@/shared/api/httpClient';
import { fallbackVoiceTurn } from '@/shared/api/fallbackEngine';
import type { VoiceTurnResponse } from '@/features/voice/voice.types';

export interface VoiceTurnPayload {
  transcript: string;
  language: 'auto' | 'en' | 'ta' | 'tanglish';
}

export async function sendVoiceTurn(payload: VoiceTurnPayload): Promise<VoiceTurnResponse> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return fallbackVoiceTurn(payload.transcript, payload.language);
  }
  try {
    const res = await queuedPost<VoiceTurnPayload, VoiceTurnResponse>(
      API_ENDPOINTS.voice.turn,
      payload,
      { cancelGroup: 'voice-turn' },
    );
    if (typeof res.data?.reply !== 'string') {
      return fallbackVoiceTurn(payload.transcript, payload.language);
    }
    return res.data;
  } catch {
    return fallbackVoiceTurn(payload.transcript, payload.language);
  }
}
