import { describe, expect, it } from 'vitest';
import { getWarehouseLayout } from '@/shared/demo/warehouseEngine';
import { buildRackCsv, csvText } from '@/features/warehouse/warehouseCsv';

describe('csvText', () => {
  it('quotes a plain value', () => {
    expect(csvText('Zone A · Mobiles')).toBe('"Zone A · Mobiles"');
  });

  it('doubles a quote inside the value', () => {
    expect(csvText('15" laptops')).toBe('"15"" laptops"');
  });

  it.each(['=SUM(A1:A9)', '+1+1', '-2+3', '@cmd', '\tx'])(
    'stops a spreadsheet from reading %j as a formula',
    (value) => {
      expect(csvText(value)).toBe(`"'${value}"`);
    },
  );

  it('keeps a comma inside one cell', () => {
    expect(csvText('TVs, 55 inch')).toBe('"TVs, 55 inch"');
  });
});

describe('buildRackCsv', () => {
  const racks = getWarehouseLayout().racks;

  it('has one header line and one line per rack', () => {
    const lines = buildRackCsv(racks).split('\n');
    expect(lines).toHaveLength(racks.length + 1);
    expect(lines[0]).toBe(
      'RackID,Zone,X,Z,Levels,UsedVolumeL,MaxVolumeL,VolumePct,UsedWeightKg,MaxWeightKg,WeightPct,SampleSKU',
    );
  });

  it('writes the numbers of each rack unchanged', () => {
    const first = racks[0];
    if (!first) throw new Error('the sample layout has no racks');
    const line = buildRackCsv(racks).split('\n')[1] ?? '';
    expect(line.startsWith(`"${first.id}","${first.zone}",${first.x},${first.z},${first.levels},`)).toBe(true);
    expect(line).toContain(`,${first.usedVolumeL},${first.maxVolumeL},${first.volumeUtilizationPct},`);
    expect(line.endsWith(`"${first.skuSample}"`)).toBe(true);
  });

  it('every line has the same number of cells as the header', () => {
    const lines = buildRackCsv(racks).split('\n');
    const cells = (line: string): number => line.match(/("([^"]|"")*"|[^,]+)(?=,|$)/g)?.length ?? 0;
    for (const line of lines) expect(cells(line)).toBe(12);
  });

  it('an empty layout gives the header only', () => {
    expect(buildRackCsv([]).split('\n')).toHaveLength(1);
  });
});
