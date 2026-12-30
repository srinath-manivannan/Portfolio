import type { ServedBy } from '@/shared/honesty/runMode';

export interface WarehouseRack {
  id: string;
  zone: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  levels: number;
  maxVolumeL: number;
  usedVolumeL: number;
  maxWeightKg: number;
  usedWeightKg: number;
  skuSample: string;
  volumeUtilizationPct: number;
  weightUtilizationPct: number;
  availableVolumeL: number;
  availableWeightKg: number;
  qrPayload: string;
}

export interface WarehouseLayout {
  facility: string;
  dimensionsM: { length: number; width: number; height: number };
  totalCapacityL: number;
  totalUsedL: number;
  overallUtilizationPct: number;
  racks: WarehouseRack[];
}

export interface FitCheckInput {
  skuName: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  weightKg: number;
  quantity: number;
}

export interface FitCheckEvaluation {
  rackId: string;
  zone: string;
  fits: boolean;
  availableVolumeL: number;
  availableWeightKg: number;
  projectedUtilizationPct: number;
  headroomL: number;
}

export interface FitCheckResponse {
  skuName: string;
  quantity: number;
  requiredVolumeL: number;
  requiredWeightKg: number;
  recommendedRackId: string | null;
  fitsAnywhere: boolean;
  qrPayload: string | null;
  evaluations: FitCheckEvaluation[];
  /** Set by the client: who actually served this result. */
  servedBy?: ServedBy;
}
