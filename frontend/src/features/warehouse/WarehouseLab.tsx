import { lazy, Suspense, useEffect, useState } from 'react';
import { Alert, Box, Button, Grid2, Paper, Stack, Typography } from '@mui/material';
import { Box as BoxIcon } from 'lucide-react';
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
import { QrLabelModal } from '@/features/warehouse/QrLabelModal';
import { RackInspector } from '@/features/warehouse/RackInspector';
import { SkuFitChecker } from '@/features/warehouse/SkuFitChecker';
import { WarehouseBlueprint2D } from '@/features/warehouse/WarehouseBlueprint2D';
import type { WarehouseCameraPreset } from '@/features/warehouse/WarehouseCanvas3D';
import { WarehouseToolbar, type WarehouseViewOptions } from '@/features/warehouse/WarehouseToolbar';
import { buildRackCsv } from '@/features/warehouse/warehouseCsv';
import { downloadTextFile } from '@/shared/browser/downloadTextFile';
import type { FitCheckInput } from '@/features/warehouse/warehouse.types';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { LoadingPanel } from '@/shared/components/StateFeedback';
import { useDeviceTier } from '@/three/quality/useDeviceTier';
import { useStageActive } from '@/three/quality/useStageActive';

const WarehouseCanvas3D = lazy(() => import('@/features/warehouse/WarehouseCanvas3D'));

/** The rack added by the "Add Rack" button. */
const OVERFLOW_RACK = {
  zone: 'Zone D · Overflow',
  levels: 3,
  maxVolumeL: 1800,
  maxWeightKg: 420,
  skuSample: 'Overflow Electronics Bay',
};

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
  const [placedMessage, setPlacedMessage] = useState<string | null>(null);
  // The 3D view starts by itself on capable devices. Weak devices, and visitors who asked
  // for less motion or less data, get the 2D plan and a button to switch 3D on.
  const { settings: quality, canStart3d } = useDeviceTier();
  const [asked3d, setAsked3d] = useState(false);
  const show3d = canStart3d && (quality.autoStart || asked3d);
  const { ref: stageRef, active: stageActive } = useStageActive<HTMLDivElement>();

  useEffect(() => {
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

  const view: WarehouseViewOptions = { showAmr, heatmapMode, showLabels, cameraPreset };
  const handleViewChange = (change: Partial<WarehouseViewOptions>): void => {
    if (change.showAmr !== undefined) setShowAmr(change.showAmr);
    if (change.showLabels !== undefined) setShowLabels(change.showLabels);
    if (change.cameraPreset !== undefined) setCameraPreset(change.cameraPreset);
    if (change.heatmapMode !== undefined) dispatch(setHeatmapMode(change.heatmapMode));
  };

  const handleFitCheck = (input: FitCheckInput): void => {
    setPlacedMessage(null);
    void dispatch(checkSkuFit(input));
  };

  const handlePlaceStock = (): void => {
    if (!fitResult?.recommendedRackId) return;
    dispatch(
      commitSkuToRack({
        rackId: fitResult.recommendedRackId,
        volumeL: fitResult.requiredVolumeL,
        weightKg: fitResult.requiredWeightKg,
        skuName: fitResult.skuName,
      }),
    );
    setPlacedMessage(
      `Placed ${fitResult.quantity}× ${fitResult.skuName} into ${fitResult.recommendedRackId}. Its volume and weight bars now include this stock.`,
    );
  };

  return (
    <Stack spacing={2.5}>
      <WarehouseToolbar
        layout={layout}
        zoneFilter={zoneFilter}
        onZoneFilter={setZoneFilter}
        view={view}
        onViewChange={handleViewChange}
        show3d={show3d}
        onAddRack={() => dispatch(addCustomRack(OVERFLOW_RACK))}
        onExportCsv={() => downloadTextFile('warehouse-layout.csv', buildRackCsv(allRacks), 'text/csv;charset=utf-8')}
        onReset={() => {
          setPlacedMessage(null);
          dispatch(resetWarehouseLayout());
        }}
      />

      <Grid2 container spacing={2.5}>
        <Grid2 size={{ xs: 12, lg: 8 }}>
          <Paper sx={{ p: 2 }} ref={stageRef}>
            {show3d ? (
              <ErrorBoundary fallbackTitle="The 3D view could not start. The 2D plan below does everything.">
                <Suspense fallback={<LoadingPanel rows={2} />}>
                  <WarehouseCanvas3D
                    racks={racks}
                    selectedRackId={activeRack.id}
                    recommendedRackId={fitResult?.recommendedRackId ?? null}
                    heatmapMode={heatmapMode}
                    showAmr={showAmr}
                    showLabels={showLabels}
                    cameraPreset={cameraPreset}
                    quality={quality}
                    active={stageActive}
                    onSelectRack={(id) => dispatch(selectRack(id))}
                  />
                </Suspense>
              </ErrorBoundary>
            ) : canStart3d ? (
              <Alert
                severity="info"
                sx={{
                  mb: 1.5,
                  flexWrap: { xs: 'wrap', sm: 'nowrap' },
                  '& .MuiAlert-action': { pl: { xs: 4.5, sm: 2 }, ml: { xs: 0, sm: 'auto' }, pt: { xs: 0, sm: 0.5 } },
                }}
                action={
                  <Button
                    color="inherit"
                    size="small"
                    variant="outlined"
                    startIcon={<BoxIcon size={14} />}
                    onClick={() => setAsked3d(true)}
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    View in 3D
                  </Button>
                }
              >
                The 2D plan below does everything. The 3D view is heavier, so it waits for you to switch it on.
              </Alert>
            ) : (
              <Alert severity="info" sx={{ mb: 1.5 }}>
                This browser cannot show 3D (WebGL is unavailable). The 2D plan below does everything.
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
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: { xs: 'block', md: 'none' }, mt: 1 }}
              >
                On a small screen, swipe the plan sideways to see every rack.
              </Typography>
            </Box>
          </Paper>
        </Grid2>

        <Grid2 size={{ xs: 12, lg: 4 }}>
          <Stack spacing={2.5}>
            <RackInspector
              rack={activeRack}
              onMove={(dx, dz) => dispatch(moveRack({ id: activeRack.id, dx, dz }))}
              onDelete={() => dispatch(removeCustomRack(activeRack.id))}
              onOpenQr={() => setQrOpen(true)}
            />
            <SkuFitChecker
              result={fitResult}
              busy={fitStatus === 'loading'}
              placedMessage={placedMessage}
              onCheck={handleFitCheck}
              onPlace={handlePlaceStock}
              onSelectRack={(id) => dispatch(selectRack(id))}
            />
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
