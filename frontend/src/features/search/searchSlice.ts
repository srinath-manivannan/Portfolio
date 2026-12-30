import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { runMultilingualSearch, type SearchPayload } from '@/features/search/searchService';
import type { SearchResponse } from '@/features/search/search.types';
import type { RequestStatus } from '@/shared/types/portfolio.types';

interface SearchState {
  query: string;
  scope: 'catalog' | 'portfolio' | 'all';
  response: SearchResponse | null;
  status: RequestStatus;
  error: string | null;
}

const initialState: SearchState = {
  query: '20k kulla best 5g phone',
  scope: 'catalog',
  response: null,
  status: 'idle',
  error: null,
};

export const executeSearch = createAsyncThunk(
  'search/execute',
  async (payload: SearchPayload) => runMultilingualSearch(payload),
);

const searchSlice = createSlice({
  name: 'search',
  initialState,
  reducers: {
    setSearchQuery(state, action: PayloadAction<string>) {
      state.query = action.payload;
    },
    setSearchScope(state, action: PayloadAction<'catalog' | 'portfolio' | 'all'>) {
      state.scope = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(executeSearch.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(executeSearch.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.response = action.payload;
      })
      .addCase(executeSearch.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'Search failed.';
      });
  },
});

export const { setSearchQuery, setSearchScope } = searchSlice.actions;
export default searchSlice.reducer;
