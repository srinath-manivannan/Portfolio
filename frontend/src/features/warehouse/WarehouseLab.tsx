import { lazy, Suspense, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  Grid2,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box as BoxIcon,
  Download,
  PackagePlus,
  Plus,
  QrCode,
  RotateCcw,
  Ruler,
  Trash2,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  addCustomRack,
  checkSkuFit,
  commitSkuToRack,
  loadWarehouseLayout,
  moveRack,
  removeCustomRack,
  resetWarehouseLayout,
  selectRack,
  setHeatmapMode,
} from '@/features/warehouse/warehouseSlice';
import { WarehouseBlueprint2D } from '@/features/warehouse/WarehouseBlueprint2D';
import { QrLabelModal } from '@/features/warehouse/QrLabelModal';
import type { WarehouseCameraPreset } from '@/features/warehouse/WarehouseCanvas3D';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LoadingPanel } from '@/shared/components/StateFeedback';
import { RunModeChip } from '@/shared/honesty/RunModeChip';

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
  const [cameraPreset, setCameraPreset] = useState<WarehouseCameraPreset>('iso');
  const [zoneFilter, setZoneFilter] = useState<string>('All');
  const [showAmr, setShowAmr] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [qrOpen, setQrOpen] = useState(false);
  const [webgl, setWebgl] = useState(false);
  const [allocatedMsg, setAllocatedMsg] = useState<string | null>(null);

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

  const allRacks = layout?.racks ?? [];
  const racks =
    zoneFilter === 'All'
      ? allRacks
      : allRacks.filter((r) => r.zone.toLowerCase().startsWith(zoneFilter.toLowerCase()));
  const activeRack = allRacks.find((r) => r.id === selectedRackId) ?? allRacks[0];

  if (!activeRack) {
    return <LoadingPanel rows={3} />;
  }

  const totalWeightKg = Math.round(allRacks.reduce((sum, r) => sum + r.usedWeightKg, 0));
  const safeNum = (raw: string, fallback: number) => {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const handleFitCheck = () => {
    setAllocatedMsg(null);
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

  const handlePlaceStock = () => {
    if (!fitResult?.recommendedRackId) return;
    dispatch(
      commitSkuToRack({
        rackId: fitResult.recommendedRackId,
        volumeL: fitResult.requiredVolumeL,
        weightKg: fitResult.requiredWeightKg,
        skuName: fitResult.skuName,
      }),
    );
    setAllocatedMsg(
      `Placed ${fitResult.quantity}× ${fitResult.skuName} into ${fitResult.recommendedRackId} — 3D cartons & utilization updated live!`,
    );
  };

  const handleExportCsv = () => {
    const header = 'RackID,Zone,X,Z,Levels,UsedVolumeL,MaxVolumeL,VolumePct,UsedWeightKg,MaxWeightKg,WeightPct,SampleSKU';
    const rows = allRacks.map(
      (r) =>
        `${r.id},"${r.zone}",${r.x},${r.z},${r.levels},${r.usedVolumeL},${r.maxVolumeL},${r.volumeUtilizationPct},${r.usedWeightKg},${r.maxWeightKg},${r.weightUtilizationPct},"${r.skuSample}"`,
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'warehouse-digital-twin-manifest.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const topCandidates = (fitResult?.evaluations ?? [])
    .filter((e) => e.fits)
    .sort((a, b) => a.projectedUtilizationPct - b.projectedUtilizationPct)
    .slice(0, 3);

  return (
    <Stack spacing={2.5}>
      {/* Digital-Twin Command Ribbon */}
      <Paper sx={{ p: 2.5 }}>
        <Stack spacing={2}>
          <Stack
            direction={{ xs: 'column', lg: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', lg: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="h5">3D Warehouse Digital Twin &amp; Slot Optimizer</Typography>
              <Typography variant="body2" color="text.secondary">
                {layout.facility} · Industrial pallet racking, live AMR forklift pick-path, carton allocation &amp; CAD blueprint.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="contained"
                startIcon={<Plus size={14} />}
                onClick={() =>
                  dispatch(
                    addCustomRack({
                      zone: 'Zone D · Overflow',
                      levels: 3,
                      maxVolumeL: 1800,
                      maxWeightKg: 420,
                      skuSample: 'Overflow Electronics Bay',
                    }),
                  )
                }
              >
                Add Rack
              </Button>
              <Button size="small" variant="outlined" startIcon={<Download size={14} />} onClick={handleExportCsv}>
                Export CSV
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<RotateCcw size={14} />}
                onClick={() => {
                  setAllocatedMsg(null);
                  dispatch(resetWarehouseLayout());
                }}
              >
                Reset
              </Button>
            </Stack>
          </Stack>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center" justifyContent="space-between">
            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap alignItems="center">
              <Chip size="small" color="primary" className="mono" label={`Cap ${layout.totalCapacityL.toLocaleString()} L`} />
              <Chip size="small" variant="outlined" className="mono" label={`Used ${layout.overallUtilizationPct}%`} />
              <Chip size="small" variant="outlined" className="mono" label={`Load ${totalWeightKg.toLocaleString()} kg`} />
              <Chip size="small" variant="outlined" className="mono" label={`${allRacks.length} Racks`} />
              {['All', 'Zone A', 'Zone B', 'Zone C'].map((z) => (
                <Chip
                  key={z}
                  size="small"
                  clickable
                  label={z}
                  color={zoneFilter === z ? 'secondary' : 'default'}
                  variant={zoneFilter === z ? 'filled' : 'outlined'}
                  onClick={() => setZoneFilter(z)}
                />
              ))}
            </Stack>

            <Stack direction="row" spacing={1.2} alignItems="center" flexWrap="wrap" useFlexGap>
              <FormControlLabel
                control={<Switch size="small" checked={heatmapMode} onChange={(_, c) => dispatch(setHeatmapMode(c))} />}
                label={<Typography variant="caption" className="mono">Heatmap</Typography>}
              />
              <FormControlLabel
                control={<Switch size="small" checked={showAmr} onChange={(_, c) => setShowAmr(c)} />}
                label={<Typography variant="caption" className="mono">AMR Bot</Typography>}
              />
              <FormControlLabel
                control={<Switch size="small" checked={showLabels} onChange={(_, c) => setShowLabels(c)} />}
                label={<Typography variant="caption" className="mono">Labels</Typography>}
              />
              <ToggleButtonGroup
                size="small"
                exclusive
                value={cameraPreset}
                onChange={(_, v: WarehouseCameraPreset | null) => v && setCameraPreset(v)}
              >
                <ToggleButton value="iso">Iso</ToggleButton>
                <ToggleButton value="aisle">Aisle</ToggleButton>
                <ToggleButton value="top">Top</ToggleButton>
                <ToggleButton value="tour">Tour</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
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
                    showAmr={showAmr}
                    showLabels={showLabels}
                    cameraPreset={cameraPreset}
                    onSelectRack={(id) => dispatch(selectRack(id))}
                  />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <Alert severity="info" sx={{ mb: 1.5 }}>
                WebGL is unavailable — use the interactive 2D CAD Blueprint below.
              </Alert>
            )}
            <Box mt={2}>
              <WarehouseBlueprint2D
                racks={racks}
                selectedRackId={activeRack.id}
                recommendedRackId={fitResult?.recommendedRackId ?? null}
                showAmr={showAmr}
                onSelectRack={(id) => dispatch(selectRack(id))}
              />
            </Box>
          </Paper>
        </Grid2>

        <Grid2 size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2.5}>
            {/* Selected Rack Digital-Twin Inspector */}
            <Paper sx={{ p: 2.5 }}>
              <Stack spacing={1.5}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Stack direction="row" spacing={1} alignItems="center">
                    <BoxIcon size={17} color="#059669" />
                    <Typography variant="subtitle1" fontWeight={700}>
                      Rack {activeRack.id}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Chip size="small" label={activeRack.zone} />
                    {activeRack.id.startsWith('R-D') && (
                      <IconButton
                        size="small"
                        color="error"
                        aria-label="Delete custom rack"
                        onClick={() => dispatch(removeCustomRack(activeRack.id))}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    )}
                  </Stack>
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {activeRack.skuSample} · {activeRack.levels} shelf tiers · ({activeRack.x}m, {activeRack.z}m)
                </Typography>
                <Box>
                  <Stack direction="row" justifyContent="space-between" mb={0.4}>
                    <Typography variant="caption" className="mono">Volume {activeRack.volumeUtilizationPct}%</Typography>
                    <Typography variant="caption" className="mono" color="primary.main">{activeRack.availableVolumeL} L free</Typography>
                  </Stack>
                  <LinearProgress variant="determinate" value={Math.min(100, activeRack.volumeUtilizationPct)} sx={{ height: 6, borderRadius: 4 }} />
                </Box>
                <Box>
                  <Stack direction="row" justifyContent="space-between" mb={0.4}>
                    <Typography variant="caption" className="mono">Weight {activeRack.weightUtilizationPct}%</Typography>
                    <Typography variant="caption" className="mono" color="secondary.main">{activeRack.availableWeightKg} kg free</Typography>
                  </Stack>
                  <LinearProgress color="secondary" variant="determinate" value={Math.min(100, activeRack.weightUtilizationPct)} sx={{ height: 6, borderRadius: 4 }} />
                </Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center" pt={0.5}>
                  <Typography variant="caption" className="mono" color="text.secondary">Nudge 2D/3D:</Typography>
                  <Stack direction="row" spacing={0.4}>
                    <IconButton size="small" onClick={() => dispatch(moveRack({ id: activeRack.id, dx: -0.6, dz: 0 }))} aria-label="Move rack left"><ArrowLeft size={14} /></IconButton>
                    <IconButton size="small" onClick={() => dispatch(moveRack({ id: activeRack.id, dx: 0, dz: -0.6 }))} aria-label="Move rack up"><ArrowUp size={14} /></IconButton>
                    <IconButton size="small" onClick={() => dispatch(moveRack({ id: activeRack.id, dx: 0, dz: 0.6 }))} aria-label="Move rack down"><ArrowDown size={14} /></IconButton>
                    <IconButton size="small" onClick={() => dispatch(moveRack({ id: activeRack.id, dx: 0.6, dz: 0 }))} aria-label="Move rack right"><ArrowRight size={14} /></IconButton>
                  </Stack>
                </Stack>
                <Button variant="outlined" startIcon={<QrCode size={16} />} onClick={() => setQrOpen(true)}>
                  Generate QR Bin Label
                </Button>
              </Stack>
            </Paper>

            {/* Volumetric SKU Fit Checker + Live 3D Carton Allocation */}
            <Paper sx={{ p: 2.5 }}>
              <Stack spacing={1.4}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Ruler size={17} color="#4F46E5" />
                  <Typography variant="subtitle1" fontWeight={700}>Volumetric SKU Fit Checker</Typography>
                </Stack>
                <TextField label="SKU Name" size="small" value={skuName} onChange={(e) => setSkuName(e.target.value)} />
                <Grid2 container spacing={1}>
                  <Grid2 size={4}><TextField label="L (cm)" type="number" size="small" value={lengthCm} onChange={(e) => setLengthCm(safeNum(e.target.value, 2))} /></Grid2>
                  <Grid2 size={4}><TextField label="W (cm)" type="number" size="small" value={widthCm} onChange={(e) => setWidthCm(safeNum(e.target.value, 2))} /></Grid2>
                  <Grid2 size={4}><TextField label="H (cm)" type="number" size="small" value={heightCm} onChange={(e) => setHeightCm(safeNum(e.target.value, 2))} /></Grid2>
                </Grid2>
                <Grid2 container spacing={1}>
                  <Grid2 size={6}><TextField label="Weight (kg)" type="number" size="small" fullWidth value={weightKg} onChange={(e) => setWeightKg(safeNum(e.target.value, 0.2))} /></Grid2>
                  <Grid2 size={6}><TextField label="Quantity" type="number" size="small" fullWidth value={quantity} onChange={(e) => setQuantity(safeNum(e.target.value, 1))} /></Grid2>
                </Grid2>
                <Button variant="contained" onClick={handleFitCheck} disabled={fitStatus === 'loading'}>
                  Compute Optimal Rack
                </Button>
                {fitResult && (
                  <Stack spacing={1.2}>
                    <Box>
                      <RunModeChip servedBy={fitResult.servedBy} />
                    </Box>
                    <Alert severity={fitResult.fitsAnywhere ? 'success' : 'warning'}>
                      {fitResult.fitsAnywhere
                        ? `Best fit: ${fitResult.recommendedRackId} (${fitResult.requiredVolumeL} L / ${fitResult.requiredWeightKg} kg total). Highlighted in green!`
                        : `No single rack fits ${fitResult.requiredVolumeL} L — add a custom rack or split shipment.`}
                    </Alert>
                    {topCandidates.length > 0 && (
                      <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
                        {topCandidates.map((c) => (
                          <Chip
                            key={c.rackId}
                            size="small"
                            clickable
                            variant="outlined"
                            className="mono"
                            label={`${c.rackId} → ${c.projectedUtilizationPct}%`}
                            onClick={() => dispatch(selectRack(c.rackId))}
                          />
                        ))}
                      </Stack>
                    )}
                    {fitResult.fitsAnywhere && fitResult.recommendedRackId && (
                      <Button
                        size="small"
                        variant="outlined"
                        color="primary"
                        startIcon={<PackagePlus size={15} />}
                        onClick={handlePlaceStock}
                      >
                        Place Stock into {fitResult.recommendedRackId}
                      </Button>
                    )}
                  </Stack>
                )}
                {allocatedMsg && <Alert severity="info">{allocatedMsg}</Alert>}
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
