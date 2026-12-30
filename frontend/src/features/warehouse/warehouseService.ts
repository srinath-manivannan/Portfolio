import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { queuedGet, queuedPost } from '@/shared/api/httpClient';
import { FALLBACK_WAREHOUSE, fallbackFitCheck } from '@/shared/api/fallbackEngine';
import type { FitCheckInput, FitCheckResponse, WarehouseLayout } from '@/features/warehouse/warehouse.types';

export async function fetchWarehouseLayout(): Promise<WarehouseLayout> {
  try {
    const res = await queuedGet<WarehouseLayout>(API_ENDPOINTS.warehouse.layout);
    return res.data;
  } catch {
    return FALLBACK_WAREHOUSE;
  }
}

export async function runWarehouseFitCheck(input: FitCheckInput): Promise<FitCheckResponse> {
  try {
    const res = await queuedPost<FitCheckInput, FitCheckResponse>(
      API_ENDPOINTS.warehouse.fitCheck,
      input,
    );
    return res.data;
  } catch {
    return fallbackFitCheck(input);
  }
}
