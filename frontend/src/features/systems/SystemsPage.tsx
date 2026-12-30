import { useState } from 'react';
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
} from '@mui/material';
import { ArrowRight, CheckCircle2, ExternalLink, Github, Star } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { ArchitectureDiagram } from '@/features/systems/ArchitectureDiagram';

export default function SystemsPage() {
  const projects = useAppSelector((s) => s.portfolio.projects);
  const repos = useAppSelector((s) => s.portfolio.repos);
  const [selectedRepoCat, setSelectedRepoCat] = useState<string>('All');

  const repoCats = ['All', ...Array.from(new Set(repos.map((r) => r.category)))];
  const visibleRepos =
    selectedRepoCat === 'All'
      ? repos
      : repos.filter((r) => r.category === selectedRepoCat);

  return (
    <Container maxWidth="xl" sx={{ py: 5 }}>
      <Stack spacing={6}>
        <Box>
          <Typography variant="caption" className="mono" color="primary.main">
            ARCHITECTURE BLUEPRINTS &amp; VERIFIED REPOSITORIES
          </Typography>
          <Typography variant="h2" sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}>
            Flagship Systems &amp; GitHub Archive
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={720} mt={0.8}>
            Production architectures shipped across Poorvika Mobiles, Haulxp Inc. (Uddlo TMS), and HEPL — paired with curated public engineering repositories from github.com/srinath-manivannan.
          </Typography>
        </Box>

        {/* Flagship Case Studies with Blueprints */}
        <Stack spacing={3}>
          {projects.map((proj) => (
            <Paper key={proj.id} sx={{ p: { xs: 2.5, md: 3.5 } }}>
              <Grid2 container spacing={3} alignItems="center">
                <Grid2 size={{ xs: 12, lg: 5 }}>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                      <Chip size="small" color="secondary" variant="outlined" label={proj.category} />
                      <Typography variant="caption" className="mono" color="text.secondary">
                        {proj.period}
                      </Typography>
                    </Stack>
                    <Typography variant="h5">{proj.title}</Typography>
                    <Typography variant="caption" color="primary.main" className="mono">
                      {proj.org}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {proj.tagline}
                    </Typography>
                    <Stack spacing={0.8} mt={0.5}>
                      {proj.impact.map((line) => (
                        <Stack key={line} direction="row" spacing={1} alignItems="flex-start">
                          <CheckCircle2 size={15} color="#10B981" style={{ marginTop: 3, flexShrink: 0 }} />
                          <Typography variant="body2">{line}</Typography>
                        </Stack>
                      ))}
                    </Stack>
                    <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap pt={0.5}>
                      {proj.stack.map((tech) => (
                        <Chip key={tech} label={tech} size="small" sx={{ fontSize: '0.7rem' }} />
                      ))}
                    </Stack>
                    <Stack direction="row" spacing={1} pt={1} flexWrap="wrap" useFlexGap>
                      <Button component={RouterLink} to={proj.labRoute} variant="contained" size="small" endIcon={<ArrowRight size={14} />}>
                        Interactive Lab
                      </Button>
                      {proj.liveUrl && (
                        <Button component="a" href={proj.liveUrl} target="_blank" rel="noopener noreferrer" variant="outlined" size="small" endIcon={<ExternalLink size={13} />}>
                          Live Site
                        </Button>
                      )}
                      {proj.githubUrl && (
                        <Button component="a" href={proj.githubUrl} target="_blank" rel="noopener noreferrer" variant="text" size="small" startIcon={<Github size={14} />}>
                          GitHub Repo
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </Grid2>
                <Grid2 size={{ xs: 12, lg: 7 }}>
                  {proj.architecture?.nodes?.length > 0 ? (
                    <ArchitectureDiagram
                      nodes={proj.architecture.nodes}
                      edges={proj.architecture.edges ?? []}
                      title={proj.title}
                    />
                  ) : (
                    <Paper variant="outlined" sx={{ p: 3, textAlign: 'center' }}>
                      <Typography variant="caption" className="mono" color="text.secondary">
                        Architecture blueprint pending for {proj.title}.
                      </Typography>
                    </Paper>
                  )}
                </Grid2>
              </Grid2>
            </Paper>
          ))}
        </Stack>

        {/* Curated GitHub Repositories */}
        <Box>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'flex-end' }}
            spacing={2}
            mb={3}
          >
            <Box>
              <Typography variant="caption" className="mono" color="primary.main">
                PUBLIC CODE ARCHIVE · GITHUB.COM/SRINATH-MANIVANNAN
              </Typography>
              <Typography variant="h3" sx={{ fontSize: { xs: '1.6rem', md: '2.1rem' }, mt: 0.5 }}>
                Curated Engineering Repositories ({repos.length})
              </Typography>
            </Box>
            <Stack direction="row" spacing={0.7} flexWrap="wrap" useFlexGap>
              {repoCats.map((cat) => (
                <Chip
                  key={cat}
                  label={cat}
                  size="small"
                  clickable
                  color={selectedRepoCat === cat ? 'primary' : 'default'}
                  variant={selectedRepoCat === cat ? 'filled' : 'outlined'}
                  onClick={() => setSelectedRepoCat(cat)}
                />
              ))}
            </Stack>
          </Stack>

          <Grid2 container spacing={2}>
            {visibleRepos.map((repo) => (
              <Grid2 key={repo.name} size={{ xs: 12, sm: 6, lg: 4 }}>
                <Paper sx={{ p: 2.5, height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                    <Chip size="small" label={repo.category} variant="outlined" sx={{ fontSize: '0.68rem' }} />
                    <Stack direction="row" spacing={0.6} alignItems="center">
                      {repo.stars > 0 && (
                        <Chip
                          size="small"
                          icon={<Star size={12} />}
                          label={repo.stars}
                          color="warning"
                          variant="outlined"
                          sx={{ height: 22 }}
                        />
                      )}
                      <Typography variant="caption" className="mono" color="text.secondary">
                        {repo.language}
                      </Typography>
                    </Stack>
                  </Stack>
                  <Typography variant="subtitle1" fontWeight={700} sx={{ wordBreak: 'break-word' }}>
                    {repo.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" mt={0.7} mb={2} sx={{ flexGrow: 1 }}>
                    {repo.summary}
                  </Typography>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="caption" className="mono" color="text.secondary">
                      Updated {repo.updated}
                    </Typography>
                    <Stack direction="row" spacing={0.5}>
                      {repo.liveUrl && (
                        <Button
                          component="a"
                          href={repo.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          size="small"
                          endIcon={<ExternalLink size={12} />}
                        >
                          Live
                        </Button>
                      )}
                      <Button
                        component="a"
                        href={repo.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="small"
                        startIcon={<Github size={13} />}
                      >
                        Repo
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
              </Grid2>
            ))}
          </Grid2>
        </Box>
      </Stack>
    </Container>
  );
}
