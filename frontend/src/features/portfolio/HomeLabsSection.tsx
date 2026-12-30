import { Link as RouterLink } from 'react-router';
import { Box, Chip, Container, Grid2, Paper, Stack, Typography } from '@mui/material';
import { ArrowRight, Box as BoxIcon, Database, FileText, Mic, Search, ShieldCheck } from 'lucide-react';
import { Reveal } from '@/shared/motion/Reveal';

const LAB_CARDS = [
  { id: 'search', title: 'Multilingual AI Search', badge: 'At work: ~420 ms · 97.5%', desc: 'Query in English, Tamil (தமிழ்) or Tanglish and watch rule-based entity extraction, the budget gate and hybrid BM25 + vector ranking.', route: '/labs/search', icon: Search, accent: '#059669' },
  { id: 'rag', title: 'RAG Engine & Failover', badge: 'OpenAI → Gemini', desc: 'Grounded Q&A with chunk similarity X-Ray, inline citations, and a live circuit-breaker toggle simulating primary LLM outage.', route: '/labs/rag', icon: Database, accent: '#4F46E5' },
  { id: 'voice', title: 'Voice-to-Voice & Dictate', badge: 'At work: <300 ms barge-in', desc: 'Speak in en-IN/ta-IN or pick a scenario, then follow the tool-call trace and try a barge-in interrupt in your browser.', route: '/labs/voice', icon: Mic, accent: '#0D9488' },
  { id: 'warehouse', title: '3D Warehouse Planner', badge: 'Three.js + QR Labels', desc: 'Split 2D blueprint and interactive 3D orbit racks with volumetric SKU fit checking, heatmap utilization, and printable QR bin labels.', route: '/labs/warehouse', icon: BoxIcon, accent: '#D97706' },
  { id: 'extract', title: 'Doc Auto-Fill & Classifier', badge: 'At work: 95% · fewer LLM calls', desc: 'Extract US freight Rate Confirmations into a 15-status TMS workflow and run 2-tier EN/TA/Tanglish ticket triage.', route: '/labs/extract', icon: FileText, accent: '#0284C7' },
  { id: 'security', title: 'Security Checks You Can Run', badge: 'Every rule has a test', desc: 'Your browser checks the page headers live, you send bad requests and watch the API refuse them, and every rule links to its code and its test.', route: '/security', icon: ShieldCheck, accent: '#7C3AED' },
];

/** Home page grid of the interactive demos. */
export function HomeLabsSection({ isDark }: { isDark: boolean }) {
  return (
    <Container maxWidth="xl" sx={{ mt: 8 }}>
      <Stack spacing={1} mb={4}>
        <Typography variant="caption" className="mono" color="primary.main">
          INTERACTIVE DEMOS
        </Typography>
        <Typography variant="h2" sx={{ fontSize: { xs: '1.8rem', md: '2.35rem' } }}>
          Don&apos;t just read my resume. Run it live.
        </Typography>
        <Typography variant="body1" color="text.secondary" maxWidth={680}>
          Small working rebuilds of the systems on my resume. Every result tells you what produced it: my FastAPI server, your own browser, or a real AI model.
        </Typography>
      </Stack>

      <Grid2 container spacing={2.5}>
        {LAB_CARDS.map((card, index) => {
          const Icon = card.icon;
          return (
            <Grid2 key={card.id} size={{ xs: 12, sm: 6, lg: 4 }}>
              <Reveal delay={(index % 3) * 70}>
              <Paper
                component={RouterLink}
                to={card.route}
                sx={{
                  p: 3,
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  textDecoration: 'none',
                  color: 'inherit',
                  transition: 'border-color 180ms ease, transform 180ms ease',
                  '&:hover': {
                    borderColor: card.accent,
                    transform: 'translateY(-4px)',
                    boxShadow: isDark
                      ? `0 18px 40px -16px ${card.accent}44`
                      : `0 20px 40px -18px ${card.accent}55`,
                  },
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={2.2}>
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: 2.5,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: `${card.accent}1A`,
                      color: card.accent,
                    }}
                  >
                    <Icon size={20} />
                  </Box>
                  <Chip size="small" label={card.badge} className="mono" sx={{ fontSize: '0.68rem' }} />
                </Stack>
                <Typography variant="h6" component="h3" mb={1}>
                  {card.title}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ flexGrow: 1, lineHeight: 1.6 }}>
                  {card.desc}
                </Typography>
                <Stack direction="row" spacing={0.75} alignItems="center" mt={2.5} color="primary.main">
                  <Typography variant="caption" fontWeight={700}>
                    Open the demo
                  </Typography>
                  <ArrowRight size={14} />
                </Stack>
              </Paper>
              </Reveal>
            </Grid2>
          );
        })}
      </Grid2>
    </Container>
  );
}
