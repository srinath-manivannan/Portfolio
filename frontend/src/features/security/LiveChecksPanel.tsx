import { useEffect, useState } from 'react';
import { Box, Button, Grid2, Paper, Stack, Typography } from '@mui/material';
import { Activity, AlertTriangle, CheckCircle2, CircleDashed, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAppDispatch } from '@/app/hooks';
import { loadPortfolio } from '@/features/portfolio/portfolioSlice';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { requestQueue, type QueueTelemetry } from '@/shared/api/requestQueue';
import { formatMs } from '@/shared/honesty/formatMs';
import { readStorageReport, type HeaderResult, type StorageReport } from './liveChecks';
import { EXPECTED_HEADER_NAMES, useLivePageHeaders, type LiveState } from './useLivePageHeaders';

const STATUS_TEXT: Record<HeaderResult['status'], string> = {
  match: 'matches',
  different: 'different',
  missing: 'not sent',
};

function headline(state: LiveState): string {
  if (state.phase === 'checking') return 'Checking…';
  if (state.phase === 'failed') return 'Could not check';
  const matched = state.results.filter((result) => result.status === 'match').length;
  return `${matched} of ${state.results.length} match`;
}

function CardTitle({ icon, title, id }: { icon: JSX.Element; title: string; id: string }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" mb={1.2}>
      <Box sx={{ color: 'primary.main', display: 'flex' }}>{icon}</Box>
      <Typography id={id} variant="subtitle1" component="h3" fontWeight={700}>
        {title}
      </Typography>
    </Stack>
  );
}

function HeadersCard({ state }: { state: LiveState }) {
  const results = state.phase === 'done' ? state.results : null;
  const allMatch = results !== null && results.every((result) => result.status === 'match');
  const waitingText = state.phase === 'failed' ? 'not checked' : 'checking…';
  return (
    <Paper variant="outlined" component="section" aria-labelledby="live-headers" sx={{ p: 2.2, height: '100%' }}>
      <CardTitle icon={<ShieldCheck size={18} aria-hidden="true" />} title="Page security headers" id="live-headers" />
      <Typography
        variant="h5"
        component="p"
        className="mono"
        color={results !== null && !allMatch ? 'warning.main' : 'primary.main'}
        role="status"
        aria-live="polite"
        data-testid="live-headers-result"
      >
        {headline(state)}
      </Typography>
      <Typography variant="body2" color="text.secondary" mt={0.6}>
        {state.phase === 'failed'
          ? 'The request did not get a reply. You may be offline.'
          : 'This page asked the server for itself again and compared the headers it got with the list in the repository.'}
      </Typography>
      {/* Every expected header has its row from the start, so nothing jumps when the reply lands. */}
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 1.4 }}>
        {EXPECTED_HEADER_NAMES.map((name) => {
          const status = results?.find((result) => result.name === name)?.status;
          return (
            <Stack key={name} component="li" direction="row" spacing={0.8} alignItems="center" sx={{ py: 0.35 }}>
              <Box
                sx={{
                  display: 'flex',
                  color: status === 'match' ? 'primary.main' : status ? 'warning.main' : 'text.disabled',
                }}
              >
                {status === 'match' ? (
                  <CheckCircle2 size={15} aria-hidden="true" />
                ) : status ? (
                  <AlertTriangle size={15} aria-hidden="true" />
                ) : (
                  <CircleDashed size={15} aria-hidden="true" />
                )}
              </Box>
              <Typography variant="caption" className="mono" sx={{ overflowWrap: 'anywhere', flex: 1 }}>
                {name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {status ? STATUS_TEXT[status] : waitingText}
              </Typography>
            </Stack>
          );
        })}
      </Box>
      {results !== null && !allMatch && (
        <Typography variant="caption" color="text.secondary" display="block" mt={1}>
          A development server does not send these headers. The published site and the test
          server do.
        </Typography>
      )}
    </Paper>
  );
}

function countText(count: number | null): string {
  return count === null ? 'blocked by your browser' : String(count);
}

function StorageCard({ report }: { report: StorageReport }) {
  const rows: [string, number | null][] = [
    ['localStorage keys', report.localStorageKeys],
    ['sessionStorage keys', report.sessionStorageKeys],
    ['Cookies a page script can read', report.scriptReadableCookies],
  ];
  return (
    <Paper variant="outlined" component="section" aria-labelledby="live-storage" sx={{ p: 2.2, height: '100%' }}>
      <CardTitle icon={<Database size={18} aria-hidden="true" />} title="Kept in your browser" id="live-storage" />
      <Box component="dl" sx={{ m: 0 }}>
        {rows.map(([label, count]) => (
          <Stack
            key={label}
            direction="row"
            justifyContent="space-between"
            alignItems="baseline"
            spacing={1}
            sx={{ py: 0.7, borderBottom: '1px solid', borderColor: 'divider' }}
          >
            <Typography component="dt" variant="body2" color="text.secondary">
              {label}
            </Typography>
            <Typography component="dd" variant="h6" className="mono" color="primary.main" sx={{ m: 0 }}>
              {countText(count)}
            </Typography>
          </Stack>
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary" display="block" mt={1.2}>
        Counted in your browser as this page opened. The only cookie this site ever sets is the
        owner session, and scripts cannot read that one.
      </Typography>
    </Paper>
  );
}

function QueueCard({ stats }: { stats: QueueTelemetry }) {
  const rows: [string, string][] = [
    ['Open right now (never more than 1)', String(stats.active)],
    ['Waiting', String(stats.queued)],
    ['Finished', String(stats.completed)],
    ['Shared with an identical request', String(stats.deduped)],
    ['Cancelled because a newer one replaced them', String(stats.cancelled)],
    ['Last request took', stats.completed + stats.cancelled > 0 ? formatMs(stats.lastLatencyMs) : 'none yet'],
  ];
  return (
    <Paper variant="outlined" component="section" aria-labelledby="live-queue" sx={{ p: 2.2, height: '100%' }}>
      <CardTitle icon={<Activity size={18} aria-hidden="true" />} title="API requests from this tab" id="live-queue" />
      <Box component="dl" sx={{ m: 0 }}>
        {rows.map(([label, value]) => (
          <Stack
            key={label}
            direction="row"
            justifyContent="space-between"
            alignItems="baseline"
            spacing={1}
            sx={{ py: 0.45 }}
          >
            <Typography component="dt" variant="body2" color="text.secondary">
              {label}
            </Typography>
            <Typography component="dd" variant="body2" className="mono" fontWeight={700} sx={{ m: 0 }}>
              {value}
            </Typography>
          </Stack>
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary" display="block" mt={1.2}>
        Counted since you opened the site. Run a demo and the numbers move.
      </Typography>
    </Paper>
  );
}

/** The part of the Security page that is measured in the visitor's own browser. */
export function LiveChecksPanel() {
  const dispatch = useAppDispatch();
  const { state, recheck } = useLivePageHeaders();
  const [storage, setStorage] = useState<StorageReport>(() => readStorageReport());
  const [queueStats, setQueueStats] = useState<QueueTelemetry>(requestQueue.getSnapshot());

  useEffect(() => requestQueue.subscribe(setQueueStats), []);

  const checkAgain = (): void => {
    recheck();
    setStorage(readStorageReport());
    setBackendAvailable(null);
    void dispatch(loadPortfolio());
  };

  return (
    <Paper component="section" aria-labelledby="live-checks-title" sx={{ p: { xs: 2.2, md: 3 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1.5}
        mb={2}
      >
        <Box>
          <Typography id="live-checks-title" variant="h5" component="h2">
            Measured in your browser, just now
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {state.phase === 'done'
              ? `Last checked at ${state.checkedAt.toLocaleTimeString()}. Nothing in this box is stored text.`
              : 'Nothing in this box is stored text.'}
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshCw size={15} />} onClick={checkAgain} sx={{ flexShrink: 0 }}>
          Check again
        </Button>
      </Stack>
      <Grid2 container spacing={2}>
        <Grid2 size={{ xs: 12, md: 4 }}>
          <HeadersCard state={state} />
        </Grid2>
        <Grid2 size={{ xs: 12, md: 4 }}>
          <StorageCard report={storage} />
        </Grid2>
        <Grid2 size={{ xs: 12, md: 4 }}>
          <QueueCard stats={queueStats} />
        </Grid2>
      </Grid2>
    </Paper>
  );
}
