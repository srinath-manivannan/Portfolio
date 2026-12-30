import type { WarehouseRack } from '@/features/warehouse/warehouse.types';

const HEADER =
  'RackID,Zone,X,Z,Levels,UsedVolumeL,MaxVolumeL,VolumePct,UsedWeightKg,MaxWeightKg,WeightPct,SampleSKU';

/**
 * One text cell of a CSV file. It is quoted, inner quotes are doubled, and a value that
 * starts like a formula gets a leading apostrophe so a spreadsheet shows it as text.
 */
export function csvText(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** The racks as CSV text: one header line, then one line per rack. */
export function buildRackCsv(racks: readonly WarehouseRack[]): string {
  const rows = racks.map((rack) =>
    [
      csvText(rack.id),
      csvText(rack.zone),
      rack.x,
      rack.z,
      rack.levels,
      rack.usedVolumeL,
      rack.maxVolumeL,
      rack.volumeUtilizationPct,
      rack.usedWeightKg,
      rack.maxWeightKg,
      rack.weightUtilizationPct,
      csvText(rack.skuSample),
    ].join(','),
  );
  return [HEADER, ...rows].join('\n');
}
