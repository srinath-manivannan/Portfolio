import { API_ENDPOINTS } from '@/shared/api/endpoints';
import { ensureBackendChecked, isStaticDemoMode, queuedGet, queuedPost } from '@/shared/api/httpClient';
import { FALLBACK_WAREHOUSE, fallbackFitCheck } from '@/shared/api/fallbackEngine';
import type { FitCheckInput, FitCheckResponse, WarehouseLayout } from '@/features/warehouse/warehouse.types';

export async function fetchWarehouseLayout(): Promise<WarehouseLayout> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return FALLBACK_WAREHOUSE;
  }
  try {
    const res = await queuedGet<WarehouseLayout>(API_ENDPOINTS.warehouse.layout);
    if (!Array.isArray(res.data?.racks) || res.data.racks.length === 0) {
      return FALLBACK_WAREHOUSE;
    }
    return res.data;
  } catch {
    return FALLBACK_WAREHOUSE;
  }
}

export async function runWarehouseFitCheck(input: FitCheckInput): Promise<FitCheckResponse> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return fallbackFitCheck(input);
  }
  try {
    const res = await queuedPost<FitCheckInput, FitCheckResponse>(
      API_ENDPOINTS.warehouse.fitCheck,
      input,
    );
    if (!Array.isArray(res.data?.evaluations)) {
      return fallbackFitCheck(input);
    }
    return res.data;
  } catch {
    return fallbackFitCheck(input);
  }
}
