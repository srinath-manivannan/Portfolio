import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  Grid2,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Box as BoxIcon, QrCode, Ruler } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  checkSkuFit,
  loadWarehouseLayout,
  selectRack,
  setHeatmapMode,
} from '@/features/warehouse/warehouseSlice';
import { WarehouseBlueprint2D } from '@/features/warehouse/WarehouseBlueprint2D';
import { QrLabelModal } from '@/features/warehouse/QrLabelModal';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LoadingPanel } from '@/shared/components/StateFeedback';

const WarehouseCanvas3D = lazy(() => import('@/features/warehouse/WarehouseCanvas3D'));

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function WarehouseLab() {
  const dispatch = useAppDispatch();
  const { layout, selectedRackId, fitResult, heatmapMode, fitStatus } = useAppSelector(
    (s) => s.warehouse,
  );
  const [cameraPreset, setCameraPreset] = useState<'iso' | 'aisle' | 'top'>('iso');
  const [qrOpen, setQrOpen] = useState(false);
  const [webgl, setWebgl] = useState(false);

  const [skuName, setSkuName] = useState('OnePlus Nord CE4 Cartons');
  const [lengthCm, setLengthCm] = useState(42);
  const [widthCm, setWidthCm] = useState(30);
  const [heightCm, setHeightCm] = useState(24);
  const [weightKg, setWeightKg] = useState(4.5);
  const [quantity, setQuantity] = useState(12);

  useEffect(() => {
    setWebgl(hasWebGL());
    void dispatch(loadWarehouseLayout());
  }, [dispatch]);

  const racks = layout?.racks ?? [];
  const activeRack = racks.find((r) => r.id === selectedRackId) ?? racks[0];

  if (!activeRack) {
    return <LoadingPanel rows={3} />;
  }

  const safeNum = (raw: string, fallback: number) => {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const handleFitCheck = () => {
    void dispatch(
      checkSkuFit({
        skuName: skuName.trim() || 'Sample SKU',
        lengthCm: Math.max(2, Number.isFinite(lengthCm) ? lengthCm : 42),
        widthCm: Math.max(2, Number.isFinite(widthCm) ? widthCm : 30),
        heightCm: Math.max(2, Number.isFinite(heightCm) ? heightCm : 24),
        weightKg: Math.max(0.2, Number.isFinite(weightKg) ? weightKg : 4.5),
        quantity: Math.max(1, Number.isFinite(quantity) ? quantity : 12),
      }),
    );
  };

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 3 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={2}
        >
          <Box>
            <Typography variant="h5">Interactive 2D → 3D Warehouse Layout Planner</Typography>
            <Typography variant="body2" color="text.secondary">
              {layout.facility} · Overall Utilization {layout.overallUtilizationPct}% ({layout.totalUsedL.toLocaleString()} / {layout.totalCapacityL.toLocaleString()} L)
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <FormControlLabel
              control={
                <Switch
                  checked={heatmapMode}
                  onChange={(_, checked) => dispatch(setHeatmapMode(checked))}
                />
              }
              label={<Typography variant="caption" className="mono">Heatmap</Typography>}
            />
            <ToggleButtonGroup
              size="small"
              exclusive
              value={cameraPreset}
              onChange={(_, v: 'iso' | 'aisle' | 'top' | null) => v && setCameraPreset(v)}
            >
              <ToggleButton value="iso">Iso</ToggleButton>
              <ToggleButton value="aisle">Aisle</ToggleButton>
              <ToggleButton value="top">Top</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>
      </Paper>

      <Grid2 container spacing={2.5}>
        <Grid2 size={{ xs: 12, lg: 8 }}>
          <Paper sx={{ p: 2 }}>
            {webgl ? (
              <ErrorBoundary fallbackTitle="3D viewport fallback active">
                <Suspense fallback={<LoadingPanel rows={2} />}>
                  <WarehouseCanvas3D
                    racks={racks}
                    selectedRackId={activeRack.id}
                    recommendedRackId={fitResult?.recommendedRackId ?? null}
                    heatmapMode={heatmapMode}
                    cameraPreset={cameraPreset}
                    onSelectRack={(id) => dispatch(selectRack(id))}
                  />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <Alert severity="info" sx={{ mb: 1.5 }}>
                WebGL is unavailable in this browser context — use the interactive 2D Blueprint below.
              </Alert>
            )}
            <Box mt={2}>
              <WarehouseBlueprint2D
                racks={racks}
                selectedRackId={activeRack.id}
                recommendedRackId={fitResult?.recommendedRackId ?? null}
                onSelectRack={(id) => dispatch(selectRack(id))}
              />
            </Box>
          </Paper>
        </Grid2>

        <Grid2 size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2.5}>
            <Paper sx={{ p: 2.5 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Stack direction="row" spacing={1} alignItems="center">
                    <BoxIcon size={17} color="#10B981" />
                    <Typography variant="subtitle1" fontWeight={700}>
                      Rack {activeRack.id}
                    </Typography>
                  </Stack>
                  <Chip size="small" label={activeRack.zone} />
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  Current Stock: {activeRack.skuSample}
                </Typography>
                <Box>
                  <Stack direction="row" justifyContent="space-between" mb={0.5}>
                    <Typography variant="caption" className="mono">
                      Volume {activeRack.volumeUtilizationPct}%
                    </Typography>
                    <Typography variant="caption" className="mono" color="primary.main">
                      {activeRack.availableVolumeL} L free
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, activeRack.volumeUtilizationPct)}
                    sx={{ height: 6, borderRadius: 4 }}
                  />
                </Box>
                <Button
                  variant="outlined"
                  startIcon={<QrCode size={16} />}
                  onClick={() => setQrOpen(true)}
                >
                  Generate QR Bin Label
                </Button>
              </Stack>
            </Paper>

            <Paper sx={{ p: 2.5 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Ruler size={17} color="#818CF8" />
                  <Typography variant="subtitle1" fontWeight={700}>
                    Volumetric SKU Fit Checker
                  </Typography>
                </Stack>
                <TextField
                  label="SKU Name"
                  size="small"
                  value={skuName}
                  onChange={(e) => setSkuName(e.target.value)}
                />
                <Grid2 container spacing={1}>
                  <Grid2 size={4}>
                    <TextField label="L (cm)" type="number" size="small" value={lengthCm} onChange={(e) => setLengthCm(safeNum(e.target.value, 2))} />
                  </Grid2>
                  <Grid2 size={4}>
                    <TextField label="W (cm)" type="number" size="small" value={widthCm} onChange={(e) => setWidthCm(safeNum(e.target.value, 2))} />
                  </Grid2>
                  <Grid2 size={4}>
                    <TextField label="H (cm)" type="number" size="small" value={heightCm} onChange={(e) => setHeightCm(safeNum(e.target.value, 2))} />
                  </Grid2>
                </Grid2>
                <Grid2 container spacing={1}>
                  <Grid2 size={6}>
                    <TextField label="Weight (kg)" type="number" size="small" fullWidth value={weightKg} onChange={(e) => setWeightKg(safeNum(e.target.value, 0.2))} />
                  </Grid2>
                  <Grid2 size={6}>
                    <TextField label="Quantity" type="number" size="small" fullWidth value={quantity} onChange={(e) => setQuantity(safeNum(e.target.value, 1))} />
                  </Grid2>
                </Grid2>
                <Button variant="contained" onClick={handleFitCheck} disabled={fitStatus === 'loading'}>
                  Compute Optimal Rack
                </Button>
                {fitResult && (
                  <Alert severity={fitResult.fitsAnywhere ? 'success' : 'warning'}>
                    {fitResult.fitsAnywhere
                      ? `Best fit: ${fitResult.recommendedRackId} (${fitResult.requiredVolumeL} L / ${fitResult.requiredWeightKg} kg total). Highlighted in green!`
                      : `No single rack fits ${fitResult.requiredVolumeL} L — split shipment across bays.`}
                  </Alert>
                )}
              </Stack>
            </Paper>
          </Stack>
        </Grid2>
      </Grid2>

      <QrLabelModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title={`Bin ${activeRack.id} · ${activeRack.zone}`}
        subtitle={`Capacity ${activeRack.maxVolumeL} L · Max ${activeRack.maxWeightKg} kg`}
        payload={
          fitResult?.recommendedRackId === activeRack.id && fitResult.qrPayload
            ? fitResult.qrPayload
            : activeRack.qrPayload
        }
      />
    </Stack>
  );
}
