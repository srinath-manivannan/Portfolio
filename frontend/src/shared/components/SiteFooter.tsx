import { Link as RouterLink } from 'react-router';
import { Box, Container, Stack, Typography } from '@mui/material';
import type { ProfileBundle } from '@/shared/types/portfolio.types';

interface FooterLink {
  label: string;
  /** A page of this site (`to`) or an outside address (`href`). */
  to?: string;
  href?: string;
}

const linkSx = {
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  py: 0.5,
  '&:hover': { color: 'primary.main' },
} as const;

/** The strip at the bottom of every page: who built the site and the links a recruiter needs. */
export function SiteFooter({ profile }: { profile: ProfileBundle }) {
  const links: FooterLink[] = [
    { label: 'GitHub', href: profile.githubUrl },
    { label: 'LinkedIn', href: profile.linkedinUrl },
    { label: 'Uddlo TMS', href: profile.uddloUrl },
    { label: 'Resume (PDF)', href: '/Srinath-Manivannan-Resume.pdf' },
    { label: 'Owner Login', to: '/admin/login' },
  ];

  return (
    <Box component="footer" sx={{ borderTop: '1px solid', borderColor: 'divider', py: 4, mt: 8 }}>
      <Container maxWidth="xl">
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={2}
        >
          <Box>
            <Typography variant="subtitle2" component="p" fontWeight={700}>
              {profile.name} · {profile.location}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Built with React, strict TypeScript, MUI v6, Redux Toolkit, Three.js &amp; Python FastAPI
            </Typography>
          </Box>
          <Stack
            component="nav"
            aria-label="Footer"
            direction="row"
            flexWrap="wrap"
            useFlexGap
            columnGap={2.5}
            rowGap={0.5}
          >
            {links.map((link) =>
              link.to ? (
                <Typography
                  key={link.label}
                  component={RouterLink}
                  to={link.to}
                  variant="caption"
                  color="text.secondary"
                  sx={linkSx}
                >
                  {link.label}
                </Typography>
              ) : (
                <Typography
                  key={link.label}
                  component="a"
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="caption"
                  color="text.secondary"
                  sx={linkSx}
                >
                  {link.label}
                </Typography>
              ),
            )}
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
