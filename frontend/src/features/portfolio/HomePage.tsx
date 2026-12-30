import { Link as RouterLink } from 'react-router';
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
import { ArrowRight, Award, Check, Download, ExternalLink, Github, Link2, MapPin, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { setRoleLens } from '@/shared/state/uiSlice';
import { ROLE_PARAM, roleParamFor } from '@/shared/state/roleParam';
import { HERO_STAGE_HEIGHT_WIDE } from '@/features/portfolio/avatarConfig';
import { FIRST_SCREEN_END_ID } from '@/prerender/firstScreen';
import { Hero3DShowcase } from '@/features/portfolio/Hero3DShowcase';
import { HomeLabsSection } from '@/features/portfolio/HomeLabsSection';
import { CountUp } from '@/shared/motion/CountUp';
import { Reveal } from '@/shared/motion/Reveal';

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
            // A fixed offset, not a share of the section's height: the browser may paint
            // while the section is still arriving and growing, and this glow must not move then.
            top: { xs: -260, lg: -160 },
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
          {/* Both columns start at the top of the row, and the row has its final height from
              the start. A browser paints a page while it is still arriving: a column that is
              centred would be placed by the part that has arrived and then move as the rest
              comes in. Placed from the top, nothing that is on screen moves again. */}
          <Grid2
            container
            spacing={{ xs: 5, lg: 4 }}
            alignItems="flex-start"
            sx={{ minHeight: { lg: HERO_STAGE_HEIGHT_WIDE } }}
          >
            <Grid2 size={{ xs: 12, lg: 6 }}>
              {/* The top padding stands in for the centring: it puts the headline level with the character's head. */}
              <Stack spacing={3} sx={{ pt: { lg: 9 } }}>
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
                    // On a phone the label is always two lines of about the same length: its
                    // width is capped in letters (em), not by the screen, so no phone width
                    // sits at the point where it would just fit on one line. From 600 px up
                    // it is always one line, with room to spare.
                    '& .MuiChip-label': {
                      whiteSpace: 'normal',
                      textWrap: 'balance',
                      maxWidth: { xs: '30em', sm: 'none' },
                    },
                  }}
                />
                {/* The headline's width is set in letters (em), not left to the screen. On a
                    phone the size also follows the screen width below 389 px, so every phone
                    gives the headline the same room in letters and breaks it into the same
                    lines. The room is chosen away from the points where a line would only just
                    fit: there, the stand-in font (a few letters narrower or wider, see
                    fonts.css) broke the headline into 3 lines and the real font into 4, and
                    the page jumped when the real font arrived. 9.48 em sits between the widths
                    of "systems that survive" (9.26 em) and "I architect production" (9.71 em). */}
                <Typography
                  variant="h1"
                  sx={{
                    fontSize: {
                      xs: 'min(2.35rem, calc((100vw - 32px) / 9.48))',
                      sm: '3.2rem',
                      md: '3.75rem',
                      // Two columns from here on: this column is (screen - 80 px) / 2 wide.
                      lg: 'min(3.75rem, calc((100vw - 80px) / 20.6))',
                    },
                    maxWidth: { xs: '9.48em', sm: '12em' },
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
                  // On a phone the size follows the screen width (14.6 px at 360, 16 px at 390,
                  // 17.6 px from 426 up), so the paragraph has the same room in letters on every
                  // phone and breaks into the same four lines.
                  sx={{
                    fontSize: { xs: 'clamp(0.9rem, calc((100vw - 32px) / 22.4), 1.1rem)', md: '1.1rem' },
                    lineHeight: 1.65,
                    maxWidth: 600,
                    textWrap: 'pretty',
                  }}
                >
                  {activeLens.heroSub}
                </Typography>

                {/* One under the other, on every screen. Side by side, the two fitted a 1440 px
                    screen with 4 px to spare and took a second line with any other font. */}
                <Stack spacing={1} alignItems="flex-start">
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
                    id="role-picker-label"
                    variant="caption"
                    color="text.secondary"
                    className="mono"
                    // Two lines of about the same length on a phone, one line from 600 px up
                    // (same reasoning as the label above the headline).
                    sx={{ display: 'block', mb: 1, fontSize: '0.7rem', textWrap: 'balance', maxWidth: { xs: '26em', sm: 'none' } }}
                  >
                    HIRING FOR A ROLE? PICK IT AND THE PAGE RE-ORDERS FOR YOU:
                  </Typography>
                  {/* The buttons wrap inside a box of a fixed width (328 px is the room a 360 px
                      phone has), not inside the column. Every phone then gets the same three
                      rows and every larger screen the same two, each with room to spare. Wrapped
                      inside the column, the six role buttons were 2 px too wide for one row on a
                      1440 px screen: with a slightly narrower font the last one jumped up a row. */}
                  <Stack
                    role="group"
                    aria-labelledby="role-picker-label"
                    direction="row"
                    spacing={0.75}
                    flexWrap="wrap"
                    useFlexGap
                    sx={{ maxWidth: { xs: 328, sm: 560 } }}
                  >
                    {roleLenses.map((lens) => (
                      <Chip
                        key={lens.id}
                        label={lens.label}
                        clickable
                        size="small"
                        // The filled colour shows the choice to the eye; this tells a screen reader.
                        aria-pressed={lens.id === activeLens.id}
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

      {/* An empty mark right after the first section. The ready-made page names it in its
          head: the browser draws nothing until this mark is in the page, so the first picture
          already has the whole first screen in it (see src/prerender/firstScreen.ts). */}
      <span id={FIRST_SCREEN_END_ID} hidden />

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

      <HomeLabsSection isDark={isDark} />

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
