import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { askRagKnowledge, type RagRequestPayload } from '@/features/rag/ragService';
import type { RagResponse } from '@/features/rag/rag.types';
import type { RequestStatus } from '@/shared/types/portfolio.types';

interface RagState {
  simulateOutage: boolean;
  history: RagResponse[];
  active: RagResponse | null;
  status: RequestStatus;
  error: string | null;
}

const initialState: RagState = {
  simulateOutage: false,
  history: [],
  active: null,
  status: 'idle',
  error: null,
};

export const submitRagQuestion = createAsyncThunk(
  'rag/ask',
  async (payload: RagRequestPayload) => askRagKnowledge(payload),
);

const ragSlice = createSlice({
  name: 'rag',
  initialState,
  reducers: {
    setSimulateOutage(state, action: PayloadAction<boolean>) {
      state.simulateOutage = action.payload;
    },
    selectRagTurn(state, action: PayloadAction<number>) {
      state.active = state.history[action.payload] ?? null;
    },
    clearRagHistory(state) {
      state.history = [];
      state.active = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(submitRagQuestion.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(submitRagQuestion.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.history.push(action.payload);
        state.active = action.payload;
      })
      .addCase(submitRagQuestion.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'RAG query failed.';
      });
  },
});

export const { setSimulateOutage, selectRagTurn, clearRagHistory } = ragSlice.actions;
export default ragSlice.reducer;
