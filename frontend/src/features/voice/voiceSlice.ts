import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { sendVoiceTurn, type VoiceTurnPayload } from '@/features/voice/voiceService';
import type { VoiceTurnResponse } from '@/features/voice/voice.types';
import type { RequestStatus } from '@/shared/types/portfolio.types';

interface VoiceState {
  turns: VoiceTurnResponse[];
  lastBargeInMs: number | null;
  status: RequestStatus;
  error: string | null;
}

const initialState: VoiceState = {
  turns: [],
  lastBargeInMs: null,
  status: 'idle',
  error: null,
};

export const submitVoiceTurn = createAsyncThunk(
  'voice/turn',
  async (payload: VoiceTurnPayload) => sendVoiceTurn(payload),
);

const voiceSlice = createSlice({
  name: 'voice',
  initialState,
  reducers: {
    recordBargeIn(state, action: PayloadAction<number>) {
      state.lastBargeInMs = action.payload;
    },
    clearVoiceTurns(state) {
      state.turns = [];
      state.lastBargeInMs = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitVoiceTurn.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(submitVoiceTurn.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.turns.push(action.payload);
      })
      .addCase(submitVoiceTurn.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'Voice turn failed.';
      });
  },
});

export const { recordBargeIn, clearVoiceTurns } = voiceSlice.actions;
export default voiceSlice.reducer;
