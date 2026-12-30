import { useState } from 'react';
import { Alert, Box, Button, Chip, Grid2, Paper, Stack, TextField, Typography } from '@mui/material';
import { PackagePlus, Ruler } from 'lucide-react';
import type { FitCheckInput, FitCheckResponse } from '@/features/warehouse/warehouse.types';
import { RunModeChip } from '@/shared/honesty/RunModeChip';

interface Props {
  result: FitCheckResponse | null;
  busy: boolean;
  /** Shown after stock has been placed into a rack. */
  placedMessage: string | null;
  onCheck: (input: FitCheckInput) => void;
  onPlace: () => void;
  onSelectRack: (rackId: string) => void;
}

/** A number typed into a box, or the fallback when the box does not hold a number. */
function toNumber(raw: string, fallback: number): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Form that asks which rack an item fits into, by volume and weight, and shows the answer. */
export function SkuFitChecker({ result, busy, placedMessage, onCheck, onPlace, onSelectRack }: Props) {
  const [skuName, setSkuName] = useState('OnePlus Nord CE4 Cartons');
  const [lengthCm, setLengthCm] = useState(42);
  const [widthCm, setWidthCm] = useState(30);
  const [heightCm, setHeightCm] = useState(24);
  const [weightKg, setWeightKg] = useState(4.5);
  const [quantity, setQuantity] = useState(12);

  const submit = (): void => {
    onCheck({
      skuName: skuName.trim() || 'Sample SKU',
      lengthCm: Math.max(2, lengthCm),
      widthCm: Math.max(2, widthCm),
      heightCm: Math.max(2, heightCm),
      weightKg: Math.max(0.2, weightKg),
      quantity: Math.max(1, quantity),
    });
  };

  const topCandidates = (result?.evaluations ?? [])
    .filter((evaluation) => evaluation.fits)
    .sort((a, b) => a.projectedUtilizationPct - b.projectedUtilizationPct)
    .slice(0, 3);

  return (
    <Paper sx={{ p: 2.5 }}>
      <Stack spacing={1.4}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Ruler size={17} color="#4F46E5" aria-hidden />
          <Typography variant="subtitle1" component="h3" fontWeight={700}>Volumetric SKU Fit Checker</Typography>
        </Stack>
        <TextField label="SKU Name" size="small" value={skuName} onChange={(e) => setSkuName(e.target.value)} />
        <Grid2 container spacing={1}>
          <Grid2 size={4}><TextField label="L (cm)" type="number" size="small" value={lengthCm} onChange={(e) => setLengthCm(toNumber(e.target.value, 2))} /></Grid2>
          <Grid2 size={4}><TextField label="W (cm)" type="number" size="small" value={widthCm} onChange={(e) => setWidthCm(toNumber(e.target.value, 2))} /></Grid2>
          <Grid2 size={4}><TextField label="H (cm)" type="number" size="small" value={heightCm} onChange={(e) => setHeightCm(toNumber(e.target.value, 2))} /></Grid2>
        </Grid2>
        <Grid2 container spacing={1}>
          <Grid2 size={6}><TextField label="Weight (kg)" type="number" size="small" fullWidth value={weightKg} onChange={(e) => setWeightKg(toNumber(e.target.value, 0.2))} /></Grid2>
          <Grid2 size={6}><TextField label="Quantity" type="number" size="small" fullWidth value={quantity} onChange={(e) => setQuantity(toNumber(e.target.value, 1))} /></Grid2>
        </Grid2>
        <Button variant="contained" onClick={submit} disabled={busy}>
          Compute Optimal Rack
        </Button>
        {result && (
          <Stack spacing={1.2}>
            <Box>
              <RunModeChip servedBy={result.servedBy} />
            </Box>
            <Alert severity={result.fitsAnywhere ? 'success' : 'warning'}>
              {result.fitsAnywhere
                ? `Best fit: ${result.recommendedRackId} (${result.requiredVolumeL} L / ${result.requiredWeightKg} kg total). It is outlined in green in the plan.`
                : `No single rack fits ${result.requiredVolumeL} L. Add a rack or split the shipment.`}
            </Alert>
            {topCandidates.length > 0 && (
              <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap role="group" aria-label="Racks that fit, least full first">
                {topCandidates.map((candidate) => (
                  <Chip
                    key={candidate.rackId}
                    size="small"
                    clickable
                    variant="outlined"
                    className="mono"
                    label={`${candidate.rackId} → ${candidate.projectedUtilizationPct}%`}
                    aria-label={`Select rack ${candidate.rackId}: ${candidate.projectedUtilizationPct}% full after this stock`}
                    onClick={() => onSelectRack(candidate.rackId)}
                  />
                ))}
              </Stack>
            )}
            {result.fitsAnywhere && result.recommendedRackId && (
              <Button size="small" variant="outlined" color="primary" startIcon={<PackagePlus size={15} />} onClick={onPlace}>
                Place Stock into {result.recommendedRackId}
              </Button>
            )}
          </Stack>
        )}
        {placedMessage && <Alert severity="info">{placedMessage}</Alert>}
      </Stack>
    </Paper>
  );
}
