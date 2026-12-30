import { useState } from 'react';
import { Alert, Box, Button, Chip, Grid2, Paper, Stack, Typography } from '@mui/material';
import { AlertTriangle, CheckCircle2, Send, Server } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { requestQueue } from '@/shared/api/requestQueue';
import { formatMs } from '@/shared/honesty/formatMs';
import type { SecurityPosture } from '@/shared/types/portfolio.types';
import { REFUSAL_PROBES, runProbe, type ProbeId, type ProbeOutcome, type ProbeSpec } from './refusalProbes';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

function modelText(llm: SecurityPosture['llm']): string {
  const names = [llm.primary, llm.failover].filter((name) => name !== 'none');
  return names.length === 0 ? 'none set, the demos answer by rules' : names.join(', then ');
}

function facts(posture: SecurityPosture): [string, string][] {
  return [
    ['API version', `${posture.apiVersion} (${posture.environment})`],
    ['Requests allowed per address', `${posture.rateLimitRpm} a minute`],
    ['Largest request body', `${Math.round(posture.maxRequestBytes / 1024)} KB`],
    ['Websites allowed to call it', String(posture.corsOriginCount)],
    ['Reads the visitor address from proxy headers', posture.trustsProxyHeaders ? 'yes' : 'no'],
    ['Owner session ends after', `${posture.sessionTtlMinutes} minutes`],
    ['Contact form delivers by email', posture.contactDelivery ? 'yes' : 'no, it opens an email draft'],
    ['API documentation pages', posture.apiDocsEnabled ? 'on' : 'off'],
    ['AI model', modelText(posture.llm)],
  ];
}

function outcomeText(spec: ProbeSpec, outcome: ProbeOutcome): string {
  if (outcome.status === null) return 'No reply came back.';
  const code = outcome.code ? ` · ${outcome.code}` : '';
  if (outcome.refused) return `HTTP ${outcome.status}${code}. Refused, as it should be.`;
  if (spec.id === 'no-session' && outcome.status === 200) {
    return 'HTTP 200. You are signed in as the owner, so the API allowed it.';
  }
  return `HTTP ${outcome.status}${code}. Expected HTTP ${spec.expectStatus}.`;
}

function ProbeCard({ spec, maxRequestBytes }: { spec: ProbeSpec; maxRequestBytes: number }) {
  const [outcome, setOutcome] = useState<ProbeOutcome | null>(null);
  const [busy, setBusy] = useState(false);

  const send = (): void => {
    setBusy(true);
    // Through the shared queue, like every other API call this page makes.
    void requestQueue
      .enqueue((signal) => runProbe(spec, { apiBase: API_BASE, maxRequestBytes, signal }))
      .then(setOutcome)
      .catch(() => setOutcome({ status: null, code: null, message: null, requestId: null, refused: false, ms: 0 }))
      .finally(() => setBusy(false));
  };

  const good = outcome?.refused === true;
  return (
    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
      <Stack spacing={1.2} sx={{ height: '100%' }}>
        <Typography variant="subtitle2" component="h4" fontWeight={700}>
          {spec.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>
          {spec.sends}
        </Typography>
        <Box>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Send size={14} />}
            disabled={busy}
            onClick={send}
            data-testid={`probe-${spec.id}`}
          >
            {busy ? 'Sending…' : outcome ? 'Send it again' : 'Send it'}
          </Button>
        </Box>
        <Box role="status" aria-live="polite" sx={{ minHeight: { xs: 0, md: 40 } }} data-testid={`probe-result-${spec.id}`}>
          {outcome && (
            <Stack direction="row" spacing={0.8} alignItems="flex-start">
              <Box sx={{ display: 'flex', mt: 0.2, color: good ? 'primary.main' : 'warning.main' }}>
                {good ? <CheckCircle2 size={15} aria-hidden="true" /> : <AlertTriangle size={15} aria-hidden="true" />}
              </Box>
              <Box>
                <Typography variant="body2" className="mono">
                  {outcomeText(spec, outcome)}
                </Typography>
                {outcome.status !== null && (
                  <Typography variant="caption" color="text.secondary" className="mono">
                    {formatMs(outcome.ms)}
                    {outcome.requestId ? ` · request ${outcome.requestId}` : ''}
                  </Typography>
                )}
              </Box>
            </Stack>
          )}
        </Box>
      </Stack>
    </Paper>
  );
}

const PROBE_ORDER: ProbeId[] = ['unknown-field', 'too-large', 'no-session'];

/** What the running API says about itself, and three bad requests a visitor can send to it. */
export function ApiPanel() {
  const posture = useAppSelector((s) => s.portfolio.posture);
  const backendMode = useAppSelector((s) => s.portfolio.backendMode);
  const live = backendMode === 'live' && posture !== null;

  return (
    <Paper component="section" aria-labelledby="api-panel-title" sx={{ p: { xs: 2.2, md: 3 } }}>
      <Stack direction="row" spacing={1.2} alignItems="center" mb={0.5}>
        <Box sx={{ color: 'primary.main', display: 'flex' }}>
          <Server size={20} aria-hidden="true" />
        </Box>
        <Typography id="api-panel-title" variant="h5" component="h2">
          The running API
        </Typography>
        <Chip
          size="small"
          className="mono"
          color={live ? 'primary' : 'default'}
          variant={live ? 'filled' : 'outlined'}
          label={backendMode === 'checking' ? 'checking' : live ? 'answering' : 'not answering'}
        />
      </Stack>

      {!live && (
        <Alert severity="info" sx={{ mt: 1.5 }}>
          {backendMode === 'checking'
            ? 'Asking the API…'
            : 'No Python API is answering for this copy of the site, so there are no server settings to show and nothing to send a bad request to. The pages and all five demos run in your browser. The API rules and their tests are still listed below.'}
        </Alert>
      )}

      {live && posture && (
        <Stack spacing={2.5} mt={1.5}>
          <Typography variant="body2" color="text.secondary">
            The server sent these values a moment ago. They are its settings, not text written
            for this page.
          </Typography>
          {/* dl > div > dt + dd: each fact is one group, as a description list requires. */}
          <Box
            component="dl"
            sx={{
              m: 0,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
              columnGap: 4,
            }}
          >
            {facts(posture).map(([label, value]) => (
              <Box
                key={label}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: 2,
                  py: 0.8,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                }}
              >
                <Typography component="dt" variant="body2" color="text.secondary">
                  {label}
                </Typography>
                <Typography component="dd" variant="body2" className="mono" fontWeight={700} sx={{ m: 0, textAlign: 'right' }}>
                  {value}
                </Typography>
              </Box>
            ))}
          </Box>
          <Box>
            <Typography variant="caption" className="mono" color="text.secondary" display="block" mb={0.8}>
              HEADERS THE API ADDS TO EVERY REPLY
            </Typography>
            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
              {posture.activeHeaders.map((header) => (
                <Chip key={header} size="small" variant="outlined" label={header} className="mono" />
              ))}
            </Stack>
          </Box>
          <Box>
            <Typography variant="h6" component="h3">
              Try to break it
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={1.5}>
              Each button sends one real bad request from your browser. The line under it shows
              what the API answered.
            </Typography>
            <Grid2 container spacing={2}>
              {PROBE_ORDER.map((id) => {
                const spec = REFUSAL_PROBES.find((probe) => probe.id === id);
                return spec ? (
                  <Grid2 key={id} size={{ xs: 12, md: 4 }}>
                    <ProbeCard spec={spec} maxRequestBytes={posture.maxRequestBytes} />
                  </Grid2>
                ) : null;
              })}
            </Grid2>
          </Box>
        </Stack>
      )}
    </Paper>
  );
}
