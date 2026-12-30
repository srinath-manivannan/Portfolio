import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { FALLBACK_WAREHOUSE } from '@/shared/api/fallbackEngine';
import { fetchWarehouseLayout, runWarehouseFitCheck } from '@/features/warehouse/warehouseService';
import type {
  FitCheckInput,
  FitCheckResponse,
  WarehouseLayout,
  WarehouseRack,
} from '@/features/warehouse/warehouse.types';
import type { RequestStatus } from '@/shared/types/portfolio.types';

interface WarehouseState {
  initialLayout: WarehouseLayout;
  layout: WarehouseLayout;
  selectedRackId: string;
  fitResult: FitCheckResponse | null;
  heatmapMode: boolean;
  loadStatus: RequestStatus;
  fitStatus: RequestStatus;
  error: string | null;
}

const cloneLayout = (src: WarehouseLayout): WarehouseLayout => ({
  ...src,
  dimensionsM: { ...src.dimensionsM },
  racks: src.racks.map((r) => ({ ...r })),
});

function recomputeTotals(layout: WarehouseLayout): void {
  let cap = 0;
  let used = 0;
  for (const r of layout.racks) {
    r.availableVolumeL = Math.max(0, Number((r.maxVolumeL - r.usedVolumeL).toFixed(1)));
    r.availableWeightKg = Math.max(0, Number((r.maxWeightKg - r.usedWeightKg).toFixed(1)));
    r.volumeUtilizationPct = Math.min(100, Number(((r.usedVolumeL / Math.max(1, r.maxVolumeL)) * 100).toFixed(1)));
    r.weightUtilizationPct = Math.min(100, Number(((r.usedWeightKg / Math.max(1, r.maxWeightKg)) * 100).toFixed(1)));
    r.qrPayload = `WH-CHN|${r.id}|${r.zone}|${r.maxVolumeL}L|USED:${r.usedVolumeL}L`;
    cap += r.maxVolumeL;
    used += r.usedVolumeL;
  }
  layout.totalCapacityL = Math.round(cap);
  layout.totalUsedL = Math.round(used);
  layout.overallUtilizationPct = cap > 0 ? Number(((used / cap) * 100).toFixed(1)) : 0;
}

const initialState: WarehouseState = {
  initialLayout: cloneLayout(FALLBACK_WAREHOUSE),
  layout: cloneLayout(FALLBACK_WAREHOUSE),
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
    moveRack(state, action: PayloadAction<{ id: string; dx: number; dz: number }>) {
      const rack = state.layout.racks.find((r) => r.id === action.payload.id);
      if (!rack) return;
      rack.x = Number(Math.max(-7.6, Math.min(7.0, rack.x + action.payload.dx)).toFixed(2));
      rack.z = Number(Math.max(-4.2, Math.min(3.8, rack.z + action.payload.dz)).toFixed(2));
    },
    addCustomRack(
      state,
      action: PayloadAction<{
        zone: string;
        levels: number;
        maxVolumeL: number;
        maxWeightKg: number;
        skuSample: string;
      }>,
    ) {
      const customIdx = state.layout.racks.filter((r) => r.id.startsWith('R-D')).length + 1;
      const id = `R-D${customIdx}`;
      const colX = -5.5 + ((customIdx - 1) % 4) * 3.4;
      const rowZ = 3.5;
      const newRack: WarehouseRack = {
        id,
        zone: action.payload.zone,
        x: Math.min(6.8, colX),
        z: rowZ,
        width: 2.5,
        depth: 1.4,
        height: Number((0.9 + action.payload.levels * 0.65).toFixed(2)),
        levels: action.payload.levels,
        maxVolumeL: action.payload.maxVolumeL,
        usedVolumeL: Math.round(action.payload.maxVolumeL * 0.12),
        maxWeightKg: action.payload.maxWeightKg,
        usedWeightKg: Math.round(action.payload.maxWeightKg * 0.1),
        skuSample: action.payload.skuSample,
        volumeUtilizationPct: 12,
        weightUtilizationPct: 10,
        availableVolumeL: Math.round(action.payload.maxVolumeL * 0.88),
        availableWeightKg: Math.round(action.payload.maxWeightKg * 0.9),
        qrPayload: `WH-CHN|${id}|${action.payload.zone}|${action.payload.maxVolumeL}L`,
      };
      state.layout.racks.push(newRack);
      recomputeTotals(state.layout);
      state.selectedRackId = id;
    },
    removeCustomRack(state, action: PayloadAction<string>) {
      if (!action.payload.startsWith('R-D')) return;
      state.layout.racks = state.layout.racks.filter((r) => r.id !== action.payload);
      recomputeTotals(state.layout);
      state.selectedRackId = state.layout.racks[0]?.id ?? '';
    },
    commitSkuToRack(
      state,
      action: PayloadAction<{ rackId: string; volumeL: number; weightKg: number; skuName: string }>,
    ) {
      const rack = state.layout.racks.find((r) => r.id === action.payload.rackId);
      if (!rack) return;
      rack.usedVolumeL = Math.min(
        rack.maxVolumeL,
        Number((rack.usedVolumeL + action.payload.volumeL).toFixed(1)),
      );
      rack.usedWeightKg = Math.min(
        rack.maxWeightKg,
        Number((rack.usedWeightKg + action.payload.weightKg).toFixed(1)),
      );
      rack.skuSample = action.payload.skuName;
      recomputeTotals(state.layout);
      state.selectedRackId = rack.id;
    },
    resetWarehouseLayout(state) {
      state.layout = cloneLayout(state.initialLayout);
      state.fitResult = null;
      state.selectedRackId = state.layout.racks[1]?.id ?? state.layout.racks[0]?.id ?? 'R-A2';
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
          state.initialLayout = cloneLayout(action.payload);
          state.layout = cloneLayout(action.payload);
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

export const {
  selectRack,
  setHeatmapMode,
  moveRack,
  addCustomRack,
  removeCustomRack,
  commitSkuToRack,
  resetWarehouseLayout,
} = warehouseSlice.actions;
export default warehouseSlice.reducer;
