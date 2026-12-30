import { Box, Chip, Container, Grid2, Paper, Stack, Typography } from '@mui/material';
import { Award, Briefcase, CheckCircle2, GraduationCap } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';

export default function ExperiencePage() {
  const experiences = useAppSelector((s) => s.portfolio.experiences);
  const skills = useAppSelector((s) => s.portfolio.skills);
  const profile = useAppSelector((s) => s.portfolio.profile);

  return (
    <Container maxWidth="xl" sx={{ py: 5 }}>
      <Stack spacing={5}>
        <Box>
          <Typography variant="caption" className="mono" color="primary.main">
            VERIFIED CAREER TIMELINE · 3.5+ YEARS
          </Typography>
          <Typography variant="h2" component="h1" sx={{ fontSize: { xs: '1.9rem', md: '2.6rem' }, mt: 0.5 }}>
            Experience, Skills &amp; Credentials
          </Typography>
          <Typography variant="body1" color="text.secondary" maxWidth={720} mt={0.8}>
            {profile.summary}
          </Typography>
        </Box>

        <Stack spacing={2.5}>
          {experiences.map((exp) => (
            <Paper
              key={exp.id}
              sx={{
                p: { xs: 2.5, md: 3.2 },
                borderColor: exp.current ? 'rgba(16,185,129,0.4)' : 'divider',
              }}
            >
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={1}
                mb={1.5}
              >
                <Stack direction="row" spacing={1.2} alignItems="center">
                  <Briefcase size={18} color="#10B981" />
                  <Box>
                    <Typography variant="h6" lineHeight={1.2}>
                      {exp.role}
                    </Typography>
                    <Typography variant="body2" color="primary.main" fontWeight={600}>
                      {exp.company} · {exp.location}
                    </Typography>
                  </Box>
                </Stack>
                <Chip
                  size="small"
                  color={exp.current ? 'primary' : 'default'}
                  variant={exp.current ? 'filled' : 'outlined'}
                  label={exp.period}
                  className="mono"
                />
              </Stack>

              <Typography variant="body2" color="text.secondary" mb={1.5}>
                {exp.summary}
              </Typography>

              <Stack spacing={0.9} mb={2}>
                {exp.bullets.map((b) => (
                  <Stack key={b} direction="row" spacing={1} alignItems="flex-start">
                    <CheckCircle2 size={15} color="#10B981" style={{ marginTop: 3, flexShrink: 0 }} />
                    <Typography variant="body2">{b}</Typography>
                  </Stack>
                ))}
              </Stack>

              <Stack direction="row" spacing={0.7} flexWrap="wrap" useFlexGap>
                {exp.stack.map((tech) => (
                  <Chip key={tech} label={tech} size="small" variant="outlined" sx={{ fontSize: '0.7rem' }} />
                ))}
              </Stack>
            </Paper>
          ))}
        </Stack>

        <Box>
          <Typography variant="h4" mb={2.5}>
            Technical Skill Matrix
          </Typography>
          <Grid2 container spacing={2.5}>
            {skills.map((group) => (
              <Grid2 key={group.category} size={{ xs: 12, md: 6 }}>
                <Paper sx={{ p: 2.8, height: '100%' }}>
                  <Typography variant="subtitle1" fontWeight={700} mb={1.5}>
                    {group.category}
                  </Typography>
                  <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
                    {group.skills.map((sk) => (
                      <Chip
                        key={sk.name}
                        label={`${sk.name} · ${sk.level}`}
                        size="small"
                        color={sk.level === 'Production' ? 'primary' : 'default'}
                        variant="outlined"
                      />
                    ))}
                  </Stack>
                </Paper>
              </Grid2>
            ))}
          </Grid2>
        </Box>

        <Grid2 container spacing={2.5}>
          <Grid2 size={{ xs: 12, md: 6 }}>
            <Paper sx={{ p: 3, height: '100%' }}>
              <Stack direction="row" spacing={1.2} alignItems="center" mb={1.5}>
                <GraduationCap size={20} color="#10B981" />
                <Typography variant="h6">Education</Typography>
              </Stack>
              <Typography variant="subtitle1" fontWeight={700}>
                {profile.education.degree}
              </Typography>
              <Typography variant="body2" color="primary.main">
                {profile.education.institution}
              </Typography>
              <Typography variant="body2" color="text.secondary" mt={0.5}>
                {profile.education.period} · CGPA {profile.education.cgpa} · {profile.education.honors}
              </Typography>
            </Paper>
          </Grid2>
          <Grid2 size={{ xs: 12, md: 6 }}>
            <Paper sx={{ p: 3, height: '100%' }}>
              <Stack direction="row" spacing={1.2} alignItems="center" mb={1.5}>
                <Award size={20} color="#818CF8" />
                <Typography variant="h6">Certifications &amp; Mentoring</Typography>
              </Stack>
              <Stack spacing={1.1}>
                {profile.certifications.map((cert) => (
                  <Stack key={cert.title} direction="row" justifyContent="space-between">
                    <Typography variant="body2" fontWeight={600}>
                      {cert.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {cert.issuer}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Paper>
          </Grid2>
        </Grid2>
      </Stack>
    </Container>
  );
}
