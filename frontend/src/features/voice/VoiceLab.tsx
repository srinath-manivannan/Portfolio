import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid2,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { ArrowRight, Mic, MicOff, Send, Square, Volume2, Wrench } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { recordBargeIn, submitVoiceTurn } from '@/features/voice/voiceSlice';
import { AudioWaveform } from '@/features/voice/AudioWaveform';
import { LoadingPanel } from '@/shared/components/StateFeedback';
import { RunModeChip } from '@/shared/honesty/RunModeChip';
import { formatMs } from '@/shared/honesty/formatMs';

interface BrowserSpeechResultEvent {
  results: ArrayLike<{ 0: { transcript: string } }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: BrowserSpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => BrowserSpeechRecognition;

const VOICE_SCENARIOS = [
  { label: 'Tanglish · 20k Phone', text: '20k kulla 5g phone kaattu', lang: 'tanglish' as const },
  { label: 'EN · Uddlo TMS', text: 'Tell me about Uddlo TMS architecture and security', lang: 'en' as const },
  { label: 'Tamil · Career', text: 'ஸ்ரீநாத் என்ன AI வேலைகள் செய்திருக்கிறார்?', lang: 'ta' as const },
  { label: 'EN · 3D Warehouse', text: 'Show me the 3D warehouse planner and QR bins', lang: 'en' as const },
];

/** Shown before the first turn, so the page explains itself instead of sitting empty. */
const TURN_STEPS = [
  {
    title: 'Say or type a line',
    body: 'Press Dictate to use your browser\u2019s speech recognition, type a line and press Send, or pick one of the ready-made lines above.',
  },
  {
    title: 'A router picks the tool',
    body: 'A keyword router, with no AI model, chooses one of four tools. The search tool runs this demo\u2019s real search engine; the other three return fixed answers.',
  },
  {
    title: 'The reply is spoken',
    body: 'Your browser\u2019s own voice reads the reply. Press Barge-In Interrupt while it speaks to cut it off: the stop time is measured in your browser.',
  },
] as const;

export default function VoiceLab() {
  const dispatch = useAppDispatch();
  const { turns, lastBargeInMs, lastBargeInTarget, status } = useAppSelector((s) => s.voice);

  const [transcript, setTranscript] = useState('20k kulla 5g phone kaattu');
  const [speechLocale, setSpeechLocale] = useState<'en-IN' | 'ta-IN'>('en-IN');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recogRef = useRef<BrowserSpeechRecognition | null>(null);

  useEffect(() => {
    return () => {
      recogRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = (text: string, locale: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = locale;
    utter.onstart = () => setSpeaking(true);
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utter);
  };

  /**
   * Stops the agent's voice and the microphone. When one of them was really running, the time
   * the browser took to accept the stop commands is recorded, exactly as measured.
   * Returns false when there was nothing to stop, so no time is recorded for stopping nothing.
   */
  const interrupt = (): boolean => {
    const stopped = speaking ? 'speech' : listening ? 'microphone' : null;
    const t0 = performance.now();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    recogRef.current?.stop();
    setListening(false);
    setSpeaking(false);
    if (!stopped) return false;
    dispatch(recordBargeIn({ ms: Number((performance.now() - t0).toFixed(2)), stopped }));
    return true;
  };

  const handleBargeIn = () => {
    if (interrupt()) {
      setNotice(null);
    } else {
      setNotice('Nothing is being spoken right now. Send a turn, then press this while the reply is read out.');
    }
  };

  const handleRunTurn = async (text = transcript, lang: 'auto' | 'en' | 'ta' | 'tanglish' = 'auto') => {
    if (!text.trim()) return;
    setNotice(null);
    const action = await dispatch(submitVoiceTurn({ transcript: text, language: lang }));
    if (submitVoiceTurn.fulfilled.match(action)) {
      speakText(action.payload.reply, action.payload.speechLocale);
    }
  };

  const handleToggleMic = () => {
    if (listening) {
      recogRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: SpeechCtor;
      webkitSpeechRecognition?: SpeechCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setNotice('This browser has no speech recognition. Type a line, or pick one of the ready-made lines below.');
      return;
    }
    // Starting the microphone cuts the agent off, like a caller who starts to talk.
    interrupt();
    const recog = new Ctor();
    recog.lang = speechLocale;
    recog.interimResults = false;
    recog.onresult = (event) => {
      const spoken = event.results[0]?.[0]?.transcript ?? '';
      if (spoken) {
        setTranscript(spoken);
        void handleRunTurn(spoken, 'auto');
      }
    };
    recog.onerror = () => {
      setListening(false);
      setNotice('The microphone could not be used. Type a line, or pick one of the ready-made lines below.');
    };
    recog.onend = () => setListening(false);
    recogRef.current = recog;
    setListening(true);
    try {
      recog.start();
    } catch {
      setListening(false);
      setNotice('The microphone could not be started. Type a line, or pick one of the ready-made lines below.');
    }
  };

  const latest = turns[turns.length - 1] ?? null;
  const waveMode = listening ? 'listening' : speaking ? 'speaking' : 'idle';

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 3 }}>
        <Stack spacing={2.5}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Box>
              <Typography variant="h5" component="h2">Voice Agent Turn &amp; Barge-In</Typography>
              <Typography variant="body2" color="text.secondary">
                Uses your browser&apos;s own speech recognition and speech voice (en-IN / ta-IN). A keyword router (no model) picks the tool. The search tool runs this demo&apos;s real search engine; the other three tools return fixed answers. Times in the trace are measured. The production agent streams audio through the Gemini Live API over WebSockets; this demo does not.
              </Typography>
            </Box>
            <ToggleButtonGroup
              size="small"
              exclusive
              aria-label="Speech language"
              value={speechLocale}
              onChange={(_, v: 'en-IN' | 'ta-IN' | null) => v && setSpeechLocale(v)}
            >
              <ToggleButton value="en-IN">EN / Tanglish</ToggleButton>
              <ToggleButton value="ta-IN">தமிழ் (ta-IN)</ToggleButton>
            </ToggleButtonGroup>
          </Stack>

          <Box
            sx={{
              p: 2,
              borderRadius: 2.5,
              border: '1px solid',
              borderColor: listening ? 'primary.main' : speaking ? 'secondary.main' : 'divider',
              bgcolor: 'action.hover',
            }}
          >
            <AudioWaveform active={listening || speaking} mode={waveMode} />
            <Stack direction="row" justifyContent="space-between" mt={1}>
              <Chip
                size="small"
                color={listening ? 'primary' : speaking ? 'secondary' : 'default'}
                label={listening ? 'Listening…' : speaking ? 'Agent speaking…' : 'Idle · Ready'}
                className="mono"
              />
              {lastBargeInMs !== null && (
                <Chip
                  size="small"
                  color="success"
                  label={`${lastBargeInTarget === 'microphone' ? 'Microphone' : 'Speech'} stopped in ${formatMs(lastBargeInMs)} · measured in this browser`}
                  className="mono"
                />
              )}
            </Stack>
          </Box>

          {notice && <Alert severity="info">{notice}</Alert>}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.2}>
            <Button
              variant={listening ? 'outlined' : 'contained'}
              color="primary"
              startIcon={listening ? <MicOff size={16} /> : <Mic size={16} />}
              onClick={handleToggleMic}
              sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {listening ? 'Stop Mic' : 'Dictate (Mic)'}
            </Button>
            <Button
              variant="outlined"
              color="warning"
              startIcon={<Square size={14} />}
              onClick={handleBargeIn}
              sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Barge-In Interrupt
            </Button>
            <TextField
              fullWidth
              size="small"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleRunTurn();
              }}
              placeholder="Type a line in English, Tamil or Tanglish"
              inputProps={{ 'aria-label': 'What to say to the agent' }}
            />
            <Button
              variant="contained"
              color="secondary"
              startIcon={<Send size={15} />}
              onClick={() => void handleRunTurn()}
              disabled={status === 'loading'}
            >
              Send
            </Button>
          </Stack>

          <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
            {VOICE_SCENARIOS.map((sc) => (
              <Chip
                key={sc.label}
                label={sc.label}
                size="small"
                clickable
                variant="outlined"
                onClick={() => {
                  setTranscript(sc.text);
                  void handleRunTurn(sc.text, sc.lang);
                }}
              />
            ))}
          </Stack>
        </Stack>
      </Paper>

      {status === 'loading' && <LoadingPanel rows={2} />}

      {!latest && status !== 'loading' && (
        <Paper component="section" aria-labelledby="voice-how" sx={{ p: 2.8 }}>
          <Typography id="voice-how" variant="subtitle2" component="h3" fontWeight={700} mb={1.5}>
            How one turn works
          </Typography>
          <Grid2 container spacing={2} component="ol" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {TURN_STEPS.map((step, index) => (
              <Grid2 key={step.title} size={{ xs: 12, md: 4 }} component="li">
                <Stack direction="row" spacing={1.4}>
                  <Box
                    aria-hidden="true"
                    className="mono"
                    sx={{
                      width: 28,
                      height: 28,
                      flexShrink: 0,
                      borderRadius: '50%',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: 'primary.main',
                      border: '1px solid',
                      borderColor: 'primary.main',
                    }}
                  >
                    {index + 1}
                  </Box>
                  <Box>
                    <Typography variant="body2" fontWeight={700}>{step.title}</Typography>
                    <Typography variant="body2" color="text.secondary" lineHeight={1.55}>{step.body}</Typography>
                  </Box>
                </Stack>
              </Grid2>
            ))}
          </Grid2>
        </Paper>
      )}

      {latest && (
        <Grid2 container spacing={2.5}>
          <Grid2 size={{ xs: 12, md: 7 }}>
            <Paper sx={{ p: 2.8, height: '100%' }}>
              <Stack spacing={1.8}>
                <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                  <Chip size="small" label={`lang: ${latest.detectedLanguage}`} className="mono" />
                  <Button
                    size="small"
                    startIcon={<Volume2 size={14} />}
                    onClick={() => speakText(latest.reply, latest.speechLocale)}
                  >
                    Replay Audio
                  </Button>
                </Stack>
                <Box>
                  <Typography variant="caption" className="mono" color="text.secondary">
                    USER UTTERANCE
                  </Typography>
                  <Typography variant="body1" fontWeight={600}>
                    “{latest.transcript}”
                  </Typography>
                </Box>
                <Box sx={{ p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
                  <Typography variant="caption" className="mono" color="primary.main">
                    AGENT SPOKEN RESPONSE
                  </Typography>
                  <Typography variant="body1" mt={0.5} lineHeight={1.65}>
                    {latest.reply}
                  </Typography>
                </Box>
                {latest.suggestedRoute && (
                  <Button
                    component={RouterLink}
                    to={latest.suggestedRoute}
                    size="small"
                    variant="outlined"
                    endIcon={<ArrowRight size={14} />}
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    Open Referenced Module
                  </Button>
                )}
              </Stack>
            </Paper>
          </Grid2>

          <Grid2 size={{ xs: 12, md: 5 }}>
            <Paper sx={{ p: 2.8, height: '100%' }}>
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Wrench size={16} color="#10B981" />
                  <Typography variant="subtitle2" component="h3" fontWeight={700}>
                    Tool-call trace · turn took {formatMs(latest.turnMs)}
                  </Typography>
                </Stack>
                {latest.toolCalls.map((tc, idx) => (
                  <Box
                    key={`${tc.tool}-${idx}`}
                    sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}
                  >
                    <Stack direction="row" justifyContent="space-between">
                      <Typography variant="caption" className="mono" color="primary.main" fontWeight={700}>
                        {tc.tool}()
                      </Typography>
                      <Typography variant="caption" className="mono" color="text.secondary">
                        {formatMs(tc.latencyMs)}
                        {tc.resultCount !== null && ` · ${tc.resultCount} result${tc.resultCount === 1 ? '' : 's'}`}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" className="mono" color="text.secondary" display="block" mt={0.5}>
                      {JSON.stringify(tc.args)}
                    </Typography>
                  </Box>
                ))}

                <Box sx={{ pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="caption" className="mono" color="text.secondary">
                    FIGURES FROM THE PRODUCTION AGENT · NOT MEASURED HERE
                  </Typography>
                  <Stack direction="row" spacing={1} mt={1} flexWrap="wrap" useFlexGap>
                    <RunModeChip servedBy={latest.servedBy} />
                    <Chip size="small" label={`TTFA ~${latest.productionFigures.targetTtfaMs} ms`} className="mono" />
                    <Chip size="small" label={`Barge-in <${latest.productionFigures.bargeInTargetMs} ms`} className="mono" />
                    <Chip
                      size="small"
                      color="primary"
                      label={`-${latest.productionFigures.costSavingsPercent}% AI cost/min`}
                      className="mono"
                    />
                  </Stack>
                </Box>
              </Stack>
            </Paper>
          </Grid2>
        </Grid2>
      )}
    </Stack>
  );
}
