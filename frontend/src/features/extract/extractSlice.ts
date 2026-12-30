import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { FALLBACK_SAMPLES } from '@/shared/api/fallbackEngine';
import {
  classifySupportTicket,
  extractFreightDocument,
  fetchExtractSamples,
} from '@/features/extract/extractService';
import type {
  DocumentExtractResponse,
  ExtractSamples,
  TicketClassifyResponse,
} from '@/features/extract/extract.types';
import type { RequestStatus } from '@/shared/types/portfolio.types';

interface ExtractState {
  samples: ExtractSamples;
  docResult: DocumentExtractResponse | null;
  ticketResult: TicketClassifyResponse | null;
  docStatus: RequestStatus;
  ticketStatus: RequestStatus;
  ticketHistory: Array<{ text: string; llmSaved: boolean }>;
}

const initialState: ExtractState = {
  samples: FALLBACK_SAMPLES,
  docResult: null,
  ticketResult: null,
  docStatus: 'idle',
  ticketStatus: 'idle',
  ticketHistory: [],
};

export const loadExtractSamples = createAsyncThunk(
  'extract/samples',
  async () => fetchExtractSamples(),
);

export const runDocumentExtraction = createAsyncThunk(
  'extract/document',
  async (text: string) => extractFreightDocument(text),
);

export const runTicketClassification = createAsyncThunk(
  'extract/ticket',
  async (text: string) => {
    const result = await classifySupportTicket(text);
    return { text, result };
  },
);

const extractSlice = createSlice({
  name: 'extract',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadExtractSamples.fulfilled, (state, action) => {
        if (
          Array.isArray(action.payload?.documents) &&
          action.payload.documents.length > 0 &&
          Array.isArray(action.payload?.tickets) &&
          action.payload.tickets.length > 0
        ) {
          state.samples = action.payload;
        }
      })
      .addCase(runDocumentExtraction.pending, (state) => {
        state.docStatus = 'loading';
      })
      .addCase(runDocumentExtraction.fulfilled, (state, action) => {
        state.docStatus = 'succeeded';
        state.docResult = action.payload;
      })
      .addCase(runDocumentExtraction.rejected, (state) => {
        state.docStatus = 'failed';
      })
      .addCase(runTicketClassification.pending, (state) => {
        state.ticketStatus = 'loading';
      })
      .addCase(runTicketClassification.fulfilled, (state, action) => {
        state.ticketStatus = 'succeeded';
        state.ticketResult = action.payload.result;
        state.ticketHistory.push({
          text: action.payload.text,
          llmSaved: action.payload.result.llmCallSaved,
        });
      })
      .addCase(runTicketClassification.rejected, (state) => {
        state.ticketStatus = 'failed';
      });
  },
});

export default extractSlice.reducer;
