import { Box, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import type { Theme } from '@mui/material/styles';
import type { MetricSystem } from '@/features/metrics/metricsData';
import { RangeBar } from '@/features/metrics/RangeBar';

/**
 * Below this width the table is shown as stacked blocks: four columns do not fit a phone
 * without cutting the last one off.
 */
const STACK_BELOW = 'md' as const;

/**
 * Turns the table into stacked blocks on a narrow screen. The header row stays in the page
 * for screen readers (hidden from sight only), and every element keeps an explicit table
 * role, because a browser drops table meaning once `display` is changed.
 */
const stackedOnNarrowScreens = (theme: Theme) => ({
  [theme.breakpoints.down(STACK_BELOW)]: {
    display: 'block',
    '& thead': {
      position: 'absolute',
      width: '1px',
      height: '1px',
      overflow: 'hidden',
      clip: 'rect(0 0 0 0)',
      whiteSpace: 'nowrap',
    },
    '& tbody': { display: 'block' },
    '& tbody tr': {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      columnGap: theme.spacing(2),
      rowGap: theme.spacing(0.9),
      padding: theme.spacing(1.8, 0),
      borderTop: `1px solid ${theme.palette.divider}`,
    },
    '& tbody tr:first-of-type': { borderTop: 0, paddingTop: 0 },
    '& tbody tr:last-of-type': { paddingBottom: 0 },
    '& tbody th, & tbody td': { display: 'block', border: 0, padding: 0 },
    '& tbody th, & tbody td[data-wide]': { gridColumn: '1 / -1' },
  },
});

/** Column name shown above a value when the table is stacked. Screen readers use the real header row. */
function StackedLabel({ children }: { children: string }) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      className="mono"
      sx={{
        display: { xs: 'block', [STACK_BELOW]: 'none' },
        fontSize: '0.68rem',
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        color: 'text.secondary',
        mb: 0.2,
      }}
    >
      {children}
    </Box>
  );
}

/** The figures of one system: measure, result, what it was before, and what it means. */
export function MetricsTable({ item }: { item: MetricSystem }) {
  return (
    <Table size="small" role="table" aria-label={`Figures for ${item.system}`} sx={stackedOnNarrowScreens}>
      <TableHead role="rowgroup">
        <TableRow role="row">
          <TableCell role="columnheader" sx={{ width: '22%' }}>Measure</TableCell>
          <TableCell role="columnheader" sx={{ width: '20%' }}>Result</TableCell>
          <TableCell role="columnheader" sx={{ width: '20%' }}>Before</TableCell>
          <TableCell role="columnheader">What it means</TableCell>
        </TableRow>
      </TableHead>
      <TableBody role="rowgroup">
        {item.records.map((rec) => (
          <TableRow key={rec.id} role="row" sx={{ verticalAlign: 'top' }}>
            <TableCell component="th" scope="row" role="rowheader" sx={{ fontWeight: 600 }}>
              {rec.measure}
            </TableCell>
            <TableCell role="cell">
              <StackedLabel>Result</StackedLabel>
              <Typography variant="body2" className="mono" color="primary.main" fontWeight={700}>
                {rec.result}
              </Typography>
            </TableCell>
            <TableCell role="cell">
              <StackedLabel>Before</StackedLabel>
              <Typography variant="body2" className="mono" color="text.secondary">
                {rec.baseline ?? '—'}
              </Typography>
            </TableCell>
            <TableCell role="cell" data-wide>
              <Typography variant="body2" color="text.secondary">
                {rec.meaning}
              </Typography>
              {rec.after && (
                <Box mt={1.2}>
                  <RangeBar before={rec.before} after={rec.after} />
                </Box>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
