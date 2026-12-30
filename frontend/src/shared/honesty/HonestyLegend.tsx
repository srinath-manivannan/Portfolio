import { Link as RouterLink } from 'react-router-dom';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { Cpu, MonitorSmartphone, Sparkles } from 'lucide-react';
import { RUN_MODE_INFO, RUN_MODE_ORDER, type RunMode } from '@/shared/honesty/runMode';

const ICONS: Record<RunMode, JSX.Element> = {
  'live-ai': <Sparkles size={15} aria-hidden="true" />,
  'live-api': <Cpu size={15} aria-hidden="true" />,
  'in-browser': <MonitorSmartphone size={15} aria-hidden="true" />,
};

/**
 * Plain-language key shown above the demos: what is real, what is a small
 * rebuild, and what each result label means.
 */
export function HonestyLegend() {
  return (
    <Paper component="section" aria-labelledby="honesty-legend-title" sx={{ p: { xs: 2, md: 2.5 } }}>
      <Stack spacing={1.5}>
        <Box>
          <Typography id="honesty-legend-title" variant="subtitle2" component="h2" fontWeight={700}>
            How to read these demos
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 880 }}>
            These are small rebuilds made for this site, with sample data. They show how the real
            systems work. They are not the production systems, and the numbers from my work are
            listed with their test sizes on the{' '}
            <Typography
              component={RouterLink}
              to="/metrics"
              variant="body2"
              sx={{ color: 'primary.main', fontWeight: 600 }}
            >
              Metrics page
            </Typography>
            . Every result shows one of these labels:
          </Typography>
        </Box>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={{ xs: 1.2, md: 2.5 }}>
          {RUN_MODE_ORDER.map((mode) => {
            const info = RUN_MODE_INFO[mode];
            return (
              <Stack key={mode} direction="row" spacing={1} alignItems="flex-start" sx={{ flex: 1 }}>
                <Box sx={{ color: 'primary.main', mt: 0.3, display: 'flex' }}>{ICONS[mode]}</Box>
                <Box>
                  <Typography variant="caption" className="mono" fontWeight={700} color="text.primary">
                    {info.label}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block" lineHeight={1.45}>
                    {info.detail}
                  </Typography>
                </Box>
              </Stack>
            );
          })}
        </Stack>
      </Stack>
    </Paper>
  );
}
