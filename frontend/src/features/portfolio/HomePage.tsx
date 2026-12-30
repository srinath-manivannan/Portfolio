import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Button,
  Chip,
  Container,
  Grid2,
  Paper,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import {
  ArrowRight,
  Award,
  Box as BoxIcon,
  Check,
  Database,
  Download,
  ExternalLink,
  FileText,
  Github,
  Link2,
  MapPin,
  Mic,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { setRoleLens } from '@/shared/state/uiSlice';
import { ROLE_PARAM, roleParamFor } from '@/shared/state/roleParam';
import { Hero3DShowcase } from '@/features/portfolio/Hero3DShowcase';
import { CountUp } from '@/shared/motion/CountUp';
import { Reveal } from '@/shared/motion/Reveal';

const LAB_CARDS = [
  { id: 'search', title: 'Multilingual AI Search', badge: 'At work: ~420 ms · 97.5%', desc: 'Query in English, Tamil (தமிழ்) or Tanglish and watch rule-based entity extraction, the budget gate and hybrid BM25 + vector ranking.', route: '/labs/search', icon: Search, accent: '#059669' },
  { id: 'rag', title: 'RAG Engine & Failover', badge: 'OpenAI → Gemini', desc: 'Grounded Q&A with chunk similarity X-Ray, inline citations, and a live circuit-breaker toggle simulating primary LLM outage.', route: '/labs/rag', icon: Database, accent: '#4F46E5' },
  { id: 'voice', title: 'Voice-to-Voice & Dictate', badge: 'At work: <300 ms barge-in', desc: 'Speak in en-IN/ta-IN or pick a scenario, then follow the tool-call trace and try a barge-in interrupt in your browser.', route: '/labs/voice', icon: Mic, accent: '#0D9488' },
  { id: 'warehouse', title: '3D Warehouse Planner', badge: 'Three.js + QR Labels', desc: 'Split 2D blueprint and interactive 3D orbit racks with volumetric SKU fit checking, heatmap utilization, and printable QR bin labels.', route: '/labs/warehouse', icon: BoxIcon, accent: '#D97706' },
  { id: 'extract', title: 'Doc Auto-Fill & Classifier', badge: 'At work: 95% · fewer LLM calls', desc: 'Extract US freight Rate Confirmations into a 15-status TMS workflow and run 2-tier EN/TA/Tanglish ticket triage.', route: '/labs/extract', icon: FileText, accent: '#0284C7' },
  { id: 'security', title: '217-Rule Security Room', badge: 'Distroless · OWASP', desc: 'Inspect live FastAPI health probes, active OWASP headers, single-active-request Axios queue telemetry, and CI security gates.', route: '/security', icon: ShieldCheck, accent: '#7C3AED' },
];

export default function HomePage() {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const isDark = theme.palette.mode === 'dark';

  const profile = useAppSelector((s) => s.portfolio.profile);
  const projects = useAppSelector((s) => s.portfolio.projects);
  const activeLensId = useAppSelector((s) => s.ui.activeRoleLens);
  const [linkCopied, setLinkCopied] = useState(false);

  const copyRoleLink = () => {
    const url = new URL(window.location.origin + '/');
    const param = roleParamFor(activeLensId);
    if (param) url.searchParams.set(ROLE_PARAM, param);
    const done = () => {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    };
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(url.toString()).then(done, () => undefined);
    }
  };

  const roleLenses = profile?.roleLenses ?? [];
  const metrics = profile?.metrics ?? [];
  const awards = profile?.awards ?? [];
  const activeLens =
    roleLenses.find((l) => l.id === activeLensId) ?? roleLenses[0];

  const orderedProjects = (activeLens?.featuredProjectIds ?? [])
    .map((id) => projects.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .slice(0, 6);

  if (!activeLens) {
    return null;
  }

  const words = activeLens.heroTitle.trim().split(/\s+/);
  const titleLead = words.length > 2 ? words.slice(0, -2).join(' ') : '';
  const titleAccent = words.length > 2 ? words.slice(-2).join(' ') : activeLens.heroTitle;

  return (
    <Box>
      {/* Hero Section with Luminous Light Aurora & Articulated 3D Cartoon Avatar */}
      <Box
        className={isDark ? 'arch-grid-bg-dark' : 'light-aurora-bg'}
        sx={{
          position: 'relative',
          pt: { xs: 5, md: 7 },
          pb: { xs: 6, md: 8 },
          borderBottom: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
        }}
      >
        <Box
          aria-hidden="true"
          sx={{
            position: 'absolute',
            top: '-18%',
            right: '6%',
            width: 600,
            height: 600,
            borderRadius: '50%',
            background: isDark
              ? 'radial-gradient(circle, rgba(16,185,129,0.16) 0%, rgba(99,102,241,0.08) 42%, transparent 70%)'
              : 'radial-gradient(circle, rgba(16,185,129,0.16) 0%, rgba(79,70,229,0.08) 45%, transparent 72%)',
            pointerEvents: 'none',
          }}
        />
        <Container maxWidth="xl" sx={{ position: 'relative' }}>
          <Grid2 container spacing={{ xs: 5, lg: 4 }} alignItems="center">
            <Grid2 size={{ xs: 12, lg: 6 }}>
              <Stack spacing={3}>
                <Chip
                  icon={<Sparkles size={13} />}
                  label={activeLens.eyebrow}
                  size="small"
                  variant="outlined"
                  className="mono"
                  sx={{
                    alignSelf: 'flex-start',
                    borderColor: 'rgba(16,185,129,0.35)',
                    color: isDark ? 'primary.main' : 'primary.dark',
                    fontSize: { xs: '0.6rem', sm: '0.68rem' },
                    height: 'auto',
                    py: 0.6,
                    maxWidth: '100%',
                    '& .MuiChip-label': { whiteSpace: 'normal' },
                  }}
                />
                <Typography
                  variant="h1"
                  sx={{
                    fontSize: { xs: '2.35rem', sm: '3.2rem', md: '3.75rem' },
                    color: 'text.primary',
                  }}
                >
                  {titleLead ? `${titleLead} ` : ''}
                  <Box component="span" className={isDark ? 'hero-gradient-text-dark' : 'hero-gradient-text'}>
                    {titleAccent}
                  </Box>
                </Typography>
                <Typography
                  variant="body1"
                  color="text.secondary"
                  sx={{ fontSize: { xs: '1rem', md: '1.1rem' }, lineHeight: 1.65, maxWidth: 600 }}
                >
                  {activeLens.heroSub}
                </Typography>

                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Chip
                    size="small"
                    icon={<MapPin size={13} />}
                    label={`${profile.location} · 3.5+ years`}
                    variant="outlined"
                    sx={{ borderColor: 'divider' }}
                  />
                  <Typography variant="body2" color="text.secondary">
                    {profile.availability}
                  </Typography>
                </Stack>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <Button
                    component={RouterLink}
                    to="/labs/search"
                    variant="contained"
                    size="large"
                    endIcon={<ArrowRight size={18} />}
                  >
                    Try the live demos
                  </Button>
                  <Button
                    component="a"
                    href="/Srinath-Manivannan-Resume.pdf"
                    download="Srinath-Manivannan-Resume.pdf"
                    variant="outlined"
                    size="large"
                    startIcon={<Download size={17} />}
                    sx={{ borderColor: 'divider' }}
                  >
                    Download resume
                  </Button>
                  <Button
                    component={RouterLink}
                    to="/contact"
                    variant="text"
                    size="large"
                    color="inherit"
                  >
                    Hire / Connect
                  </Button>
                </Stack>

                <Box pt={1}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    className="mono"
                    sx={{ display: 'block', mb: 1, fontSize: '0.7rem' }}
                  >
                    HIRING FOR A ROLE? PICK IT AND THE PAGE RE-ORDERS FOR YOU:
                  </Typography>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {roleLenses.map((lens) => (
                      <Chip
                        key={lens.id}
                        label={lens.label}
                        clickable
                        size="small"
                        color={lens.id === activeLens.id ? 'primary' : 'default'}
                        variant={lens.id === activeLens.id ? 'filled' : 'outlined'}
                        onClick={() => dispatch(setRoleLens(lens.id))}
                        sx={{ borderColor: 'divider' }}
                      />
                    ))}
                    <Chip
                      label={linkCopied ? 'Link copied' : 'Copy link to this view'}
                      icon={linkCopied ? <Check size={13} /> : <Link2 size={13} />}
                      clickable
                      size="small"
                      variant="outlined"
                      onClick={copyRoleLink}
                      sx={{ borderStyle: 'dashed', borderColor: 'divider' }}
                    />
                  </Stack>
                </Box>
              </Stack>
            </Grid2>

            <Grid2 size={{ xs: 12, lg: 6 }}>
              <Hero3DShowcase />
            </Grid2>
          </Grid2>
        </Container>
      </Box>

      {/* Verified Production Metrics Strip */}
      <Container maxWidth="xl" sx={{ mt: 5 }}>
        <Grid2 container spacing={2}>
          {metrics.map((metric) => (
            <Grid2 key={metric.id} size={{ xs: 6, sm: 4, md: 2 }}>
              <Paper
                sx={{
                  p: 2.2,
                  height: '100%',
                  position: 'relative',
                  overflow: 'hidden',
                  transition: 'transform 180ms ease, box-shadow 180ms ease',
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 3,
                    background: isDark
                      ? 'linear-gradient(90deg, #10B981, #818CF8)'
                      : 'linear-gradient(90deg, #059669, #4F46E5)',
                  },
                  '&:hover': { transform: 'translateY(-2px)' },
                }}
              >
                <Typography
                  variant="h5"
                  component="p"
                  className="mono"
                  sx={{ color: 'primary.main', fontWeight: 700, mb: 0.4 }}
                >
                  <CountUp value={metric.value} />
                </Typography>
                <Typography variant="subtitle2" component="p" fontWeight={600} lineHeight={1.2}>
                  {metric.label}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {metric.detail}
                </Typography>
              </Paper>
            </Grid2>
          ))}
        </Grid2>
      </Container>

      {/* Priority Skills for Active Role Lens */}
      <Container maxWidth="xl" sx={{ mt: 4 }}>
        <Paper sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            alignItems={{ xs: 'flex-start', md: 'center' }}
            justifyContent="space-between"
          >
            <Typography variant="caption" className="mono" color="text.secondary">
              PRIORITY STACK · {activeLens.label.toUpperCase()}
            </Typography>
            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
              {activeLens.prioritySkills.map((skill) => (
                <Chip key={skill} label={skill} size="small" variant="outlined" />
              ))}
            </Stack>
          </Stack>
        </Paper>
      </Container>

      {/* 6 Live Interactive AI Labs Bento Grid */}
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

      {/* Flagship Systems Preview (Re-ranked by Role Lens) */}
      <Container maxWidth="xl" sx={{ mt: 8 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
          spacing={2}
          mb={4}
        >
          <Box>
            <Typography variant="caption" className="mono" color="primary.main">
              PRODUCTION SYSTEMS · ORDERED FOR {activeLens.label.toUpperCase()}
            </Typography>
            <Typography variant="h2" sx={{ fontSize: { xs: '1.8rem', md: '2.35rem' }, mt: 0.5 }}>
              Systems I designed and built
            </Typography>
          </Box>
          <Button component={RouterLink} to="/systems" endIcon={<ArrowRight size={16} />}>
            All Architecture &amp; 12 Repos
          </Button>
        </Stack>

        <Grid2 container spacing={2.5}>
          {orderedProjects.map((project, index) => (
            <Grid2 key={project.id} size={{ xs: 12, md: 6, lg: 4 }}>
              <Reveal delay={(index % 3) * 70}>
              <Paper sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                  <Chip size="small" label={project.category} color="secondary" variant="outlined" />
                  <Typography variant="caption" className="mono" color="text.secondary">
                    {project.period}
                  </Typography>
                </Stack>
                <Typography variant="h6" component="h3" mt={0.5}>
                  {project.title}
                </Typography>
                <Typography variant="caption" color="primary.main" mb={1.5}>
                  {project.org}
                </Typography>
                <Typography variant="body2" color="text.secondary" mb={2} sx={{ flexGrow: 1 }}>
                  {project.tagline}
                </Typography>
                <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap mb={2}>
                  {project.stack.slice(0, 4).map((tech) => (
                    <Chip key={tech} label={tech} size="small" sx={{ fontSize: '0.7rem' }} />
                  ))}
                </Stack>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Button
                    component={RouterLink}
                    to={project.labRoute}
                    size="small"
                    variant="contained"
                    endIcon={<ArrowRight size={14} />}
                  >
                    Try Lab
                  </Button>
                  {project.liveUrl && (
                    <Button
                      component="a"
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="small"
                      variant="outlined"
                      endIcon={<ExternalLink size={13} />}
                    >
                      Live
                    </Button>
                  )}
                  {project.githubUrl && (
                    <Button
                      component="a"
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="small"
                      variant="text"
                      startIcon={<Github size={14} />}
                    >
                      Code
                    </Button>
                  )}
                </Stack>
              </Paper>
              </Reveal>
            </Grid2>
          ))}
        </Grid2>
      </Container>

      {/* Awards & Recognition Strip */}
      <Container maxWidth="xl" sx={{ mt: 8 }}>
        <Grid2 container spacing={2.5}>
          {awards.map((award, index) => (
            <Grid2 key={award.title} size={{ xs: 12, md: 4 }}>
              <Reveal delay={index * 70}>
              <Paper sx={{ p: 2.8, height: '100%' }}>
                <Stack direction="row" spacing={1.2} alignItems="center" mb={1}>
                  <Award size={18} color="#10B981" />
                  <Typography variant="subtitle2" component="h3" fontWeight={700}>
                    {award.title}
                  </Typography>
                </Stack>
                <Typography variant="caption" color="primary.main" className="mono">
                  {award.org} · {award.year}
                </Typography>
                <Typography variant="body2" color="text.secondary" mt={1}>
                  {award.detail}
                </Typography>
              </Paper>
              </Reveal>
            </Grid2>
          ))}
        </Grid2>
      </Container>
    </Box>
  );
}
