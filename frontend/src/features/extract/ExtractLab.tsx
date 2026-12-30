import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid2,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { FileText, Sparkles, Tag, Truck } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { RunModeChip } from '@/shared/honesty/RunModeChip';
import { formatMs } from '@/shared/honesty/formatMs';
import {
  loadExtractSamples,
  runDocumentExtraction,
  runTicketClassification,
} from '@/features/extract/extractSlice';

export default function ExtractLab() {
  const dispatch = useAppDispatch();
  const { samples, docResult, ticketResult, docStatus, ticketStatus, ticketHistory } =
    useAppSelector((s) => s.extract);

  const documents = samples?.documents ?? [];
  const tickets = samples?.tickets ?? [];
  const firstDocContent = documents[0]?.content ?? '';
  const firstTicketText = tickets[0]?.text ?? '';

  const [docText, setDocText] = useState(firstDocContent);
  const [ticketText, setTicketText] = useState(firstTicketText);

  useEffect(() => {
    void dispatch(loadExtractSamples());
  }, [dispatch]);

  // Put the first samples into the boxes once, when they arrive. After that the boxes belong
  // to the visitor: clearing one must leave it empty, not bring the sample back.
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !firstDocContent || !firstTicketText) return;
    seeded.current = true;
    setDocText((current) => current || firstDocContent);
    setTicketText((current) => current || firstTicketText);
  }, [firstDocContent, firstTicketText]);

  useEffect(() => {
    if (!docResult && docStatus === 'idle' && docText) {
      void dispatch(runDocumentExtraction(docText));
    }
    if (!ticketResult && ticketStatus === 'idle' && ticketText) {
      void dispatch(runTicketClassification(ticketText));
    }
  }, [dispatch, docResult, docStatus, docText, ticketResult, ticketStatus, ticketText]);

  const savedCount = ticketHistory.filter((t) => t.llmSaved).length;
  const savedPct =
    ticketHistory.length > 0 ? Math.round((savedCount / ticketHistory.length) * 100) : 0;

  return (
    <Grid2 container spacing={3}>
      {/* Uddlo Freight Document Auto-Fill */}
      <Grid2 size={{ xs: 12, lg: 6 }}>
        <Paper sx={{ p: 3, height: '100%' }}>
          <Stack spacing={2.2}>
            <Stack direction="row" spacing={1.2} alignItems="flex-start">
              <Truck size={20} color="#10B981" aria-hidden style={{ flexShrink: 0, marginTop: 6 }} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h6" component="h2">Uddlo Freight Document Auto-Fill</Typography>
                <Typography variant="caption" color="text.secondary">
                  Rate Confirmation / BOL / Invoice → Structured TMS JSON + 15+ Status Workflow
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
              {documents.map((doc) => (
                <Chip
                  key={doc.id}
                  label={doc.title}
                  size="small"
                  clickable
                  variant="outlined"
                  onClick={() => {
                    setDocText(doc.content);
                    void dispatch(runDocumentExtraction(doc.content));
                  }}
                />
              ))}
            </Stack>

            <TextField
              multiline
              minRows={7}
              maxRows={11}
              fullWidth
              value={docText}
              onChange={(e) => setDocText(e.target.value)}
              inputProps={{ 'aria-label': 'Freight document text' }}
              InputProps={{ sx: { fontFamily: 'var(--font-mono)', fontSize: '0.78rem' } }}
            />

            <Button
              variant="contained"
              startIcon={<FileText size={16} />}
              disabled={docStatus === 'loading' || docText.trim() === ''}
              onClick={() => void dispatch(runDocumentExtraction(docText))}
            >
              Extract Structured Fields
            </Button>

            {docResult && (
              <Stack spacing={1.8}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Chip size="small" color="primary" label={`type: ${docResult.docType}`} className="mono" />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${docResult.extractedCount}/${docResult.totalSchemaFields} fields`}
                    className="mono"
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${formatMs(docResult.latencyMs)} · measured`}
                    className="mono"
                  />
                  <RunModeChip servedBy={docResult.servedBy} />
                </Stack>

                <Grid2 container spacing={1}>
                  {docResult.fields.map((field) => (
                    <Grid2 key={field.key} size={{ xs: 12, sm: 6 }}>
                      <Box
                        sx={{
                          p: 1.2,
                          borderRadius: 2,
                          border: '1px solid',
                          borderColor: 'divider',
                        }}
                      >
                        <Stack direction="row" justifyContent="space-between">
                          <Typography variant="caption" color="text.secondary" className="mono">
                            {field.label}
                          </Typography>
                          <Typography variant="caption" color="primary.main" className="mono">
                            found
                          </Typography>
                        </Stack>
                        <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                          {field.value}
                        </Typography>
                      </Box>
                    </Grid2>
                  ))}
                </Grid2>

                <Box>
                  <Typography variant="caption" className="mono" color="text.secondary" mb={0.8} display="block">
                    TMS LIFECYCLE STAGE ({docResult.tmsWorkflow.statuses.length} STATES)
                  </Typography>
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                    {docResult.tmsWorkflow.statuses.map((st, idx) => (
                      <Chip
                        key={st}
                        label={st}
                        size="small"
                        color={idx === docResult.tmsWorkflow.activeIndex ? 'primary' : 'default'}
                        variant={idx <= docResult.tmsWorkflow.activeIndex ? 'filled' : 'outlined'}
                        sx={{ fontSize: '0.66rem', height: 22 }}
                      />
                    ))}
                  </Stack>
                </Box>
              </Stack>
            )}
          </Stack>
        </Paper>
      </Grid2>

      {/* Poorvika Two-Tier AI Ticket Classifier */}
      <Grid2 size={{ xs: 12, lg: 6 }}>
        <Paper sx={{ p: 3, height: '100%' }}>
          <Stack spacing={2.2}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} flexWrap="wrap" useFlexGap>
              <Stack direction="row" spacing={1.2} alignItems="flex-start" sx={{ minWidth: 0, flex: '1 1 240px' }}>
                <Tag size={20} color="#818CF8" aria-hidden style={{ flexShrink: 0, marginTop: 6 }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="h6" component="h2">Two-Tier AI Ticket Classifier</Typography>
                  <Typography variant="caption" color="text.secondary">
                    At work: 95% accuracy (38/40 test issues), 25–42% fewer LLM calls. This demo routes by rules only.
                  </Typography>
                </Box>
              </Stack>
              {ticketHistory.length > 0 && (
                <Chip
                  size="small"
                  color="primary"
                  label={`Routed by rules this session: ${savedPct}%`}
                  className="mono"
                />
              )}
            </Stack>

            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
              {tickets.map((tk) => (
                <Chip
                  key={tk.id}
                  label={tk.label}
                  size="small"
                  clickable
                  variant="outlined"
                  onClick={() => {
                    setTicketText(tk.text);
                    void dispatch(runTicketClassification(tk.text));
                  }}
                />
              ))}
            </Stack>

            <TextField
              multiline
              minRows={4}
              maxRows={7}
              fullWidth
              value={ticketText}
              onChange={(e) => setTicketText(e.target.value)}
              placeholder="Paste a support ticket in English, Tamil, or Tanglish..."
              inputProps={{ 'aria-label': 'Support ticket text' }}
            />

            <Button
              variant="contained"
              color="secondary"
              startIcon={<Sparkles size={16} />}
              disabled={ticketStatus === 'loading' || ticketText.trim() === ''}
              onClick={() => void dispatch(runTicketClassification(ticketText))}
            >
              Classify &amp; Route Ticket
            </Button>

            {ticketResult && (
              <Stack spacing={2}>
                <Alert severity={ticketResult.needsLlm ? 'info' : 'success'}>
                  <strong>{ticketResult.tier}</strong> — {ticketResult.rationale}
                </Alert>
                <Box>
                  <RunModeChip servedBy={ticketResult.servedBy} />
                </Box>

                <Grid2 container spacing={1.5}>
                  <Grid2 size={6}>
                    <Paper variant="outlined" sx={{ p: 1.5 }}>
                      <Typography variant="caption" color="text.secondary" className="mono">
                        CATEGORY
                      </Typography>
                      <Typography variant="subtitle2" component="p" fontWeight={700}>
                        {ticketResult.category}
                      </Typography>
                    </Paper>
                  </Grid2>
                  <Grid2 size={6}>
                    <Paper variant="outlined" sx={{ p: 1.5 }}>
                      <Typography variant="caption" color="text.secondary" className="mono">
                        PRIORITY / SLA
                      </Typography>
                      <Typography variant="subtitle2" component="p" fontWeight={700}>
                        {ticketResult.priority} · {ticketResult.slaTarget}
                      </Typography>
                    </Paper>
                  </Grid2>
                  <Grid2 size={6}>
                    <Paper variant="outlined" sx={{ p: 1.5 }}>
                      <Typography variant="caption" color="text.secondary" className="mono">
                        ASSIGNED TEAM
                      </Typography>
                      <Typography variant="subtitle2" component="p" fontWeight={700}>
                        {ticketResult.assignedTeam}
                      </Typography>
                    </Paper>
                  </Grid2>
                  <Grid2 size={6}>
                    <Paper variant="outlined" sx={{ p: 1.5 }}>
                      <Typography variant="caption" color="text.secondary" className="mono">
                        MEASURED TIME / LANGUAGE
                      </Typography>
                      <Typography variant="subtitle2" component="p" fontWeight={700} className="mono">
                        {formatMs(ticketResult.latencyMs)} · {ticketResult.language}
                      </Typography>
                    </Paper>
                  </Grid2>
                </Grid2>

                <Box>
                  <Typography variant="caption" className="mono" color="text.secondary" display="block" mb={0.6}>
                    KEYWORDS THE RULES MATCHED ({ticketResult.matchedSignals.length})
                  </Typography>
                  <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap>
                    {ticketResult.matchedSignals.length > 0 ? (
                      ticketResult.matchedSignals.map((signal) => (
                        <Chip key={signal} size="small" variant="outlined" label={signal} className="mono" />
                      ))
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        None.
                      </Typography>
                    )}
                  </Stack>
                </Box>

                <Typography variant="caption" color="text.secondary">
                  {ticketResult.benchmarkNote}
                </Typography>
              </Stack>
            )}
          </Stack>
        </Paper>
      </Grid2>
    </Grid2>
  );
}
