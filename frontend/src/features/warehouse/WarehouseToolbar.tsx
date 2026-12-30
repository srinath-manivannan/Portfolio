import {
  Box,
  Button,
  Chip,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { Download, Plus, RotateCcw } from 'lucide-react';
import type { WarehouseCameraPreset } from '@/features/warehouse/WarehouseCanvas3D';
import type { WarehouseLayout } from '@/features/warehouse/warehouse.types';

export const ZONE_FILTERS = ['All', 'Zone A', 'Zone B', 'Zone C'] as const;

export interface WarehouseViewOptions {
  /** Draw the robot's pick path. Used by the 2D plan and the 3D view. */
  showAmr: boolean;
  /** 3D only: colour each rack by how full it is. */
  heatmapMode: boolean;
  /** 3D only: name tags above the racks. */
  showLabels: boolean;
  /** 3D only: where the camera stands. */
  cameraPreset: WarehouseCameraPreset;
}

interface Props {
  layout: WarehouseLayout;
  zoneFilter: string;
  onZoneFilter: (zone: string) => void;
  view: WarehouseViewOptions;
  onViewChange: (change: Partial<WarehouseViewOptions>) => void;
  /** The 3D view is on screen, so its own options are offered. */
  show3d: boolean;
  onAddRack: () => void;
  onExportCsv: () => void;
  onReset: () => void;
}

function OptionSwitch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <FormControlLabel
      control={<Switch size="small" checked={checked} onChange={(_, on) => onChange(on)} />}
      label={<Typography variant="caption" className="mono">{label}</Typography>}
    />
  );
}

/** Title, layout actions, totals, the zone filter and the view options of the warehouse demo. */
export function WarehouseToolbar({
  layout,
  zoneFilter,
  onZoneFilter,
  view,
  onViewChange,
  show3d,
  onAddRack,
  onExportCsv,
  onReset,
}: Props) {
  const totalWeightKg = Math.round(layout.racks.reduce((sum, rack) => sum + rack.usedWeightKg, 0));
  return (
    <Paper sx={{ p: 2.5 }}>
      <Stack spacing={2}>
        <Stack
          direction={{ xs: 'column', lg: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', lg: 'center' }}
          spacing={2}
        >
          <Box>
            <Typography variant="h5" component="h2">3D Warehouse Layout Planner</Typography>
            <Typography variant="body2" color="text.secondary">
              Sample warehouse: {layout.facility}. Pick a rack in the plan, check where an item fits by volume
              and weight, and print a QR bin label.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button size="small" variant="contained" startIcon={<Plus size={14} />} onClick={onAddRack}>
              Add Rack
            </Button>
            <Button size="small" variant="outlined" startIcon={<Download size={14} />} onClick={onExportCsv}>
              Export CSV
            </Button>
            <Button size="small" variant="outlined" color="inherit" startIcon={<RotateCcw size={14} />} onClick={onReset}>
              Reset
            </Button>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap alignItems="center">
            <Chip size="small" color="primary" className="mono" label={`Cap ${layout.totalCapacityL.toLocaleString()} L`} />
            <Chip size="small" variant="outlined" className="mono" label={`Used ${layout.overallUtilizationPct}%`} />
            <Chip size="small" variant="outlined" className="mono" label={`Load ${totalWeightKg.toLocaleString()} kg`} />
            <Chip size="small" variant="outlined" className="mono" label={`${layout.racks.length} Racks`} />
            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap role="group" aria-label="Show zone">
              {ZONE_FILTERS.map((zone) => (
                <Chip
                  key={zone}
                  size="small"
                  clickable
                  label={zone}
                  aria-pressed={zoneFilter === zone}
                  color={zoneFilter === zone ? 'secondary' : 'default'}
                  variant={zoneFilter === zone ? 'filled' : 'outlined'}
                  onClick={() => onZoneFilter(zone)}
                />
              ))}
            </Stack>
          </Stack>

          <Stack direction="row" spacing={1.2} alignItems="center" flexWrap="wrap" useFlexGap role="group" aria-label="View options">
            <OptionSwitch label="Robot path" checked={view.showAmr} onChange={(on) => onViewChange({ showAmr: on })} />
            {show3d && (
              <>
                <OptionSwitch label="Heatmap" checked={view.heatmapMode} onChange={(on) => onViewChange({ heatmapMode: on })} />
                <OptionSwitch label="Labels" checked={view.showLabels} onChange={(on) => onViewChange({ showLabels: on })} />
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  aria-label="3D camera angle"
                  value={view.cameraPreset}
                  onChange={(_, preset: WarehouseCameraPreset | null) => preset && onViewChange({ cameraPreset: preset })}
                >
                  <ToggleButton value="iso">Iso</ToggleButton>
                  <ToggleButton value="aisle">Aisle</ToggleButton>
                  <ToggleButton value="top">Top</ToggleButton>
                  <ToggleButton value="tour">Tour</ToggleButton>
                </ToggleButtonGroup>
              </>
            )}
          </Stack>
        </Stack>
      </Stack>
    </Paper>
  );
}
