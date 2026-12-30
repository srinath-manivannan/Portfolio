import { Link as RouterLink, useLocation } from 'react-router';
import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import { ArrowRight, Compass } from 'lucide-react';

const PLACES = [
  { label: 'Home', to: '/' },
  { label: 'Live demos', to: '/labs/search' },
  { label: 'Systems', to: '/systems' },
  { label: 'Experience', to: '/experience' },
  { label: 'Contact', to: '/contact' },
];

/** Shown for an address that matches no page, instead of silently opening the home page. */
export default function NotFoundPage() {
  const { pathname } = useLocation();
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 6, md: 10 } }}>
      <Paper sx={{ p: { xs: 3, sm: 4.5 }, textAlign: 'center' }}>
        <Stack spacing={2} alignItems="center">
          <Box sx={{ color: 'primary.main', display: 'flex' }}>
            <Compass size={36} aria-hidden="true" />
          </Box>
          <Typography variant="h2" component="h1" sx={{ fontSize: { xs: '1.7rem', md: '2.2rem' } }}>
            This page does not exist
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Nothing lives at{' '}
            <Box component="code" className="mono" sx={{ overflowWrap: 'anywhere', color: 'text.primary' }}>
              {pathname}
            </Box>
            . The link may be old or mistyped.
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap justifyContent="center" pt={1}>
            {PLACES.map((place, index) => (
              <Button
                key={place.to}
                component={RouterLink}
                to={place.to}
                variant={index === 0 ? 'contained' : 'outlined'}
                size="small"
                endIcon={index === 0 ? <ArrowRight size={14} /> : undefined}
              >
                {place.label}
              </Button>
            ))}
          </Stack>
        </Stack>
      </Paper>
    </Container>
  );
}
