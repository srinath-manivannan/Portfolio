/**
 * Warehouse layout figures and the volume and weight fit check.
 * TypeScript port of `backend/src/app/features/warehouse/service.py`.
 */
import type {
  FitCheckInput,
  FitCheckResponse,
  WarehouseLayout,
} from '@/features/warehouse/warehouse.types';
import { DEMO_DATA } from './demoData';
import { pyRound } from './pyNumbers';

/** Python prints a whole float as "30.0"; JavaScript prints "30". QR texts must be equal. */
function pyFloatText(value: number): string {
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

export function getWarehouseLayout(): WarehouseLayout {
  const { facility, dimensionsM, racks } = DEMO_DATA.warehouse;
  let totalCapacityL = 0;
  let totalUsedL = 0;
  const detailed = racks.map((rack) => {
    totalCapacityL += rack.maxVolumeL;
    totalUsedL += rack.usedVolumeL;
    return {
      ...rack,
      volumeUtilizationPct: pyRound((rack.usedVolumeL / rack.maxVolumeL) * 100, 1),
      weightUtilizationPct: pyRound((rack.usedWeightKg / rack.maxWeightKg) * 100, 1),
      availableVolumeL: pyRound(rack.maxVolumeL - rack.usedVolumeL, 1),
      availableWeightKg: pyRound(rack.maxWeightKg - rack.usedWeightKg, 1),
      qrPayload: `WH-CHN|${rack.id}|${rack.zone}|VOL:${rack.maxVolumeL}L`,
    };
  });
  return {
    facility,
    dimensionsM,
    totalCapacityL,
    totalUsedL,
    overallUtilizationPct: pyRound((totalUsedL / totalCapacityL) * 100, 1),
    racks: detailed,
  };
}

export function runFitCheck(input: FitCheckInput): FitCheckResponse {
  const unitVolumeL = (input.lengthCm * input.widthCm * input.heightCm) / 1000;
  const requiredVolumeL = pyRound(unitVolumeL * input.quantity, 2);
  const requiredWeightKg = pyRound(input.weightKg * input.quantity, 2);

  const evaluations = DEMO_DATA.warehouse.racks.map((rack) => {
    const availableVolume = rack.maxVolumeL - rack.usedVolumeL;
    const availableWeight = rack.maxWeightKg - rack.usedWeightKg;
    const projected = pyRound(((rack.usedVolumeL + requiredVolumeL) / rack.maxVolumeL) * 100, 1);
    return {
      rackId: rack.id,
      zone: rack.zone,
      fits: availableVolume >= requiredVolumeL && availableWeight >= requiredWeightKg,
      availableVolumeL: pyRound(availableVolume, 1),
      availableWeightKg: pyRound(availableWeight, 1),
      projectedUtilizationPct: Math.min(projected, 100),
      headroomL: pyRound(availableVolume - requiredVolumeL, 1),
    };
  });

  // The rack that ends up least full; equal racks keep their order (stable sort).
  const best = evaluations
    .filter((evaluation) => evaluation.fits)
    .sort((a, b) => a.projectedUtilizationPct - b.projectedUtilizationPct)[0];
  const recommendedRackId = best?.rackId ?? null;

  return {
    skuName: input.skuName,
    quantity: input.quantity,
    requiredVolumeL,
    requiredWeightKg,
    recommendedRackId,
    fitsAnywhere: recommendedRackId !== null,
    qrPayload: recommendedRackId
      ? `WH-CHN|${recommendedRackId}|${input.skuName}|QTY:${input.quantity}|VOL:${pyFloatText(requiredVolumeL)}L`
      : null,
    evaluations,
  };
}
