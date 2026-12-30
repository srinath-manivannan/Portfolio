import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Container,
  Grid2,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { Activity, CheckCircle2, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { loadPortfolio } from '@/features/portfolio/portfolioSlice';
import { requestQueue, type QueueTelemetry } from '@/shared/api/requestQueue';
import { setBackendAvailable } from '@/shared/api/httpClient';

export default function SecurityPage() {
  const dispatch = useAppDispatch();
  const posture = useAppSelector((s) => s.portfolio.posture);
  const backendMode = useAppSelector((s) => s.portfolio.backendMode);
  const [queueStats, setQueueStats] = useState<QueueTelemetry>(requestQueue.getSnapshot());

  useEffect(() => {
    return requestQueue.subscribe(setQueueStats);
  }, []);

  return (
    <Container maxWidth="xl" sx={{ py: 5 }}>
      <Stack spacing={4}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
          spacing={2}
        >
          <Box>
            <Typography variant="caption" className="mono" color="primary.main">
              SECURITY &amp; ARCHITECTURAL GOVERNANCE
            </Typography>
            <Typography variant="h2" sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}>
              217-Rule Compliance Posture
            </Typography>
            <Typography variant="body1" color="text.secondary" maxWidth={700} mt={0.8}>
              Live telemetry inspecting OWASP headers, single-active-request Axios queue safety, zero browser-storage hygiene, and Google Distroless container specifications.
            </Typography>
          </Box>
          <Button
            variant="outlined"
            startIcon={<RefreshCw size={15} />}
            onClick={() => {
              setBackendAvailable(null);
              void dispatch(loadPortfolio());
            }}
          >
            Re-Probe API Health
          </Button>
        </Stack>

        <Grid2 container spacing={2.5}>
          {[
            { label: 'Compliance Status', value: posture.status.toUpperCase(), sub: `API ${posture.apiVersion}` },
            { label: 'Backend Mode', value: backendMode === 'live' ? 'FASTAPI LIVE' : 'EDGE DEMO', sub: `env: ${posture.environment}` },
            { label: 'Rate Limit', value: `${posture.rateLimitRpm} rpm`, sub: `Max body ${Math.round(posture.maxRequestBytes / 1024)} KB` },
            { label: 'Browser Storage', value: posture.browserStorageAllowed ? 'ON' : 'ZERO', sub: 'No localStorage/sessionStorage' },
          ].map((stat) => (
            <Grid2 key={stat.label} size={{ xs: 6, md: 3 }}>
              <Paper sx={{ p: 2.5 }}>
                <Typography variant="caption" className="mono" color="text.secondary">
                  {stat.label.toUpperCase()}
                </Typography>
                <Typography variant="h5" color="primary.main" className="mono" mt={0.5}>
                  {stat.value}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {stat.sub}
                </Typography>
              </Paper>
            </Grid2>
          ))}
        </Grid2>

        {/* Live Axios Single-Request Queue Telemetry */}
        <Paper sx={{ p: 3 }}>
          <Stack direction="row" spacing={1.2} alignItems="center" mb={2}>
            <Activity size={18} color="#10B981" />
            <Typography variant="h6">
              Live Single-Active-Request Axios Queue (Rules 65–68)
            </Typography>
          </Stack>
          <Grid2 container spacing={2}>
            {[
              { k: 'Active Slots (max 1)', v: queueStats.active },
              { k: 'Pending Queue', v: queueStats.queued },
              { k: 'Completed', v: queueStats.completed },
              { k: 'Deduplicated', v: queueStats.deduped },
              { k: 'Cancelled Stale', v: queueStats.cancelled },
              { k: 'Last Latency', v: `${queueStats.lastLatencyMs} ms` },
            ].map((item) => (
              <Grid2 key={item.k} size={{ xs: 6, sm: 4, md: 2 }}>
                <Paper variant="outlined" sx={{ p: 1.8 }}>
                  <Typography variant="h6" className="mono" color="secondary.main">
                    {item.v}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {item.k}
                  </Typography>
                </Paper>
              </Grid2>
            ))}
          </Grid2>
        </Paper>

        {/* 6 Security & Architecture Pillars */}
        <Grid2 container spacing={2.5}>
          {posture.pillars.map((pillar) => (
            <Grid2 key={pillar.id} size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 2.8, height: '100%' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <ShieldCheck size={18} color="#10B981" />
                    <Typography variant="subtitle1" fontWeight={700}>
                      {pillar.title}
                    </Typography>
                  </Stack>
                  <Chip size="small" label={pillar.ruleRange} className="mono" />
                </Stack>
                <Typography variant="body2" color="text.secondary" lineHeight={1.6}>
                  {pillar.detail}
                </Typography>
              </Paper>
            </Grid2>
          ))}
        </Grid2>

        {/* Active OWASP Headers & Distroless Runtime */}
        <Paper sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1.2} alignItems="center">
              <Lock size={18} color="#818CF8" />
              <Typography variant="h6">OWASP Headers &amp; Supply Chain Spec</Typography>
            </Stack>
            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
              {posture.activeHeaders.map((h) => (
                <Chip
                  key={h}
                  size="small"
                  icon={<CheckCircle2 size={13} />}
                  color="primary"
                  variant="outlined"
                  label={h}
                  className="mono"
                />
              ))}
            </Stack>
            <Typography variant="body2" color="text.secondary" className="mono">
              Container Base: {posture.containerBase}
            </Typography>
          </Stack>
        </Paper>
      </Stack>
    </Container>
  );
}
