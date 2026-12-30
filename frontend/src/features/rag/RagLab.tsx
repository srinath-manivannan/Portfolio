import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  FormControlLabel,
  Grid2,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { Database, Send, ShieldAlert, Trash2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  clearRagHistory,
  setSimulateOutage,
  submitRagQuestion,
} from '@/features/rag/ragSlice';
import { EmptyPanel, ErrorPanel, LoadingPanel } from '@/shared/components/StateFeedback';
import { RunModeChip } from '@/shared/honesty/RunModeChip';
import { formatMs } from '@/shared/honesty/formatMs';
import { isLiveModelGeneration } from '@/shared/honesty/runMode';

const SAMPLE_QUESTIONS = [
  'How fast is Srinath’s voice agent and how much cost did it save?',
  'Explain ChurnGuard’s RAG pipeline and OpenAI-to-Gemini failover.',
  'What security and architecture rules does this portfolio enforce?',
  'What did Srinath build at Poorvika Mobiles and Haulxp (Uddlo)?',
];

export default function RagLab() {
  const dispatch = useAppDispatch();
  const { simulateOutage, history, active, status, error } = useAppSelector((s) => s.rag);
  const [question, setQuestion] = useState(SAMPLE_QUESTIONS[0]);

  useEffect(() => {
    if (history.length === 0 && status === 'idle') {
      void dispatch(submitRagQuestion({ question: SAMPLE_QUESTIONS[0], topK: 3, simulateOpenAiOutage: false }));
    }
  }, [dispatch, history.length, status]);

  const handleAsk = (q = question, outage = simulateOutage) => {
    if (!q.trim()) return;
    void dispatch(submitRagQuestion({ question: q, topK: 3, simulateOpenAiOutage: outage }));
  };

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 3 }}>
        <Stack spacing={2.2}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="h5" component="h2">RAG Retrieval &amp; Failover Logic</Typography>
              <Typography variant="body2" color="text.secondary">
                Answers come from a small set of facts about my work. Retrieval, scores and citations are real. The outage switch shows the routing logic only: no AI model is called unless the result says Live AI.
              </Typography>
            </Box>
            <FormControlLabel
              control={
                <Switch
                  checked={simulateOutage}
                  color="warning"
                  onChange={(_, checked) => {
                    dispatch(setSimulateOutage(checked));
                    handleAsk(question, checked);
                  }}
                />
              }
              label={
                <Typography variant="caption" className="mono" sx={{ whiteSpace: 'nowrap' }}>
                  Simulate OpenAI Outage
                </Typography>
              }
              sx={{ flexShrink: 0, mr: 0 }}
            />
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            <TextField
              fullWidth
              size="small"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAsk();
              }}
              placeholder="Ask about Uddlo, the voice agent, ChurnGuard RAG or this site's security checks..."
              inputProps={{ 'aria-label': 'Your question' }}
            />
            <Button
              variant="contained"
              startIcon={<Send size={15} />}
              disabled={status === 'loading'}
              onClick={() => handleAsk()}
              sx={{ minWidth: 132, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Ask RAG
            </Button>
            {history.length > 1 && (
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<Trash2 size={14} />}
                onClick={() => dispatch(clearRagHistory())}
                sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                Clear
              </Button>
            )}
          </Stack>

          <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
            {SAMPLE_QUESTIONS.map((q) => (
              <Chip
                key={q}
                label={q}
                size="small"
                clickable
                variant="outlined"
                onClick={() => {
                  setQuestion(q);
                  handleAsk(q);
                }}
                // A long sample question wraps onto a second line instead of being cut off.
                sx={{ height: 'auto', maxWidth: '100%', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.4 } }}
              />
            ))}
          </Stack>
        </Stack>
      </Paper>

      {status === 'loading' && <LoadingPanel rows={2} />}
      {status === 'failed' && error && <ErrorPanel message={error} onRetry={() => handleAsk()} />}

      {active && (
        <Grid2 container spacing={2.5}>
          <Grid2 size={{ xs: 12, lg: 7 }}>
            <Paper sx={{ p: 3, height: '100%' }}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                  <RunModeChip servedBy={active.servedBy} generationMode={active.generationMode} />
                  <Chip
                    size="small"
                    color={active.failoverTriggered ? 'warning' : 'primary'}
                    icon={active.failoverTriggered ? <ShieldAlert size={13} /> : <Database size={13} />}
                    label={active.circuitBreakerState}
                    className="mono"
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${isLiveModelGeneration(active.generationMode) ? 'provider' : 'simulated route'}: ${active.providerUsed}`}
                    className="mono"
                  />
                  <Chip size="small" variant="outlined" label={`vector: ${active.vectorStore}`} className="mono" />
                  <Chip size="small" variant="outlined" label={`${formatMs(active.latencyMs)} · measured`} className="mono" />
                </Stack>

                {active.failoverTriggered && active.failoverReason && (
                  <Alert severity="info" icon={<ShieldAlert size={18} />} sx={{ py: 0.75 }}>
                    <strong>Failover drill:</strong> {active.failoverReason}. Toggle{' '}
                    <em>Simulate OpenAI Outage</em> off to return to the primary route.
                  </Alert>
                )}

                <Box>
                  <Typography variant="caption" className="mono" color="text.secondary">
                    QUESTION
                  </Typography>
                  <Typography variant="subtitle1" component="p" fontWeight={600} mt={0.3}>
                    {active.question}
                  </Typography>
                </Box>

                <Box
                  sx={{
                    p: 2.2,
                    borderRadius: 2.5,
                    bgcolor: 'action.hover',
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Typography variant="caption" className="mono" color="primary.main">
                    {isLiveModelGeneration(active.generationMode)
                      ? 'ANSWER WRITTEN BY A LIVE AI MODEL'
                      : active.chunks.length === 0
                        ? 'NOTHING RELEVANT FOUND · NO AI MODEL ASKED'
                        : 'ANSWER BUILT FROM THE RETRIEVED FACTS · NO AI MODEL'}
                  </Typography>
                  <Typography
                    variant="body1"
                    mt={1}
                    sx={{ whiteSpace: 'pre-line', lineHeight: 1.65, fontSize: { xs: '0.95rem', sm: '1rem' } }}
                  >
                    {active.answer}
                  </Typography>
                </Box>
              </Stack>
            </Paper>
          </Grid2>

          <Grid2 size={{ xs: 12, lg: 5 }}>
            <Paper sx={{ p: 2.5, height: '100%' }}>
              <Typography variant="subtitle2" component="h3" fontWeight={700} mb={1.5}>
                {active.chunks.length === 0
                  ? 'Retrieval X-Ray'
                  : `Retrieval X-Ray (Top-${active.chunks.length} Chunks)`}
              </Typography>
              {active.chunks.length === 0 && (
                <EmptyPanel
                  title="No passage scored high enough"
                  subtitle="The engine drops weak matches instead of answering from an unrelated passage. So it says it does not know."
                />
              )}
              <Stack spacing={1.5}>
                {active.chunks.map((chunk) => (
                  <Box
                    key={chunk.id}
                    sx={{
                      p: 1.8,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
                      <Chip size="small" color="secondary" label={`[${chunk.citation}] ${chunk.id}`} className="mono" />
                      <Typography variant="caption" className="mono" color="primary.main">
                        sim {chunk.score.toFixed(2)}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" fontWeight={700} display="block">
                      {chunk.source} · {chunk.section}
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      aria-label={`Relevance of passage ${chunk.citation}`}
                      value={Math.min(100, Math.round(chunk.score * 100))}
                      sx={{ my: 0.8, height: 4, borderRadius: 4 }}
                    />
                    <Typography variant="caption" color="text.secondary" lineHeight={1.5}>
                      {chunk.snippet}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Paper>
          </Grid2>
        </Grid2>
      )}
    </Stack>
  );
}
