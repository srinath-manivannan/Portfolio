import { Box, Button, Chip, IconButton, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Box as BoxIcon, QrCode, Trash2 } from 'lucide-react';
import type { WarehouseRack } from '@/features/warehouse/warehouse.types';

interface Props {
  rack: WarehouseRack;
  /** Moves the rack by this many metres across (dx) and down (dz) the floor. */
  onMove: (dx: number, dz: number) => void;
  onDelete: () => void;
  onOpenQr: () => void;
}

const STEP_M = 0.6;

/** The selected rack: how full it is, buttons to move it, and its QR bin label. */
export function RackInspector({ rack, onMove, onDelete, onOpenQr }: Props) {
  const isCustom = rack.id.startsWith('R-D');
  return (
    <Paper sx={{ p: 2.5 }}>
      <Stack spacing={1.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
          <Stack direction="row" spacing={1} alignItems="center">
            <BoxIcon size={17} color="#059669" aria-hidden />
            <Typography variant="subtitle1" component="h3" fontWeight={700}>
              Rack {rack.id}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Chip size="small" label={rack.zone} />
            {isCustom && (
              <IconButton size="small" color="error" aria-label="Delete custom rack" onClick={onDelete}>
                <Trash2 size={15} />
              </IconButton>
            )}
          </Stack>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {rack.skuSample} · {rack.levels} shelf tiers · ({rack.x}m, {rack.z}m)
        </Typography>
        <Box>
          <Stack direction="row" justifyContent="space-between" mb={0.4}>
            <Typography variant="caption" className="mono">Volume {rack.volumeUtilizationPct}%</Typography>
            <Typography variant="caption" className="mono" color="primary.main">{rack.availableVolumeL} L free</Typography>
          </Stack>
          <LinearProgress
            variant="determinate"
            aria-label={`Volume used in rack ${rack.id}`}
            value={Math.min(100, rack.volumeUtilizationPct)}
            sx={{ height: 6, borderRadius: 4 }}
          />
        </Box>
        <Box>
          <Stack direction="row" justifyContent="space-between" mb={0.4}>
            <Typography variant="caption" className="mono">Weight {rack.weightUtilizationPct}%</Typography>
            <Typography variant="caption" className="mono" color="secondary.main">{rack.availableWeightKg} kg free</Typography>
          </Stack>
          <LinearProgress
            color="secondary"
            variant="determinate"
            aria-label={`Weight used in rack ${rack.id}`}
            value={Math.min(100, rack.weightUtilizationPct)}
            sx={{ height: 6, borderRadius: 4 }}
          />
        </Box>
        <Stack direction="row" justifyContent="space-between" alignItems="center" pt={0.5}>
          <Typography variant="caption" className="mono" color="text.secondary" id="rack-move-label">
            Move this rack:
          </Typography>
          <Stack direction="row" spacing={0.4} role="group" aria-labelledby="rack-move-label">
            <IconButton size="small" onClick={() => onMove(-STEP_M, 0)} aria-label="Move rack left"><ArrowLeft size={14} /></IconButton>
            <IconButton size="small" onClick={() => onMove(0, -STEP_M)} aria-label="Move rack up"><ArrowUp size={14} /></IconButton>
            <IconButton size="small" onClick={() => onMove(0, STEP_M)} aria-label="Move rack down"><ArrowDown size={14} /></IconButton>
            <IconButton size="small" onClick={() => onMove(STEP_M, 0)} aria-label="Move rack right"><ArrowRight size={14} /></IconButton>
          </Stack>
        </Stack>
        <Button variant="outlined" startIcon={<QrCode size={16} />} onClick={onOpenQr}>
          Generate QR Bin Label
        </Button>
      </Stack>
    </Paper>
  );
}
