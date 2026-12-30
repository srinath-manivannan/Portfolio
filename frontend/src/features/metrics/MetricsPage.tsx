import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Button,
  Container,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { ArrowRight, FlaskConical, Info, Ruler } from 'lucide-react';
import { METRIC_SYSTEMS, type MetricSystem } from '@/features/metrics/metricsData';
import { RangeBar } from '@/features/metrics/RangeBar';
import { HonestyLegend } from '@/shared/honesty/HonestyLegend';

const READ_FIRST = [
  {
    icon: <Info size={18} aria-hidden="true" />,
    title: 'Where the numbers come from',
    body: 'Internal tests and measurements of systems I built at work. They are not independently audited, and they cannot be re-run from this site.',
  },
  {
    icon: <Ruler size={18} aria-hidden="true" />,
    title: 'Small test sets',
    body: 'Two accuracy figures use 40 test cases each. The bars show the 95% confidence range. Read them as a clear improvement, not as an exact rate.',
  },
  {
    icon: <FlaskConical size={18} aria-hidden="true" />,
    title: 'The demos on this site',
    body: 'Small rebuilds with sample data. None of the figures below is measured by a demo.',
  },
];

function SystemCard({ item }: { item: MetricSystem }) {
  const headingId = `metrics-${item.id}`;
  return (
    <Paper component="section" aria-labelledby={headingId} sx={{ p: { xs: 2.2, md: 3 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1.5}
        mb={2}
      >
        <Box>
          <Typography id={headingId} variant="h5" component="h2">
            {item.system}
          </Typography>
          <Typography variant="caption" color="primary.main" display="block">
            {item.where}
          </Typography>
          <Typography variant="caption" className="mono" color="text.secondary">
            {item.stack}
          </Typography>
        </Box>
        {item.labRoute && (
          <Button
            component={RouterLink}
            to={item.labRoute}
            size="small"
            variant="outlined"
            endIcon={<ArrowRight size={14} />}
            sx={{ flexShrink: 0 }}
          >
            Open the demo
          </Button>
        )}
      </Stack>

      <TableContainer>
        <Table size="small" aria-label={`Figures for ${item.system}`}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: '22%' }}>Measure</TableCell>
              <TableCell sx={{ width: '20%' }}>Result</TableCell>
              <TableCell sx={{ width: '20%' }}>Before</TableCell>
              <TableCell>What it means</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {item.records.map((rec) => (
              <TableRow key={rec.id} sx={{ verticalAlign: 'top' }}>
                <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                  {rec.measure}
                </TableCell>
                <TableCell>
                  <Typography variant="body2" className="mono" color="primary.main" fontWeight={700}>
                    {rec.result}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" className="mono" color="text.secondary">
                    {rec.baseline ?? '—'}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">
                    {rec.meaning}
                  </Typography>
                  {rec.after && (
                    <Box mt={1.2} sx={{ minWidth: { xs: 280, md: 0 } }}>
                      <RangeBar before={rec.before} after={rec.after} />
                    </Box>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

export default function MetricsPage() {
  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="caption" className="mono" color="primary.main">
            METRICS AND METHODS
          </Typography>
          <Typography
            variant="h2"
            component="h1"
            sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}
          >
            Every number on this site, and how to read it
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={760} mt={0.8}>
            Each figure is listed once, with what it was before and the size of the test where I
            have one. If a number has no test size, I say so with a dash.
          </Typography>
        </Box>

        <Paper component="section" aria-label="Read this first" sx={{ p: { xs: 2.2, md: 3 } }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 2, md: 3 }}>
            {READ_FIRST.map((note) => (
              <Stack key={note.title} direction="row" spacing={1.2} sx={{ flex: 1 }}>
                <Box sx={{ color: 'primary.main', mt: 0.2, display: 'flex' }}>{note.icon}</Box>
                <Box>
                  <Typography variant="subtitle2" component="h2" fontWeight={700}>
                    {note.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" lineHeight={1.55}>
                    {note.body}
                  </Typography>
                </Box>
              </Stack>
            ))}
          </Stack>
        </Paper>

        {METRIC_SYSTEMS.map((item) => (
          <SystemCard key={item.id} item={item} />
        ))}

        <HonestyLegend />
      </Stack>
    </Container>
  );
}
