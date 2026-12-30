import { Box, Stack, Typography, useTheme } from '@mui/material';
import { formatPercent, wilsonInterval } from '@/features/metrics/stats';
import type { PassRate } from '@/features/metrics/metricsData';

interface RangeBarProps {
  before?: PassRate;
  after: PassRate;
}

interface RowProps {
  label: string;
  rate: PassRate;
  color: string;
}

function RangeRow({ label, rate, color }: RowProps) {
  const ci = wilsonInterval(rate.passed, rate.total);
  return (
    <Stack direction="row" spacing={1.5} alignItems="center">
      <Typography
        variant="caption"
        className="mono"
        color="text.secondary"
        sx={{ width: 52, flexShrink: 0 }}
      >
        {label}
      </Typography>
      <Box
        sx={{
          position: 'relative',
          flexGrow: 1,
          height: 14,
          borderRadius: 7,
          bgcolor: 'action.hover',
          overflow: 'hidden',
        }}
      >
        <Box
          data-testid="range-band"
          sx={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${ci.low * 100}%`,
            width: `${(ci.high - ci.low) * 100}%`,
            bgcolor: color,
            opacity: 0.28,
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            top: 1,
            bottom: 1,
            left: `calc(${ci.rate * 100}% - 2px)`,
            width: 4,
            borderRadius: 2,
            bgcolor: color,
          }}
        />
      </Box>
      <Typography
        variant="caption"
        className="mono"
        color="text.primary"
        sx={{ width: { xs: 112, sm: 168 }, flexShrink: 0, textAlign: 'right' }}
      >
        {formatPercent(ci.rate, 1)} · {formatPercent(ci.low)}–{formatPercent(ci.high)}
      </Typography>
    </Stack>
  );
}

/**
 * Shows a pass rate with its 95% confidence range, before and after.
 * The thin mark is the measured rate; the band is where the true rate likely sits.
 */
export function RangeBar({ before, after }: RangeBarProps) {
  const theme = useTheme();
  const afterCi = wilsonInterval(after.passed, after.total);
  const beforeCi = before ? wilsonInterval(before.passed, before.total) : null;
  const summary = [
    beforeCi
      ? `Before: ${formatPercent(beforeCi.rate, 1)}, 95% confidence range ${formatPercent(beforeCi.low)} to ${formatPercent(beforeCi.high)}.`
      : '',
    `After: ${formatPercent(afterCi.rate, 1)}, 95% confidence range ${formatPercent(afterCi.low)} to ${formatPercent(afterCi.high)}.`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Box role="img" aria-label={summary} sx={{ py: 0.5 }}>
      <Stack spacing={0.8}>
        {before && <RangeRow label="Before" rate={before} color={theme.palette.secondary.main} />}
        <RangeRow label="After" rate={after} color={theme.palette.primary.main} />
      </Stack>
      <Typography variant="caption" color="text.secondary" display="block" mt={0.6}>
        Mark = measured rate on {after.total} test cases. Band = 95% confidence range.
      </Typography>
    </Box>
  );
}
