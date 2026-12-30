import { Chip, Tooltip } from '@mui/material';
import { Cpu, MonitorSmartphone, Sparkles } from 'lucide-react';
import { resolveRunMode, type RunMode, type ServedBy } from '@/shared/honesty/runMode';

const MODE_ICON: Record<RunMode, JSX.Element> = {
  'live-ai': <Sparkles size={13} aria-hidden="true" />,
  'live-api': <Cpu size={13} aria-hidden="true" />,
  'in-browser': <MonitorSmartphone size={13} aria-hidden="true" />,
};

const MODE_COLOR: Record<RunMode, 'success' | 'primary' | 'secondary'> = {
  'live-ai': 'success',
  'live-api': 'primary',
  'in-browser': 'secondary',
};

interface RunModeChipProps {
  servedBy: ServedBy | undefined;
  generationMode?: string | null;
}

/** Small label that says plainly what produced the result on screen. */
export function RunModeChip({ servedBy, generationMode }: RunModeChipProps) {
  const info = resolveRunMode(servedBy, generationMode);
  return (
    <Tooltip title={info.detail} arrow>
      <Chip
        size="small"
        variant="outlined"
        color={MODE_COLOR[info.mode]}
        icon={MODE_ICON[info.mode]}
        label={info.label}
        className="mono"
        data-run-mode={info.mode}
        aria-label={`${info.label}. ${info.detail}`}
        sx={{ fontSize: '0.7rem' }}
      />
    </Tooltip>
  );
}
