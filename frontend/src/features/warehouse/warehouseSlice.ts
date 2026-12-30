import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { FALLBACK_WAREHOUSE } from '@/shared/api/fallbackEngine';
import { fetchWarehouseLayout, runWarehouseFitCheck } from '@/features/warehouse/warehouseService';
import type { FitCheckInput, FitCheckResponse, WarehouseLayout } from '@/features/warehouse/warehouse.types';
import type { RequestStatus } from '@/shared/types/portfolio.types';

interface WarehouseState {
  layout: WarehouseLayout;
  selectedRackId: string;
  fitResult: FitCheckResponse | null;
  heatmapMode: boolean;
  loadStatus: RequestStatus;
  fitStatus: RequestStatus;
  error: string | null;
}

const initialState: WarehouseState = {
  layout: FALLBACK_WAREHOUSE,
  selectedRackId: 'R-A2',
  fitResult: null,
  heatmapMode: true,
  loadStatus: 'idle',
  fitStatus: 'idle',
  error: null,
};

export const loadWarehouseLayout = createAsyncThunk(
  'warehouse/layout',
  async () => fetchWarehouseLayout(),
);

export const checkSkuFit = createAsyncThunk(
  'warehouse/fitCheck',
  async (input: FitCheckInput) => runWarehouseFitCheck(input),
);

const warehouseSlice = createSlice({
  name: 'warehouse',
  initialState,
  reducers: {
    selectRack(state, action: PayloadAction<string>) {
      state.selectedRackId = action.payload;
    },
    setHeatmapMode(state, action: PayloadAction<boolean>) {
      state.heatmapMode = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadWarehouseLayout.pending, (state) => {
        state.loadStatus = 'loading';
      })
      .addCase(loadWarehouseLayout.fulfilled, (state, action) => {
        state.loadStatus = 'succeeded';
        if (Array.isArray(action.payload?.racks) && action.payload.racks.length > 0) {
          state.layout = action.payload;
        }
      })
      .addCase(checkSkuFit.pending, (state) => {
        state.fitStatus = 'loading';
        state.error = null;
      })
      .addCase(checkSkuFit.fulfilled, (state, action) => {
        state.fitStatus = 'succeeded';
        state.fitResult = action.payload;
        if (action.payload.recommendedRackId) {
          state.selectedRackId = action.payload.recommendedRackId;
        }
      })
      .addCase(checkSkuFit.rejected, (state, action) => {
        state.fitStatus = 'failed';
        state.error = action.error.message ?? 'Fit check failed.';
      });
  },
});

export const { selectRack, setHeatmapMode } = warehouseSlice.actions;
export default warehouseSlice.reducer;
